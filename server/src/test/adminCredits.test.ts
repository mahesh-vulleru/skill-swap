import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { config } from '../config/env';
import { User } from '../models/User';
import {
  adjustCreditsAtomically,
  CreditLedgerStore,
  LedgerError,
  LedgerTransactionRecord,
  LedgerUserRecord,
} from '../services/creditLedgerService';

const createStore = (
  initialCredits = 30,
  failTransaction = false
): {
  store: CreditLedgerStore;
  user: LedgerUserRecord;
  transactions: LedgerTransactionRecord[];
} => {
  const user: LedgerUserRecord = {
    _id: 'user-1',
    credits: initialCredits,
    reputationScore: 100,
    sessionsCompleted: 0,
    badges: [],
  };
  const transactions: LedgerTransactionRecord[] = [];

  const store: CreditLedgerStore = {
    findSessionById: async () => null,
    transitionSessionToCompleted: async () => null,
    revertSessionStatus: async () => undefined,
    incrementUserStats: async (_userId, deltas) => {
      user.credits += deltas.credits || 0;
      return { ...user };
    },
    findUserById: async () => ({ ...user }),
    debitUserCreditsIfSufficient: async () => null,
    compensateUserDebit: async () => undefined,
    createCreditTransaction: async (entry) => {
      if (failTransaction) throw new Error('ledger insert failed');
      const transaction = { _id: `tx-${transactions.length + 1}`, ...entry };
      transactions.push(transaction);
      return transaction;
    },
    deleteCreditTransactionById: async () => undefined,
  };

  return { store, user, transactions };
};

test('admin credit adjustments persist signed ledger entries and update balances', async () => {
  const { store, user, transactions } = createStore(30);

  const granted = await adjustCreditsAtomically(
    {
      userId: 'user-1',
      amount: 25,
      direction: 'grant',
      reason: 'Compensation for verified platform issue',
      referenceId: 'ADM-grant-1',
      idempotencyKey: 'adjustment-1',
    },
    store
  );
  assert.equal(granted.user.credits, 55);
  assert.equal(transactions[0].amount, 25);
  assert.equal(transactions[0].type, 'bonus');

  const deducted = await adjustCreditsAtomically(
    {
      userId: 'user-1',
      amount: 15,
      direction: 'deduct',
      reason: 'Policy adjustment for duplicate reward',
      referenceId: 'ADM-deduct-1',
      idempotencyKey: 'adjustment-2',
    },
    store
  );
  assert.equal(deducted.user.credits, 40);
  assert.equal(transactions[1].amount, -15);
  assert.equal(transactions[1].type, 'spent');
  assert.equal(user.credits, 40);
});

test('admin credit deductions reject insufficient balances without creating ledger entries', async () => {
  const { store, user, transactions } = createStore(10);

  await assert.rejects(
    () =>
      adjustCreditsAtomically(
        {
          userId: 'user-1',
          amount: 11,
          direction: 'deduct',
          reason: 'Invalid deduction',
          referenceId: 'ADM-deduct-2',
          idempotencyKey: 'adjustment-3',
        },
        store
      ),
    (error: unknown) =>
      error instanceof LedgerError &&
      error.statusCode === 400 &&
      error.code === 'INSUFFICIENT_CREDITS'
  );

  assert.equal(user.credits, 10);
  assert.equal(transactions.length, 0);
});

test('admin credit adjustment rolls back balance when ledger persistence fails', async () => {
  const { store, user } = createStore(30, true);

  await assert.rejects(() =>
    adjustCreditsAtomically(
      {
        userId: 'user-1',
        amount: 20,
        direction: 'grant',
        reason: 'Rollback verification',
        referenceId: 'ADM-grant-2',
        idempotencyKey: 'adjustment-4',
      },
      store
    )
  );

  assert.equal(user.credits, 30);
});

test('admin credit ledger route requires authentication and admin authorization', async () => {
  const app = createApp();
  const learnerId = new mongoose.Types.ObjectId();
  const learnerToken = jwt.sign({ id: learnerId.toString(), role: 'learner' }, config.jwtSecret, {
    expiresIn: '1h',
  });
  const originalFindById = User.findById;
  User.findById = (() => ({
    select: async () => ({
      _id: learnerId,
      name: 'Learner',
      email: 'learner@test.com',
      role: 'learner',
      status: 'active',
    }),
  })) as any;

  const invoke = (token?: string) =>
    new Promise<{ status: number; data: any }>((resolve, reject) => {
      const socket = new PassThrough() as any;
      socket.remoteAddress = '127.0.0.1';
      const req = new http.IncomingMessage(socket);
      req.method = 'GET';
      req.url = '/api/admin/credits/ledger';
      req.headers = {
        host: '127.0.0.1',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      };
      const chunks: Buffer[] = [];
      const res = new http.ServerResponse(req);
      res.assignSocket(socket);
      res.write = ((chunk: any) => {
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        return true;
      }) as any;
      res.end = ((chunk: any) => {
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve({ status: res.statusCode, data: raw ? JSON.parse(raw) : {} });
        return res;
      }) as any;
      (app as any).handle(req, res, (error: any) => error && reject(error));
      req.push(null);
    });

  try {
    const unauthenticated = await invoke();
    assert.equal(unauthenticated.status, 401);

    const forbidden = await invoke(learnerToken);
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.data.code, 'FORBIDDEN_ROLE');
  } finally {
    User.findById = originalFindById;
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  completeSessionAtomically,
  CreditLedgerStore,
  LedgerError,
  LedgerSessionRecord,
  LedgerTransactionRecord,
  LedgerUserRecord,
  MENTOR_SESSION_CREDITS,
  MENTOR_SESSION_REPUTATION,
  LEARNER_SESSION_REPUTATION,
  redeemCreditsAtomically,
} from '../services/creditLedgerService';

interface InMemoryLedgerDb {
  sessions: Map<string, LedgerSessionRecord>;
  users: Map<string, LedgerUserRecord>;
  transactions: LedgerTransactionRecord[];
  store: CreditLedgerStore;
}

const cloneDbState = (db: {
  sessions: Map<string, LedgerSessionRecord>;
  users: Map<string, LedgerUserRecord>;
  transactions: LedgerTransactionRecord[];
}) => ({
  sessions: new Map(Array.from(db.sessions.entries()).map(([k, v]) => [k, { ...v }])),
  users: new Map(
    Array.from(db.users.entries()).map(([k, v]) => [k, { ...v, badges: [...v.badges] }])
  ),
  transactions: db.transactions.map((t) => ({ ...t })),
});

const createTestLedgerDb = (options?: {
  mode?: 'replica_set' | 'standalone';
  asyncDelayMs?: number;
  failOn?: 'create_tx' | 'learner_update';
}): InMemoryLedgerDb => {
  const sessions = new Map<string, LedgerSessionRecord>([
    [
      'sess-1',
      {
        _id: 'sess-1',
        mentor: 'mentor-1',
        learner: 'learner-1',
        skill: 'React & TypeScript',
        status: 'upcoming',
      },
    ],
    [
      'sess-ongoing',
      {
        _id: 'sess-ongoing',
        mentor: 'mentor-1',
        learner: 'learner-1',
        skill: 'Node.js',
        status: 'ongoing',
      },
    ],
    [
      'sess-cancelled',
      {
        _id: 'sess-cancelled',
        mentor: 'mentor-1',
        learner: 'learner-1',
        skill: 'Figma',
        status: 'cancelled',
      },
    ],
  ]);

  const users = new Map<string, LedgerUserRecord>([
    [
      'mentor-1',
      { _id: 'mentor-1', credits: 30, reputationScore: 100, sessionsCompleted: 2, badges: [] },
    ],
    [
      'learner-1',
      { _id: 'learner-1', credits: 30, reputationScore: 100, sessionsCompleted: 1, badges: [] },
    ],
  ]);

  const transactions: LedgerTransactionRecord[] = [];
  let txSeq = 1;
  let activeSnapshot: ReturnType<typeof cloneDbState> | null = null;

  const delay = () =>
    options?.asyncDelayMs
      ? new Promise<void>((resolve) => setTimeout(resolve, options.asyncDelayMs))
      : Promise.resolve();

  const state = () => activeSnapshot ?? { sessions, users, transactions };

  const store: CreditLedgerStore = {
    findSessionById: async (sessionId) => {
      await delay();
      const s = state().sessions.get(sessionId);
      return s ? { ...s } : null;
    },

    transitionSessionToCompleted: async (sessionId) => {
      await delay();
      const s = state().sessions.get(sessionId);
      if (!s || (s.status !== 'upcoming' && s.status !== 'ongoing')) {
        return null;
      }
      s.status = 'completed';
      return { ...s };
    },

    revertSessionStatus: async (sessionId, previousStatus) => {
      const s = state().sessions.get(sessionId);
      if (s) s.status = previousStatus;
    },

    findUserById: async (userId) => {
      await delay();
      const u = state().users.get(userId);
      return u ? { ...u, badges: [...u.badges] } : null;
    },

    incrementUserStats: async (userId, deltas) => {
      await delay();
      if (options?.failOn === 'learner_update' && userId === 'learner-1') {
        throw new Error('Simulated DB failure updating learner stats');
      }
      const u = state().users.get(userId);
      if (!u) return null;
      if (deltas.credits) u.credits += deltas.credits;
      if (deltas.reputationScore) u.reputationScore += deltas.reputationScore;
      if (deltas.sessionsCompleted) u.sessionsCompleted += deltas.sessionsCompleted;
      return { ...u, badges: [...u.badges] };
    },

    debitUserCreditsIfSufficient: async (userId, cost, badgeToAdd) => {
      await delay();
      const u = state().users.get(userId);
      if (!u || u.credits < cost) return null;
      u.credits -= cost;
      if (badgeToAdd && !u.badges.includes(badgeToAdd)) {
        u.badges.push(badgeToAdd);
      }
      return { ...u, badges: [...u.badges] };
    },

    compensateUserDebit: async (userId, cost, badgeToRemove) => {
      const u = state().users.get(userId);
      if (!u) return;
      u.credits += cost;
      if (badgeToRemove) {
        u.badges = u.badges.filter((b) => b !== badgeToRemove);
      }
    },

    createCreditTransaction: async (entry) => {
      await delay();
      if (options?.failOn === 'create_tx') {
        throw new Error('Simulated DB failure inserting CreditTransaction');
      }

      const cur = state();
      // Enforce partial unique indexes: (referenceId, type, user) and (idempotencyKey)
      if (entry.referenceId) {
        const dupRef = cur.transactions.find(
          (t) =>
            t.referenceId === entry.referenceId &&
            t.type === entry.type &&
            String(t.user) === String(entry.user)
        );
        if (dupRef) {
          const err: any = new Error('E11000 duplicate key error on referenceId_type_user');
          err.code = 11000;
          throw err;
        }
      }
      if (entry.idempotencyKey) {
        const dupKey = cur.transactions.find((t) => t.idempotencyKey === entry.idempotencyKey);
        if (dupKey) {
          const err: any = new Error('E11000 duplicate key error on idempotencyKey');
          err.code = 11000;
          throw err;
        }
      }

      const row: LedgerTransactionRecord = { _id: `tx-${txSeq++}`, ...entry };
      cur.transactions.push(row);
      return { ...row };
    },

    deleteCreditTransactionById: async (transactionId) => {
      const cur = state();
      const idx = cur.transactions.findIndex((t) => t._id === transactionId);
      if (idx !== -1) cur.transactions.splice(idx, 1);
    },

    startDbSession: async () => {
      if (options?.mode === 'standalone') {
        return {
          withTransaction: async () => {
            const err: any = new Error(
              'Transaction numbers are only allowed on a replica set member or mongos'
            );
            err.code = 20;
            err.codeName = 'IllegalOperation';
            throw err;
          },
          endSession: async () => undefined,
        } as any;
      }

      // Simulated MongoDB ACID replica-set transaction: commits snapshot on success, aborts on error
      return {
        withTransaction: async (fn: () => Promise<void>) => {
          activeSnapshot = cloneDbState({ sessions, users, transactions });
          try {
            await fn();
            // Commit snapshot atomically
            sessions.clear();
            for (const [k, v] of activeSnapshot.sessions) sessions.set(k, v);
            users.clear();
            for (const [k, v] of activeSnapshot.users) users.set(k, v);
            transactions.splice(0, transactions.length, ...activeSnapshot.transactions);
          } finally {
            activeSnapshot = null;
          }
        },
        endSession: async () => undefined,
      } as any;
    },
  };

  return { sessions, users, transactions, store };
};

test('eligible session completion awards exact credits, reputation, counts, and audit ledger row', async () => {
  const db = createTestLedgerDb({ mode: 'replica_set' });

  const res = await completeSessionAtomically(
    { sessionId: 'sess-1', actorUserId: 'learner-1', isAdmin: false },
    db.store
  );

  assert.equal(res.session.status, 'completed');
  const mentor = db.users.get('mentor-1')!;
  const learner = db.users.get('learner-1')!;

  assert.equal(mentor.credits, 30 + MENTOR_SESSION_CREDITS);
  assert.equal(mentor.reputationScore, 100 + MENTOR_SESSION_REPUTATION);
  assert.equal(mentor.sessionsCompleted, 3);

  assert.equal(learner.credits, 30);
  assert.equal(learner.reputationScore, 100 + LEARNER_SESSION_REPUTATION);
  assert.equal(learner.sessionsCompleted, 2);

  assert.equal(db.transactions.length, 1);
  assert.equal(db.transactions[0].user, 'mentor-1');
  assert.equal(db.transactions[0].amount, 10);
  assert.equal(db.transactions[0].type, 'earned');
  assert.equal(db.transactions[0].referenceId, 'sess-1');
  assert.match(db.transactions[0].description, /React & TypeScript/);
});

test('concurrent Promise.all and duplicate completion retries award credits strictly once', async () => {
  for (const mode of ['replica_set', 'standalone'] as const) {
    const db = createTestLedgerDb({ mode, asyncDelayMs: 12 });

    const results = await Promise.allSettled([
      completeSessionAtomically(
        { sessionId: 'sess-ongoing', actorUserId: 'mentor-1', isAdmin: false },
        db.store
      ),
      completeSessionAtomically(
        { sessionId: 'sess-ongoing', actorUserId: 'learner-1', isAdmin: false },
        db.store
      ),
    ]);

    const successes = results.filter((r) => r.status === 'fulfilled');
    const failures = results.filter((r) => r.status === 'rejected');

    assert.equal(successes.length, 1, `Expected 1 completion win in ${mode} mode`);
    assert.equal(failures.length, 1, `Expected 1 duplicate rejection in ${mode} mode`);
    assert.equal(db.users.get('mentor-1')!.credits, 40);
    assert.equal(db.transactions.length, 1);

    // Sequential duplicate retry also fails cleanly
    await assert.rejects(
      () =>
        completeSessionAtomically(
          { sessionId: 'sess-ongoing', actorUserId: 'mentor-1', isAdmin: false },
          db.store
        ),
      (err: any) => err instanceof LedgerError && err.statusCode === 400
    );
    assert.equal(db.users.get('mentor-1')!.credits, 40);
    assert.equal(db.transactions.length, 1);
  }
});

test('duplicate ledger referenceId (E11000) prevents double award and rolls back session status', async () => {
  const db = createTestLedgerDb({ mode: 'standalone' });
  // Pre-seed a conflicting ledger entry for sess-1
  db.transactions.push({
    _id: 'tx-existing',
    user: 'mentor-1',
    amount: 10,
    type: 'earned',
    description: 'Pre-existing',
    referenceId: 'sess-1',
  });

  await assert.rejects(
    () =>
      completeSessionAtomically(
        { sessionId: 'sess-1', actorUserId: 'mentor-1', isAdmin: false },
        db.store
      ),
    (err: any) => err instanceof LedgerError && err.statusCode === 409 && err.code === 'DUPLICATE_CREDIT_LEDGER'
  );

  // Session and mentor balance must be completely rolled back
  assert.equal(db.sessions.get('sess-1')!.status, 'upcoming');
  assert.equal(db.users.get('mentor-1')!.credits, 30);
  assert.equal(db.users.get('mentor-1')!.reputationScore, 100);
  assert.equal(db.users.get('mentor-1')!.sessionsCompleted, 2);
  assert.equal(db.transactions.length, 1);
});

test('ineligible session states (cancelled) and unauthorized users cannot award credits', async () => {
  const db = createTestLedgerDb({ mode: 'replica_set' });

  await assert.rejects(
    () =>
      completeSessionAtomically(
        { sessionId: 'sess-1', actorUserId: 'outsider-user', isAdmin: false },
        db.store
      ),
    (err: any) => err instanceof LedgerError && err.statusCode === 403
  );

  await assert.rejects(
    () =>
      completeSessionAtomically(
        { sessionId: 'sess-cancelled', actorUserId: 'mentor-1', isAdmin: false },
        db.store
      ),
    (err: any) => err instanceof LedgerError && err.statusCode === 400 && err.code === 'SESSION_CANCELLED'
  );

  assert.equal(db.users.get('mentor-1')!.credits, 30);
  assert.equal(db.transactions.length, 0);
});

test('partial failure mid-operation rolls back all writes in both replica-set and standalone modes', async () => {
  for (const mode of ['replica_set', 'standalone'] as const) {
    for (const failOn of ['create_tx', 'learner_update'] as const) {
      const db = createTestLedgerDb({ mode, failOn });

      await assert.rejects(() =>
        completeSessionAtomically(
          { sessionId: 'sess-1', actorUserId: 'mentor-1', isAdmin: false },
          db.store
        )
      );

      assert.equal(db.sessions.get('sess-1')!.status, 'upcoming', `${mode}/${failOn}: session reverted`);
      assert.equal(db.users.get('mentor-1')!.credits, 30, `${mode}/${failOn}: mentor credits reverted`);
      assert.equal(db.users.get('mentor-1')!.reputationScore, 100, `${mode}/${failOn}: mentor rep reverted`);
      assert.equal(db.users.get('mentor-1')!.sessionsCompleted, 2, `${mode}/${failOn}: mentor count reverted`);
      assert.equal(db.users.get('learner-1')!.reputationScore, 100, `${mode}/${failOn}: learner rep reverted`);
      assert.equal(db.users.get('learner-1')!.sessionsCompleted, 1, `${mode}/${failOn}: learner count reverted`);
      assert.equal(db.transactions.length, 0, `${mode}/${failOn}: no partial ledger rows left behind`);
    }
  }
});

test('perk redemption enforces positive cost, prevents concurrent overspend, and rolls back on ledger error', async () => {
  // 1. Invalid cost validation
  const dbValidation = createTestLedgerDb({ mode: 'standalone' });
  await assert.rejects(
    () =>
      redeemCreditsAtomically(
        { userId: 'mentor-1', perkName: 'Verified Mentor Badge', cost: -50 },
        dbValidation.store
      ),
    (err: any) => err instanceof LedgerError && err.statusCode === 400 && err.code === 'INVALID_COST'
  );

  // 2. Concurrent Promise.all overspend protection (balance 30, two concurrent 20-credit redemptions)
  const dbRace = createTestLedgerDb({ mode: 'standalone', asyncDelayMs: 10 });
  const raceResults = await Promise.allSettled([
    redeemCreditsAtomically(
      { userId: 'mentor-1', perkName: 'Verified Mentor Badge', cost: 20, idempotencyKey: 'redeem-1' },
      dbRace.store
    ),
    redeemCreditsAtomically(
      { userId: 'mentor-1', perkName: 'Priority Search', cost: 20, idempotencyKey: 'redeem-2' },
      dbRace.store
    ),
  ]);

  assert.equal(raceResults.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(raceResults.filter((r) => r.status === 'rejected').length, 1);
  assert.equal(dbRace.users.get('mentor-1')!.credits, 10);
  assert.equal(dbRace.transactions.length, 1);
  assert.equal(dbRace.transactions[0].type, 'spent');

  // 3. Partial failure on ledger insert rolls back deducted credits and badge
  const dbFail = createTestLedgerDb({ mode: 'standalone', failOn: 'create_tx' });
  await assert.rejects(() =>
    redeemCreditsAtomically(
      { userId: 'mentor-1', perkName: 'Verified Mentor Badge', cost: 20 },
      dbFail.store
    )
  );
  assert.equal(dbFail.users.get('mentor-1')!.credits, 30);
  assert.deepEqual(dbFail.users.get('mentor-1')!.badges, []);
  assert.equal(dbFail.transactions.length, 0);
});

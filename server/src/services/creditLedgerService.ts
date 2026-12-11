import mongoose, { ClientSession } from 'mongoose';
import { Session, SessionStatus } from '../models/Session';
import { User } from '../models/User';
import { CreditTransaction, CreditTransactionType } from '../models/CreditTransaction';

export const MENTOR_SESSION_CREDITS = 10;
export const MENTOR_SESSION_REPUTATION = 15;
export const LEARNER_SESSION_REPUTATION = 5;

export class LedgerError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'LedgerError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface LedgerSessionRecord {
  _id: any;
  mentor: any;
  learner: any;
  skill: string;
  status: SessionStatus;
}

export interface LedgerUserRecord {
  _id: any;
  credits: number;
  reputationScore: number;
  sessionsCompleted: number;
  badges: string[];
}

export interface LedgerTransactionRecord {
  _id?: any;
  user: any;
  amount: number;
  type: CreditTransactionType;
  description: string;
  referenceId?: string;
  idempotencyKey?: string;
}

export interface CreditLedgerStore {
  findSessionById: (sessionId: string, dbSession?: ClientSession) => Promise<LedgerSessionRecord | null>;
  transitionSessionToCompleted: (
    sessionId: string,
    dbSession?: ClientSession
  ) => Promise<LedgerSessionRecord | null>;
  revertSessionStatus: (
    sessionId: string,
    previousStatus: SessionStatus
  ) => Promise<void>;
  incrementUserStats: (
    userId: string,
    deltas: { credits?: number; reputationScore?: number; sessionsCompleted?: number },
    dbSession?: ClientSession
  ) => Promise<LedgerUserRecord | null>;
  findUserById: (userId: string, dbSession?: ClientSession) => Promise<LedgerUserRecord | null>;
  debitUserCreditsIfSufficient: (
    userId: string,
    cost: number,
    badgeToAdd?: string,
    dbSession?: ClientSession
  ) => Promise<LedgerUserRecord | null>;
  compensateUserDebit: (
    userId: string,
    cost: number,
    badgeToRemove?: string
  ) => Promise<void>;
  createCreditTransaction: (
    entry: Omit<LedgerTransactionRecord, '_id'>,
    dbSession?: ClientSession
  ) => Promise<LedgerTransactionRecord>;
  deleteCreditTransactionById: (transactionId: string) => Promise<void>;
  startDbSession?: () => Promise<ClientSession | null>;
}

const defaultStore: CreditLedgerStore = {
  findSessionById: async (sessionId, dbSession) => {
    const q = Session.findById(sessionId).select('_id mentor learner skill status');
    if (dbSession) q.session(dbSession);
    return q.lean() as Promise<LedgerSessionRecord | null>;
  },

  transitionSessionToCompleted: async (sessionId, dbSession) => {
    return Session.findOneAndUpdate(
      { _id: sessionId, status: { $in: ['upcoming', 'ongoing'] } },
      { $set: { status: 'completed' } },
      { new: true, ...(dbSession ? { session: dbSession } : {}) }
    )
      .select('_id mentor learner skill status')
      .lean() as Promise<LedgerSessionRecord | null>;
  },

  revertSessionStatus: async (sessionId, previousStatus) => {
    await Session.findByIdAndUpdate(sessionId, { $set: { status: previousStatus } });
  },

  incrementUserStats: async (userId, deltas, dbSession) => {
    const inc: Record<string, number> = {};
    if (deltas.credits) inc.credits = deltas.credits;
    if (deltas.reputationScore) inc.reputationScore = deltas.reputationScore;
    if (deltas.sessionsCompleted) inc.sessionsCompleted = deltas.sessionsCompleted;

    return User.findByIdAndUpdate(
      userId,
      { $inc: inc },
      { new: true, ...(dbSession ? { session: dbSession } : {}) }
    )
      .select('_id credits reputationScore sessionsCompleted badges')
      .lean() as Promise<LedgerUserRecord | null>;
  },

  findUserById: async (userId, dbSession) => {
    const q = User.findById(userId).select('_id credits reputationScore sessionsCompleted badges');
    if (dbSession) q.session(dbSession);
    return q.lean() as Promise<LedgerUserRecord | null>;
  },

  debitUserCreditsIfSufficient: async (userId, cost, badgeToAdd, dbSession) => {
    const update: Record<string, any> = { $inc: { credits: -cost } };
    if (badgeToAdd) {
      update.$addToSet = { badges: badgeToAdd };
    }
    return User.findOneAndUpdate(
      { _id: userId, credits: { $gte: cost } },
      update,
      { new: true, ...(dbSession ? { session: dbSession } : {}) }
    )
      .select('_id credits reputationScore sessionsCompleted badges')
      .lean() as Promise<LedgerUserRecord | null>;
  },

  compensateUserDebit: async (userId, cost, badgeToRemove) => {
    const update: Record<string, any> = { $inc: { credits: cost } };
    if (badgeToRemove) {
      update.$pull = { badges: badgeToRemove };
    }
    await User.findByIdAndUpdate(userId, update);
  },

  createCreditTransaction: async (entry, dbSession) => {
    const doc = new CreditTransaction(entry);
    await doc.save(dbSession ? { session: dbSession } : undefined);
    return doc.toObject() as LedgerTransactionRecord;
  },

  deleteCreditTransactionById: async (transactionId) => {
    await CreditTransaction.findByIdAndDelete(transactionId);
  },

  startDbSession: async () => {
    if (mongoose.connection.readyState !== 1) {
      return null;
    }
    return mongoose.startSession();
  },
};

const resourceLocks = new Map<string, Promise<void>>();

const withResourceLock = async <T>(key: string, fn: () => Promise<T>): Promise<T> => {
  const previous = resourceLocks.get(key) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const tail = previous.then(() => current);
  resourceLocks.set(key, tail);

  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (resourceLocks.get(key) === tail) {
      resourceLocks.delete(key);
    }
  }
};

const isStandaloneTransactionUnsupportedError = (err: any): boolean => {
  if (!err) return false;
  const msg = String(err.message || '').toLowerCase();
  return (
    err.code === 20 ||
    err.codeName === 'IllegalOperation' ||
    msg.includes('replica set') ||
    msg.includes('transaction numbers are only allowed') ||
    msg.includes('sessions are not supported')
  );
};

const isDuplicateKeyError = (err: any): boolean =>
  Boolean(err && (err.code === 11000 || String(err.message || '').includes('E11000')));

/**
 * Executes a multi-document ledger operation inside a MongoDB ACID transaction when connected
 * to a replica set. When running against standalone MongoDB (which does not support multi-document
 * transactions), falls back cleanly and runs reverse-ordered compensation actions on failure.
 *
 * Replica-Set Requirement:
 * MongoDB multi-document ACID transactions require a replica set deployment (e.g., Atlas or local
 * `mongod --replSet rs0`). Standalone `mongod` deployments rely on the compensation stack plus
 * atomic conditional `findOneAndUpdate` guards and unique partial indexes on `CreditTransaction`.
 */
const runWithTransactionOrCompensation = async <T>(
  work: (
    dbSession: ClientSession | undefined,
    registerRollback: (rollbackFn: () => Promise<void>) => void
  ) => Promise<T>,
  startDbSession: () => Promise<ClientSession | null>
): Promise<T> => {
  const dbSession = await startDbSession().catch(() => null);

  if (dbSession) {
    try {
      let result!: T;
      await dbSession.withTransaction(async () => {
        result = await work(dbSession, () => {
          // Inside a real MongoDB transaction, aborting rolls back all writes automatically
        });
      });
      return result;
    } catch (err: any) {
      if (!isStandaloneTransactionUnsupportedError(err)) {
        throw err;
      }
      // Fall through to standalone compensation mode
    } finally {
      await dbSession.endSession().catch(() => undefined);
    }
  }

  const rollbackStack: Array<() => Promise<void>> = [];
  try {
    return await work(undefined, (fn) => {
      rollbackStack.push(fn);
    });
  } catch (err) {
    for (let i = rollbackStack.length - 1; i >= 0; i -= 1) {
      await rollbackStack[i]().catch((rollbackErr) => {
        console.error('[CreditLedger] Compensation rollback step failed:', rollbackErr);
      });
    }
    throw err;
  }
};

export interface CompleteSessionParams {
  sessionId: string;
  actorUserId: string;
  isAdmin: boolean;
  mentorCredits?: number;
}

export interface AdjustCreditsParams {
  userId: string;
  amount: number;
  direction: 'grant' | 'deduct';
  reason: string;
  referenceId: string;
  idempotencyKey: string;
}

export const adjustCreditsAtomically = async (
  params: AdjustCreditsParams,
  store: CreditLedgerStore = defaultStore
): Promise<{ user: LedgerUserRecord; transaction: LedgerTransactionRecord }> =>
  withResourceLock(`user_credits:${params.userId}`, () =>
    runWithTransactionOrCompensation(async (dbSession, registerRollback) => {
      const existingUser = await store.findUserById(params.userId, dbSession);
      if (!existingUser) {
        throw new LedgerError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      const delta = params.direction === 'grant' ? params.amount : -params.amount;
      if (delta < 0 && existingUser.credits < params.amount) {
        throw new LedgerError(
          400,
          'INSUFFICIENT_CREDITS',
          'User has insufficient credits for this deduction.'
        );
      }

      const updatedUser = await store.incrementUserStats(
        params.userId,
        { credits: delta },
        dbSession
      );
      if (!updatedUser) {
        throw new LedgerError(404, 'USER_NOT_FOUND', 'User not found.');
      }
      registerRollback(async () => {
        await store.incrementUserStats(params.userId, { credits: -delta });
      });

      const transaction = await store.createCreditTransaction(
        {
          user: params.userId,
          amount: delta,
          type: delta >= 0 ? 'bonus' : 'spent',
          description: params.reason,
          referenceId: params.referenceId,
          idempotencyKey: params.idempotencyKey,
        },
        dbSession
      );

      return { user: updatedUser, transaction };
    }, store.startDbSession || (async () => null))
  );

export interface CompleteSessionResult {
  session: LedgerSessionRecord;
  transaction: LedgerTransactionRecord;
}

/**
 * Atomically and idempotently marks an eligible (`upcoming` or `ongoing`) session as `completed`
 * and awards mentor/learner credits, reputation, session counts, and the audit ledger row.
 */
export const completeSessionAtomically = async (
  params: CompleteSessionParams,
  store: CreditLedgerStore = defaultStore
): Promise<CompleteSessionResult> => {
  return withResourceLock(`session:${params.sessionId}`, async () => {
    const existing = await store.findSessionById(params.sessionId);
    if (!existing) {
      throw new LedgerError(404, 'SESSION_NOT_FOUND', 'Session not found.');
    }

    const mentorId = String(existing.mentor);
    const learnerId = String(existing.learner);

    if (params.actorUserId !== mentorId && params.actorUserId !== learnerId && !params.isAdmin) {
      throw new LedgerError(
        403,
        'FORBIDDEN_SESSION_ACTOR',
        'Only session participants or administrators can update session status.'
      );
    }

    if (existing.status === 'cancelled') {
      throw new LedgerError(
        400,
        'SESSION_CANCELLED',
        'Cannot complete a session that has been cancelled.'
      );
    }

    if (existing.status === 'completed') {
      throw new LedgerError(
        400,
        'SESSION_ALREADY_COMPLETED',
        'Session is already marked as completed.'
      );
    }

    const startDbSession = store.startDbSession ?? (() => Promise.resolve(null));

    try {
      return await runWithTransactionOrCompensation(async (dbSession, registerRollback) => {
        const current = await store.findSessionById(params.sessionId, dbSession);
        if (!current) {
          throw new LedgerError(404, 'SESSION_NOT_FOUND', 'Session not found.');
        }
        if (current.status === 'cancelled') {
          throw new LedgerError(
            400,
            'SESSION_CANCELLED',
            'Cannot complete a session that has been cancelled.'
          );
        }
        if (current.status === 'completed') {
          throw new LedgerError(
            400,
            'SESSION_ALREADY_COMPLETED',
            'Session is already marked as completed.'
          );
        }

        const previousStatus = current.status;
        const completedSession = await store.transitionSessionToCompleted(params.sessionId, dbSession);
        if (!completedSession) {
          throw new LedgerError(
            400,
            'SESSION_NOT_ELIGIBLE',
            'Session is no longer eligible for completion.'
          );
        }
        registerRollback(() => store.revertSessionStatus(params.sessionId, previousStatus));

        const rewardCredits =
          typeof params.mentorCredits === 'number' && params.mentorCredits >= 0
            ? params.mentorCredits
            : MENTOR_SESSION_CREDITS;

        const updatedMentor = await store.incrementUserStats(
          mentorId,
          {
            credits: rewardCredits,
            sessionsCompleted: 1,
            reputationScore: MENTOR_SESSION_REPUTATION,
          },
          dbSession
        );
        if (!updatedMentor) {
          throw new LedgerError(404, 'MENTOR_NOT_FOUND', 'Mentor account not found.');
        }
        registerRollback(async () => {
          await store.incrementUserStats(mentorId, {
            credits: -rewardCredits,
            sessionsCompleted: -1,
            reputationScore: -MENTOR_SESSION_REPUTATION,
          });
        });

        const ledgerEntry = await store.createCreditTransaction(
          {
            user: completedSession.mentor,
            amount: rewardCredits,
            type: 'earned',
            description: `Taught skill '${completedSession.skill}' session with learner`,
            referenceId: String(completedSession._id),
            idempotencyKey: `session_complete:${String(completedSession._id)}:${mentorId}`,
          },
          dbSession
        );
        if (ledgerEntry._id) {
          registerRollback(() => store.deleteCreditTransactionById(String(ledgerEntry._id)));
        }

        const updatedLearner = await store.incrementUserStats(
          learnerId,
          {
            sessionsCompleted: 1,
            reputationScore: LEARNER_SESSION_REPUTATION,
          },
          dbSession
        );
        if (!updatedLearner) {
          throw new LedgerError(404, 'LEARNER_NOT_FOUND', 'Learner account not found.');
        }
        registerRollback(async () => {
          await store.incrementUserStats(learnerId, {
            sessionsCompleted: -1,
            reputationScore: -LEARNER_SESSION_REPUTATION,
          });
        });

        return { session: completedSession, transaction: ledgerEntry };
      }, startDbSession);
    } catch (err: any) {
      if (err instanceof LedgerError) {
        throw err;
      }
      if (isDuplicateKeyError(err)) {
        throw new LedgerError(
          409,
          'DUPLICATE_CREDIT_LEDGER',
          'Completion credits have already been recorded for this session.'
        );
      }
      throw err;
    }
  });
};

export interface RedeemCreditsParams {
  userId: string;
  perkName: string;
  cost: number;
  idempotencyKey?: string;
  referenceId?: string;
}

export interface RedeemCreditsResult {
  credits: number;
  badges: string[];
  transaction: LedgerTransactionRecord;
}

/**
 * Atomically debits user credits (using conditional balance verification) and records
 * a `'spent'` `CreditTransaction` ledger entry, rolling back on partial failure.
 */
export const redeemCreditsAtomically = async (
  params: RedeemCreditsParams,
  store: CreditLedgerStore = defaultStore
): Promise<RedeemCreditsResult> => {
  if (!params.perkName || typeof params.perkName !== 'string' || params.perkName.trim().length === 0) {
    throw new LedgerError(400, 'INVALID_PERK', 'A valid perkName is required.');
  }

  if (typeof params.cost !== 'number' || !Number.isFinite(params.cost) || params.cost <= 0) {
    throw new LedgerError(400, 'INVALID_COST', 'Perk cost must be a positive number.');
  }

  const cleanPerkName = params.perkName.trim();
  const startDbSession = store.startDbSession ?? (() => Promise.resolve(null));

  return withResourceLock(`user_credits:${params.userId}`, async () => {
    try {
      return await runWithTransactionOrCompensation(async (dbSession, registerRollback) => {
        const existingUser = await store.findUserById(params.userId, dbSession);
        if (!existingUser) {
          throw new LedgerError(404, 'USER_NOT_FOUND', 'User not found.');
        }

        if (existingUser.credits < params.cost) {
          throw new LedgerError(400, 'INSUFFICIENT_CREDITS', 'Insufficient credit balance.');
        }

        const badgeToGrant =
          cleanPerkName === 'Verified Mentor Badge' &&
          !(existingUser.badges || []).includes('Verified Mentor')
            ? 'Verified Mentor'
            : undefined;

        const debitedUser = await store.debitUserCreditsIfSufficient(
          params.userId,
          params.cost,
          badgeToGrant,
          dbSession
        );
        if (!debitedUser) {
          throw new LedgerError(400, 'INSUFFICIENT_CREDITS', 'Insufficient credit balance.');
        }
        registerRollback(() => store.compensateUserDebit(params.userId, params.cost, badgeToGrant));

        const tx = await store.createCreditTransaction(
          {
            user: params.userId,
            amount: params.cost,
            type: 'spent',
            description: `Redeemed reward: ${cleanPerkName}`,
            ...(params.referenceId ? { referenceId: params.referenceId } : {}),
            ...(params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : {}),
          },
          dbSession
        );
        if (tx._id) {
          registerRollback(() => store.deleteCreditTransactionById(String(tx._id)));
        }

        return {
          credits: debitedUser.credits,
          badges: debitedUser.badges || [],
          transaction: tx,
        };
      }, startDbSession);
    } catch (err: any) {
      if (err instanceof LedgerError) {
        throw err;
      }
      if (isDuplicateKeyError(err)) {
        throw new LedgerError(
          409,
          'DUPLICATE_REDEMPTION',
          'This credit redemption has already been processed.'
        );
      }
      throw err;
    }
  });
};

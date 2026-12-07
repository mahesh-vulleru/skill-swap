import mongoose, { ClientSession } from 'mongoose';
import { ISession, Session } from '../models/Session';
import {
  DEFAULT_TIMEZONE,
  doUtcIntervalsOverlap,
  toUtcSessionInterval,
} from './availabilityService';

export const ACTIVE_SESSION_STATUSES = ['upcoming', 'ongoing'] as const;

export interface ConflictDetails {
  conflictingSessionId: string;
  conflictingParticipants: Array<'mentor' | 'learner'>;
  requestedWindowUtc: { start: string; end: string };
  existingWindowUtc: { start: string; end: string };
}

export class SessionConflictError extends Error {
  public readonly statusCode = 409;
  public readonly code = 'SESSION_CONFLICT';
  public readonly conflict?: ConflictDetails;

  constructor(message: string, conflict?: ConflictDetails) {
    super(message);
    this.name = 'SessionConflictError';
    this.conflict = conflict;
  }
}

export interface BookSessionInput {
  mentorId: string;
  learnerId: string;
  skill: string;
  topic: string;
  date: string;
  time: string;
  durationMinutes: number;
  timezone: string;
  startMs: number;
  endMs: number;
  mode?: 'Google Meet' | 'Zoom' | 'SkillSwap Live Video';
  meetingLink: string;
  notes?: string;
  exchangeId?: string;
}

export interface SessionConflictRecord {
  _id?: unknown;
  mentor?: unknown;
  learner?: unknown;
  date?: string;
  time?: string;
  durationMinutes?: number;
  timezone?: string;
  startUtc?: Date;
  endUtc?: Date;
  status?: string;
}

export interface SessionStoreLike {
  findActiveForParticipants: (
    participantIds: string[],
    startMs: number,
    endMs: number,
    excludeSessionId?: string,
    dbSession?: ClientSession
  ) => Promise<SessionConflictRecord[]>;
  createSessionDoc: (
    payload: Record<string, any>,
    dbSession?: ClientSession
  ) => Promise<SessionConflictRecord>;
  startDbSession?: () => Promise<ClientSession | null>;
}

const defaultStore: SessionStoreLike = {
  findActiveForParticipants: async (
    participantIds,
    startMs,
    endMs,
    excludeSessionId,
    dbSession
  ) => {
    const query: Record<string, any> = {
      status: { $in: ACTIVE_SESSION_STATUSES },
      $or: [
        { mentor: { $in: participantIds } },
        { learner: { $in: participantIds } },
      ],
      $and: [
        {
          $or: [
            {
              startUtc: { $lt: new Date(endMs) },
              endUtc: { $gt: new Date(startMs) },
            },
            { startUtc: { $exists: false } },
            { startUtc: null },
          ],
        },
      ],
    };

    if (excludeSessionId) {
      query._id = { $ne: excludeSessionId };
    }

    const q = Session.find(query).select(
      '_id mentor learner date time durationMinutes timezone startUtc endUtc status'
    );
    if (dbSession) {
      q.session(dbSession);
    }
    return q.lean();
  },

  createSessionDoc: async (payload, dbSession) => {
    const doc = new Session(payload);
    await doc.save(dbSession ? { session: dbSession } : undefined);
    return doc;
  },

  startDbSession: async () => {
    if (mongoose.connection.readyState !== 1) {
      return null;
    }
    return mongoose.startSession();
  },
};

/**
 * In-process per-participant async mutex queue.
 * Locks are acquired in canonical sorted order of participant IDs to prevent deadlocks
 * when two bookings involve the same pair (or overlapping pairs) of participants.
 */
const participantLocks = new Map<string, Promise<void>>();

export const withParticipantLocks = async <T>(
  participantIds: string[],
  fn: () => Promise<T>
): Promise<T> => {
  const orderedIds = Array.from(
    new Set(participantIds.map((id) => String(id)).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const acquireNext = async (idx: number): Promise<T> => {
    if (idx >= orderedIds.length) {
      return fn();
    }

    const key = orderedIds[idx];
    const previous = participantLocks.get(key) ?? Promise.resolve();

    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });

    const tail = previous.then(() => current);
    participantLocks.set(key, tail);

    await previous;
    try {
      return await acquireNext(idx + 1);
    } finally {
      release();
      if (participantLocks.get(key) === tail) {
        participantLocks.delete(key);
      }
    }
  };

  return acquireNext(0);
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
 * Executes `work` inside a MongoDB replica-set transaction when available,
 * automatically falling back to non-transactional execution on standalone MongoDB
 * instances (which do not support multi-document transactions).
 *
 * Replica-Set Note:
 * Full multi-process ACID snapshot isolation requires MongoDB running as a replica set
 * (e.g., MongoDB Atlas or local `rs.initiate()`). On standalone MongoDB or unit tests,
 * sorted per-participant locking + partial unique indexes still enforce conflict safety.
 */
export const runWithTransactionFallback = async <T>(
  work: (dbSession?: ClientSession) => Promise<T>,
  startDbSession: () => Promise<ClientSession | null> = defaultStore.startDbSession!
): Promise<T> => {
  const dbSession = await startDbSession().catch(() => null);
  if (!dbSession) {
    return work(undefined);
  }

  let attemptedCommit = false;
  try {
    let result!: T;
    await dbSession.withTransaction(async () => {
      attemptedCommit = true;
      result = await work(dbSession);
    });
    return result;
  } catch (err: any) {
    if (isStandaloneTransactionUnsupportedError(err)) {
      return work(undefined);
    }
    if (!attemptedCommit && isStandaloneTransactionUnsupportedError(err)) {
      return work(undefined);
    }
    throw err;
  } finally {
    await dbSession.endSession().catch(() => undefined);
  }
};

const resolveExistingIntervalMs = (
  existing: SessionConflictRecord
): { startMs: number; endMs: number } | null => {
  if (existing.startUtc instanceof Date && existing.endUtc instanceof Date) {
    return {
      startMs: existing.startUtc.getTime(),
      endMs: existing.endUtc.getTime(),
    };
  }
  if (existing.date && existing.time) {
    const derived = toUtcSessionInterval(
      existing.date,
      existing.time,
      existing.durationMinutes || 60,
      existing.timezone ?? DEFAULT_TIMEZONE
    );
    if (derived) {
      return { startMs: derived.startMs, endMs: derived.endMs };
    }
  }
  return null;
};

/**
 * Checks whether either the mentor or learner already has an active (upcoming/ongoing)
 * overlapping session in UTC, regardless of exchangeId.
 */
export const findParticipantConflict = async (
  params: {
    mentorId: string;
    learnerId: string;
    startMs: number;
    endMs: number;
    excludeSessionId?: string;
  },
  dbSession?: ClientSession,
  store: SessionStoreLike = defaultStore
): Promise<ConflictDetails | null> => {
  const participantIds = Array.from(
    new Set([String(params.mentorId), String(params.learnerId)].filter(Boolean))
  );

  const candidates = await store.findActiveForParticipants(
    participantIds,
    params.startMs,
    params.endMs,
    params.excludeSessionId,
    dbSession
  );

  for (const existing of candidates) {
    const existingBounds = resolveExistingIntervalMs(existing);
    if (!existingBounds) continue;

    if (
      doUtcIntervalsOverlap(
        params.startMs,
        params.endMs,
        existingBounds.startMs,
        existingBounds.endMs
      )
    ) {
      const existingMentor = String(existing.mentor ?? '');
      const existingLearner = String(existing.learner ?? '');
      const conflictingParticipants: Array<'mentor' | 'learner'> = [];

      if (existingMentor === String(params.mentorId) || existingLearner === String(params.mentorId)) {
        conflictingParticipants.push('mentor');
      }
      if (
        String(params.learnerId) !== String(params.mentorId) &&
        (existingMentor === String(params.learnerId) || existingLearner === String(params.learnerId))
      ) {
        conflictingParticipants.push('learner');
      }

      return {
        conflictingSessionId: String(existing._id ?? ''),
        conflictingParticipants,
        requestedWindowUtc: {
          start: new Date(params.startMs).toISOString(),
          end: new Date(params.endMs).toISOString(),
        },
        existingWindowUtc: {
          start: new Date(existingBounds.startMs).toISOString(),
          end: new Date(existingBounds.endMs).toISOString(),
        },
      };
    }
  }

  return null;
};

const formatConflictMessage = (conflict: ConflictDetails): string => {
  const who =
    conflict.conflictingParticipants.length === 2
      ? 'Both mentor and learner already have'
      : conflict.conflictingParticipants[0] === 'mentor'
      ? 'The selected mentor already has'
      : 'The learner already has';

  return `${who} an overlapping active session between ${conflict.existingWindowUtc.start} and ${conflict.existingWindowUtc.end}.`;
};

/**
 * Concurrency-safe booking operation:
 * 1. Serializes concurrent attempts per participant via sorted mutex locks.
 * 2. Executes inside a MongoDB replica-set transaction when supported (falling back cleanly on standalone).
 * 3. Checks active overlaps for both mentor and learner immediately before persistence.
 * 4. Maps DB duplicate-key violations (E11000) and interval overlaps to SessionConflictError (HTTP 409).
 */
export const bookSessionAtomically = async (
  input: BookSessionInput,
  store: SessionStoreLike = defaultStore
): Promise<SessionConflictRecord> => {
  return withParticipantLocks([input.mentorId, input.learnerId], async () => {
    try {
      return await runWithTransactionFallback(async (dbSession) => {
        const conflict = await findParticipantConflict(
          {
            mentorId: input.mentorId,
            learnerId: input.learnerId,
            startMs: input.startMs,
            endMs: input.endMs,
          },
          dbSession,
          store
        );

        if (conflict) {
          throw new SessionConflictError(formatConflictMessage(conflict), conflict);
        }

        return store.createSessionDoc(
          {
            mentor: input.mentorId,
            learner: input.learnerId,
            skill: input.skill,
            topic: input.topic,
            date: input.date,
            time: input.time,
            durationMinutes: input.durationMinutes,
            timezone: input.timezone,
            startUtc: new Date(input.startMs),
            endUtc: new Date(input.endMs),
            mode: input.mode || 'Google Meet',
            meetingLink: input.meetingLink,
            notes: input.notes || '',
            status: 'upcoming',
            exchangeId: input.exchangeId || undefined,
          },
          dbSession
        );
      }, store.startDbSession);
    } catch (err: any) {
      if (err instanceof SessionConflictError) {
        throw err;
      }
      if (isDuplicateKeyError(err)) {
        throw new SessionConflictError(
          'Duplicate or overlapping active session detected for one of the participants.',
          {
            conflictingSessionId: '',
            conflictingParticipants: ['mentor', 'learner'],
            requestedWindowUtc: {
              start: new Date(input.startMs).toISOString(),
              end: new Date(input.endMs).toISOString(),
            },
            existingWindowUtc: {
              start: new Date(input.startMs).toISOString(),
              end: new Date(input.endMs).toISOString(),
            },
          }
        );
      }
      throw err;
    }
  });
};

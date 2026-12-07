import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  bookSessionAtomically,
  SessionConflictError,
  SessionStoreLike,
} from '../services/sessionBookingService';
import { toUtcSessionInterval } from '../services/availabilityService';
import { createSession } from '../controllers/sessionController';
import { Session } from '../models/Session';
import { User } from '../models/User';
import { Notification } from '../models/Notification';

interface InMemorySessionRow {
  _id: string;
  mentor: string;
  learner: string;
  skill: string;
  topic: string;
  date: string;
  time: string;
  durationMinutes: number;
  timezone: string;
  startUtc: Date;
  endUtc: Date;
  status: 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
  exchangeId?: string;
}

const createInMemoryStore = (options?: {
  asyncDelayMs?: number;
  transactionMode?: 'replica_set' | 'standalone_error';
}): { store: SessionStoreLike; rows: InMemorySessionRow[] } => {
  const rows: InMemorySessionRow[] = [];
  let seq = 1;
  const delay = () =>
    options?.asyncDelayMs
      ? new Promise<void>((resolve) => setTimeout(resolve, options.asyncDelayMs))
      : Promise.resolve();

  const store: SessionStoreLike = {
    findActiveForParticipants: async (participantIds, startMs, endMs, excludeSessionId) => {
      await delay();
      return rows.filter((r) => {
        if (r.status !== 'upcoming' && r.status !== 'ongoing') return false;
        if (excludeSessionId && r._id === excludeSessionId) return false;
        const involvesParticipant =
          participantIds.includes(r.mentor) || participantIds.includes(r.learner);
        if (!involvesParticipant) return false;
        return r.startUtc.getTime() < endMs && startMs < r.endUtc.getTime();
      });
    },
    createSessionDoc: async (payload) => {
      await delay();
      const row: InMemorySessionRow = {
        _id: `sess-${seq++}`,
        mentor: String(payload.mentor),
        learner: String(payload.learner),
        skill: payload.skill,
        topic: payload.topic,
        date: payload.date,
        time: payload.time,
        durationMinutes: payload.durationMinutes,
        timezone: payload.timezone,
        startUtc: payload.startUtc,
        endUtc: payload.endUtc,
        status: payload.status ?? 'upcoming',
        exchangeId: payload.exchangeId,
      };
      rows.push(row);
      return row as any;
    },
    startDbSession: async () => {
      if (options?.transactionMode === 'standalone_error') {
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

      if (options?.transactionMode === 'replica_set') {
        return {
          withTransaction: async (fn: () => Promise<void>) => {
            await fn();
          },
          endSession: async () => undefined,
        } as any;
      }

      return null;
    },
  };

  return { store, rows };
};

const makeInput = (overrides: {
  mentorId?: string;
  learnerId?: string;
  date?: string;
  time?: string;
  durationMinutes?: number;
  timezone?: string;
  exchangeId?: string;
}) => {
  const date = overrides.date ?? '2026-11-25';
  const time = overrides.time ?? '10:00';
  const durationMinutes = overrides.durationMinutes ?? 60;
  const timezone = overrides.timezone ?? 'UTC';
  const utc = toUtcSessionInterval(date, time, durationMinutes, timezone)!;

  return {
    mentorId: overrides.mentorId ?? 'mentor-1',
    learnerId: overrides.learnerId ?? 'learner-1',
    skill: 'React & TypeScript',
    topic: 'Hooks architecture',
    date,
    time,
    durationMinutes,
    timezone,
    startMs: utc.startMs,
    endMs: utc.endMs,
    meetingLink: 'https://meet.google.com/ss-test',
    exchangeId: overrides.exchangeId,
  };
};

test('mentor conflict rejects overlapping booking for same mentor regardless of exchangeId', async () => {
  const { store } = createInMemoryStore();

  await bookSessionAtomically(
    makeInput({ mentorId: 'mentor-1', learnerId: 'learner-1', time: '10:00', exchangeId: 'ex-1' }),
    store
  );

  await assert.rejects(
    () =>
      bookSessionAtomically(
        makeInput({
          mentorId: 'mentor-1',
          learnerId: 'learner-2',
          time: '10:30',
          exchangeId: 'ex-2',
        }),
        store
      ),
    (err: any) => {
      assert.ok(err instanceof SessionConflictError);
      assert.equal(err.statusCode, 409);
      assert.equal(err.code, 'SESSION_CONFLICT');
      assert.ok(err.conflict?.conflictingParticipants.includes('mentor'));
      return true;
    }
  );
});

test('learner conflict rejects overlapping booking even when learner is in another role', async () => {
  const { store } = createInMemoryStore();

  // learner-1 is booked with mentor-1 at 10:00-11:00 UTC
  await bookSessionAtomically(
    makeInput({ mentorId: 'mentor-1', learnerId: 'learner-1', time: '10:00' }),
    store
  );

  // Different mentor (mentor-2) tries to book learner-1 at 10:15-11:15 UTC
  await assert.rejects(
    () =>
      bookSessionAtomically(
        makeInput({ mentorId: 'mentor-2', learnerId: 'learner-1', time: '10:15' }),
        store
      ),
    (err: any) => {
      assert.ok(err instanceof SessionConflictError);
      assert.equal(err.statusCode, 409);
      assert.ok(err.conflict?.conflictingParticipants.includes('learner'));
      return true;
    }
  );

  // Also blocked if learner-1 tries to mentor someone else during 10:00-11:00 UTC
  await assert.rejects(
    () =>
      bookSessionAtomically(
        makeInput({ mentorId: 'learner-1', learnerId: 'learner-3', time: '10:45' }),
        store
      ),
    (err: any) => {
      assert.ok(err instanceof SessionConflictError);
      assert.equal(err.statusCode, 409);
      assert.ok(err.conflict?.conflictingParticipants.includes('mentor'));
      return true;
    }
  );
});

test('adjacent non-overlapping sessions (10:00-11:00 and 11:00-12:00) both succeed', async () => {
  const { store, rows } = createInMemoryStore();

  const first = await bookSessionAtomically(
    makeInput({ mentorId: 'mentor-1', learnerId: 'learner-1', time: '10:00', durationMinutes: 60 }),
    store
  );
  const second = await bookSessionAtomically(
    makeInput({ mentorId: 'mentor-1', learnerId: 'learner-1', time: '11:00', durationMinutes: 60 }),
    store
  );
  const before = await bookSessionAtomically(
    makeInput({ mentorId: 'mentor-1', learnerId: 'learner-1', time: '09:00', durationMinutes: 60 }),
    store
  );

  assert.ok(first._id && second._id && before._id);
  assert.equal(rows.length, 3);
});

test('duplicate requests conflict while cancelled/completed sessions allow rebooking', async () => {
  const { store, rows } = createInMemoryStore();

  await bookSessionAtomically(
    makeInput({ mentorId: 'mentor-1', learnerId: 'learner-1', time: '14:00' }),
    store
  );

  // Exact duplicate active booking fails with 409
  await assert.rejects(
    () =>
      bookSessionAtomically(
        makeInput({ mentorId: 'mentor-1', learnerId: 'learner-1', time: '14:00' }),
        store
      ),
    (err: any) => err instanceof SessionConflictError && err.statusCode === 409
  );

  // If the first session is cancelled, booking the same slot succeeds
  rows[0].status = 'cancelled';
  const rebooked = await bookSessionAtomically(
    makeInput({ mentorId: 'mentor-1', learnerId: 'learner-1', time: '14:00' }),
    store
  );
  assert.ok(rebooked._id);

  // E11000 duplicate key error from partial unique index maps cleanly to 409 SessionConflictError
  const dupKeyStore: SessionStoreLike = {
    findActiveForParticipants: async () => [],
    createSessionDoc: async () => {
      const err: any = new Error('E11000 duplicate key error collection: skillswap.sessions');
      err.code = 11000;
      throw err;
    },
  };

  await assert.rejects(
    () => bookSessionAtomically(makeInput({ time: '15:00' }), dupKeyStore),
    (err: any) => err instanceof SessionConflictError && err.statusCode === 409
  );
});

test('concurrent Promise.all overlapping booking attempts allow strictly one success (replica-set & standalone fallback)', async () => {
  for (const mode of ['replica_set', 'standalone_error'] as const) {
    const { store, rows } = createInMemoryStore({
      asyncDelayMs: 15,
      transactionMode: mode,
    });

    const attempts = await Promise.allSettled([
      bookSessionAtomically(
        makeInput({ mentorId: 'mentor-race', learnerId: 'learner-a', time: '16:00', exchangeId: 'ex-1' }),
        store
      ),
      bookSessionAtomically(
        makeInput({ mentorId: 'mentor-race', learnerId: 'learner-b', time: '16:30', exchangeId: 'ex-2' }),
        store
      ),
      bookSessionAtomically(
        makeInput({ mentorId: 'mentor-race', learnerId: 'learner-c', time: '16:15', exchangeId: 'ex-3' }),
        store
      ),
    ]);

    const fulfilled = attempts.filter((a) => a.status === 'fulfilled');
    const rejected = attempts.filter((a) => a.status === 'rejected');

    assert.equal(fulfilled.length, 1, `Expected 1 winner in ${mode} mode`);
    assert.equal(rejected.length, 2, `Expected 2 409 rejections in ${mode} mode`);
    assert.equal(rows.length, 1);

    for (const r of rejected) {
      assert.ok(r.status === 'rejected' && r.reason instanceof SessionConflictError);
      assert.equal(r.reason.statusCode, 409);
    }
  }
});

test('createSession controller returns HTTP 409 on cross-timezone conflict and HTTP 201 on valid booking', async () => {
  const savedDocs: any[] = [];

  const origUserFindById = User.findById;
  const origSessionFind = Session.find;
  const origSessionSave = Session.prototype.save;
  const origSessionFindById = Session.findById;
  const origNotifCreate = Notification.create;
  const origStartSession = mongoose.startSession;

  (User as any).findById = (id: string) => ({
    select: async () => ({ _id: id, name: 'Partner User', availability: '', timezone: 'UTC' }),
  });

  (Session as any).find = (query: any) => {
    const ids = (query.$or || []).flatMap((clause: any) => clause.mentor?.$in || clause.learner?.$in || []);
    const matched = savedDocs.filter(
      (doc) =>
        ['upcoming', 'ongoing'].includes(doc.status) &&
        (ids.includes(String(doc.mentor)) || ids.includes(String(doc.learner)))
    );
    return {
      select: () => ({
        session: () => ({}),
        lean: async () => matched,
      }),
    };
  };

  Session.prototype.save = async function () {
    const doc = {
      _id: `db-sess-${savedDocs.length + 1}`,
      mentor: this.mentor,
      learner: this.learner,
      skill: this.skill,
      topic: this.topic,
      date: this.date,
      time: this.time,
      durationMinutes: this.durationMinutes,
      timezone: this.timezone,
      startUtc: new Date(
        toUtcSessionInterval(this.date, this.time, this.durationMinutes, this.timezone)!.startMs
      ),
      endUtc: new Date(
        toUtcSessionInterval(this.date, this.time, this.durationMinutes, this.timezone)!.endMs
      ),
      status: this.status,
    };
    savedDocs.push(doc);
    (this as any)._id = doc._id;
    return this as any;
  };

  (Session as any).findById = (id: string) => ({
    populate: () => ({
      populate: async () => savedDocs.find((d) => d._id === id) || { _id: id },
    }),
  });

  (Notification as any).create = async () => ({});
  (mongoose as any).startSession = async () => {
    throw new Error('No live DB');
  };

  const makeRes = () => {
    const res: any = { statusCode: 200, body: null };
    res.status = (code: number) => {
      res.statusCode = code;
      return res;
    };
    res.json = (payload: any) => {
      res.body = payload;
      return res;
    };
    return res;
  };

  try {
    const mentorId = new mongoose.Types.ObjectId().toString();
    const learner1Id = new mongoose.Types.ObjectId().toString();
    const learner2Id = new mongoose.Types.ObjectId().toString();

    // 1. Valid booking: 2026-11-25 18:00 UTC (18:00-19:00 UTC)
    const req1: any = {
      user: { _id: mentorId, name: 'Mentor', timezone: 'UTC' },
      body: {
        partnerId: learner1Id,
        skill: 'TypeScript',
        topic: 'Generics',
        date: '2026-11-25',
        time: '18:00',
        durationMinutes: 60,
        timezone: 'UTC',
      },
    };
    const res1 = makeRes();
    await createSession(req1, res1);
    assert.equal(res1.statusCode, 201);
    assert.equal(res1.body.success, true);

    // 2. Overlapping cross-timezone booking: 2026-11-25 10:30 America/Los_Angeles (18:30-19:30 UTC)
    const req2: any = {
      user: { _id: mentorId, name: 'Mentor', timezone: 'America/Los_Angeles' },
      body: {
        partnerId: learner2Id,
        skill: 'Node.js',
        topic: 'Streams',
        date: '2026-11-25',
        time: '10:30',
        durationMinutes: 60,
        timezone: 'America/Los_Angeles',
      },
    };
    const res2 = makeRes();
    await createSession(req2, res2);
    assert.equal(res2.statusCode, 409);
    assert.equal(res2.body.success, false);
    assert.equal(res2.body.code, 'SESSION_CONFLICT');
    assert.ok(res2.body.conflict?.conflictingParticipants.includes('mentor'));
  } finally {
    User.findById = origUserFindById;
    Session.find = origSessionFind;
    Session.prototype.save = origSessionSave;
    Session.findById = origSessionFindById;
    Notification.create = origNotifCreate;
    mongoose.startSession = origStartSession;
  }
});

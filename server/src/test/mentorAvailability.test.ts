import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { config } from '../config/env';
import { MentorAvailability } from '../models/MentorAvailability';
import { Session } from '../models/Session';
import { User } from '../models/User';

const makeToken = (id: string, role: string) =>
  jwt.sign({ id, role }, config.jwtSecret, { expiresIn: '1h' });

const invokeApp = (
  app: ReturnType<typeof createApp>,
  method: string,
  path: string,
  body?: unknown,
  token?: string
): Promise<{ status: number; data: any }> =>
  new Promise((resolve, reject) => {
    const sock = new PassThrough() as any;
    sock.remoteAddress = '127.0.0.1';
    const req = new http.IncomingMessage(sock);
    req.method = method;
    req.url = `/api${path}`;
    const payload = body !== undefined ? Buffer.from(JSON.stringify(body), 'utf8') : null;
    req.headers = {
      host: '127.0.0.1',
      ...(payload
        ? { 'content-type': 'application/json', 'content-length': String(payload.length) }
        : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    };
    const chunks: Buffer[] = [];
    const res = new http.ServerResponse(req);
    res.assignSocket(sock);
    res.write = ((c: any) => {
      if (c) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
      return true;
    }) as any;
    res.end = ((c: any) => {
      if (c) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
      const raw = Buffer.concat(chunks).toString('utf8');
      resolve({ status: res.statusCode, data: raw ? JSON.parse(raw) : {} });
      return res;
    }) as any;
    (app as any).handle(req, res, (err: any) => err && reject(err));
    if (payload) req.push(payload);
    req.push(null);
  });

test('PUT /api/mentor/availability enforces mentor authorization', async () => {
  const app = createApp();
  const learnerId = new mongoose.Types.ObjectId().toString();
  const origFindById = User.findById;

  User.findById = (() => ({
    select: async () => ({
      _id: learnerId,
      name: 'Learner',
      email: 'learner@test.com',
      role: 'learner',
      status: 'active',
    }),
  })) as any;

  try {
    const unauth = await invokeApp(app, 'PUT', '/mentor/availability', { timezone: 'UTC' });
    assert.equal(unauth.status, 401);

    const forbidden = await invokeApp(
      app,
      'PUT',
      '/mentor/availability',
      { timezone: 'UTC' },
      makeToken(learnerId, 'learner')
    );
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.data.code, 'FORBIDDEN_ROLE');
  } finally {
    User.findById = origFindById;
  }
});

test('PUT /api/mentor/availability validates timezone and slot times and persists', async () => {
  const app = createApp();
  const mentorId = new mongoose.Types.ObjectId().toString();
  const token = makeToken(mentorId, 'mentor');

  const origFindById = User.findById;
  const origFindOneAndUpdate = MentorAvailability.findOneAndUpdate;

  User.findById = (() => ({
    select: async () => ({
      _id: mentorId,
      name: 'Mentor',
      email: 'mentor@test.com',
      role: 'mentor',
      status: 'active',
    }),
  })) as any;

  MentorAvailability.findOneAndUpdate = (async (_q: any, update: any) => ({
    mentor: mentorId,
    ...update.$set,
  })) as any;

  try {
    const badTz = await invokeApp(
      app,
      'PUT',
      '/mentor/availability',
      { timezone: 'Invalid/Zone' },
      token
    );
    assert.equal(badTz.status, 400);

    const badSlot = await invokeApp(
      app,
      'PUT',
      '/mentor/availability',
      {
        timezone: 'America/New_York',
        slots: [{ dayOfWeek: 1, startTime: '15:00', endTime: '14:00' }],
      },
      token
    );
    assert.equal(badSlot.status, 400);

    const valid = await invokeApp(
      app,
      'PUT',
      '/mentor/availability',
      {
        timezone: 'America/New_York',
        sessionDurationMinutes: 45,
        bufferMinutes: 15,
        slots: [{ dayOfWeek: 1, startTime: '09:00', endTime: '12:00', recurring: true }],
        unavailableDates: ['2026-12-25'],
      },
      token
    );
    assert.equal(valid.status, 200);
    assert.equal(valid.data.availability.timezone, 'America/New_York');
    assert.equal(valid.data.availability.slots.length, 1);
    assert.deepEqual(valid.data.availability.unavailableDates, ['2026-12-25']);
  } finally {
    User.findById = origFindById;
    MentorAvailability.findOneAndUpdate = origFindOneAndUpdate;
  }
});

test('GET /api/mentor/:mentorId/availability returns availability and booked slots for students', async () => {
  const app = createApp();
  const learnerId = new mongoose.Types.ObjectId().toString();
  const mentorId = new mongoose.Types.ObjectId().toString();

  const origFindById = User.findById;
  const origAvailFindOne = MentorAvailability.findOne;
  const origSessionFind = Session.find;

  User.findById = (() => ({
    select: async () => ({
      _id: learnerId,
      name: 'Learner',
      email: 'learner@test.com',
      role: 'learner',
      status: 'active',
    }),
  })) as any;

  MentorAvailability.findOne = (() => ({
    lean: async () => ({
      mentor: mentorId,
      timezone: 'UTC',
      sessionDurationMinutes: 60,
      bufferMinutes: 10,
      slots: [{ dayOfWeek: 2, startTime: '10:00', endTime: '12:00', recurring: true }],
      unavailableDates: [],
    }),
  })) as any;

  Session.find = (() => ({
    select: () => ({
      lean: async () => [{ date: '2026-12-15', time: '10:00', durationMinutes: 60, status: 'upcoming' }],
    }),
  })) as any;

  try {
    const res = await invokeApp(
      app,
      'GET',
      `/mentor/${mentorId}/availability`,
      undefined,
      makeToken(learnerId, 'learner')
    );
    assert.equal(res.status, 200);
    assert.equal(res.data.availability.slots.length, 1);
    assert.equal(res.data.bookedSlots.length, 1);
  } finally {
    User.findById = origFindById;
    MentorAvailability.findOne = origAvailFindOne;
    Session.find = origSessionFind;
  }
});

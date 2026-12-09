import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { config } from '../config/env';
import { StudentProgress } from '../models/StudentProgress';
import { User } from '../models/User';
import { computeOverallProgress } from '../services/studentProgressService';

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

test('computeOverallProgress calculates percentage accurately including empty state', () => {
  assert.equal(computeOverallProgress(0, 0, 0, 0), 0);
  assert.equal(computeOverallProgress(1, 2, 1, 2), 50);
  assert.equal(computeOverallProgress(3, 3, 2, 2), 100);
});

test('mentor student progress endpoints enforce authentication and mentor role authorization', async () => {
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
    const unauth = await invokeApp(app, 'GET', '/mentor/students/progress');
    assert.equal(unauth.status, 401);

    const forbidden = await invokeApp(
      app,
      'GET',
      '/mentor/students/progress',
      undefined,
      makeToken(learnerId, 'learner')
    );
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.data.code, 'FORBIDDEN_ROLE');
  } finally {
    User.findById = origFindById;
  }
});

test('mentor endpoints validate studentId, milestone title, and note content', async () => {
  const app = createApp();
  const mentorId = new mongoose.Types.ObjectId().toString();
  const studentId = new mongoose.Types.ObjectId().toString();
  const token = makeToken(mentorId, 'mentor');

  const origFindById = User.findById;
  const origFindOneAndUpdate = StudentProgress.findOneAndUpdate;

  User.findById = (() => ({
    select: async () => ({
      _id: mentorId,
      name: 'Mentor',
      email: 'mentor@test.com',
      role: 'mentor',
      status: 'active',
    }),
  })) as any;

  StudentProgress.findOneAndUpdate = (async (_q: any, update: any) => ({
    mentor: mentorId,
    student: studentId,
    milestones: update?.$push?.milestones ? [update.$push.milestones] : [],
    notes: update?.$push?.notes ? [update.$push.notes] : [],
  })) as any;

  try {
    const invalidId = await invokeApp(
      app,
      'GET',
      '/mentor/students/not-a-valid-id/progress',
      undefined,
      token
    );
    assert.equal(invalidId.status, 400);

    const shortMilestone = await invokeApp(
      app,
      'POST',
      `/mentor/students/${studentId}/milestones`,
      { title: 'a' },
      token
    );
    assert.equal(shortMilestone.status, 400);

    const validMilestone = await invokeApp(
      app,
      'POST',
      `/mentor/students/${studentId}/milestones`,
      { title: 'Complete TypeScript Generics', skill: 'TypeScript' },
      token
    );
    assert.equal(validMilestone.status, 201);
    assert.equal(validMilestone.data.milestones.length, 1);

    const validNote = await invokeApp(
      app,
      'POST',
      `/mentor/students/${studentId}/notes`,
      { content: 'Strong grasp of async/await patterns.' },
      token
    );
    assert.equal(validNote.status, 201);
    assert.equal(validNote.data.notes.length, 1);
  } finally {
    User.findById = origFindById;
    StudentProgress.findOneAndUpdate = origFindOneAndUpdate;
  }
});

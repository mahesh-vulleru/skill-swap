import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { config } from '../config/env';
import { Review } from '../models/Review';
import { User } from '../models/User';
import { Skill } from '../models/Skill';

const invoke = (
  app: ReturnType<typeof createApp>,
  method: 'GET' | 'PATCH',
  path: string,
  body?: unknown,
  token?: string
) =>
  new Promise<{ status: number; data: any }>((resolve, reject) => {
    const socket = new PassThrough() as any;
    socket.remoteAddress = '127.0.0.1';
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = path;
    const rawBody = body === undefined ? '' : JSON.stringify(body);
    req.headers = {
      host: '127.0.0.1',
      ...(rawBody
        ? {
            'content-type': 'application/json',
            'content-length': String(Buffer.byteLength(rawBody)),
          }
        : {}),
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
    if (rawBody) req.push(rawBody);
    req.push(null);
  });

const makeToken = (id: mongoose.Types.ObjectId, role: string) =>
  jwt.sign({ id: id.toString(), role }, config.jwtSecret, { expiresIn: '1h' });

test('admin review insights calculate live quality metrics', async () => {
  const app = createApp();
  const adminId = new mongoose.Types.ObjectId();
  const token = makeToken(adminId, 'admin');
  const originalFindById = User.findById;
  const originalReviewFind = Review.find;
  const originalSkillFind = Skill.find;
  const reviewDate = new Date('2026-12-10T12:00:00.000Z');
  const records = [
    {
      _id: new mongoose.Types.ObjectId(),
      reviewer: { _id: new mongoose.Types.ObjectId(), name: 'Learner', role: 'learner' },
      reviewee: {
        _id: new mongoose.Types.ObjectId(),
        name: 'Mentor',
        role: 'mentor',
        badges: ['Verified Mentor'],
      },
      sessionId: {
        _id: new mongoose.Types.ObjectId(),
        skill: 'TypeScript',
        topic: 'TypeScript patterns',
        durationMinutes: 60,
        updatedAt: reviewDate,
      },
      rating: 5,
      feedback: 'Excellent session',
      skillSwapped: 'TypeScript',
      status: 'Published',
      createdAt: reviewDate,
    },
    {
      _id: new mongoose.Types.ObjectId(),
      reviewer: { _id: new mongoose.Types.ObjectId(), name: 'Learner 2', role: 'learner' },
      reviewee: {
        _id: new mongoose.Types.ObjectId(),
        name: 'Mentor 2',
        role: 'mentor',
        badges: [],
      },
      sessionId: {
        _id: new mongoose.Types.ObjectId(),
        skill: 'Python',
        topic: 'Python basics',
        durationMinutes: 45,
        updatedAt: reviewDate,
      },
      rating: 3,
      feedback: 'Useful but rushed',
      skillSwapped: 'Python',
      status: 'Flagged',
      createdAt: reviewDate,
    },
  ];

  (User as any).findById = () => ({
    select: async () => ({
      _id: adminId,
      name: 'Admin',
      email: 'admin@test.com',
      role: 'admin',
      status: 'active',
    }),
  });
  (Review as any).find = () => {
    const query: any = {
      populate: () => query,
      sort: () => query,
      lean: async () => records,
    };
    return query;
  };
  (Skill as any).find = () => ({
    select: () => ({
      lean: async () => [
        { title: 'TypeScript', category: 'Technology' },
        { title: 'Python', category: 'Technology' },
      ],
    }),
  });

  try {
    const response = await invoke(app, 'GET', '/api/reviews/admin', undefined, token);
    assert.equal(response.status, 200);
    assert.deepEqual(response.data.metrics, {
      averageRating: 4,
      totalReviews: 2,
      fiveStarRate: 50,
      flaggedReviews: 1,
    });
    assert.equal(response.data.reviews.length, 2);
  } finally {
    User.findById = originalFindById;
    Review.find = originalReviewFind;
    Skill.find = originalSkillFind;
  }
});

test('admin review routes reject non-admin users', async () => {
  const app = createApp();
  const learnerId = new mongoose.Types.ObjectId();
  const token = makeToken(learnerId, 'learner');
  const originalFindById = User.findById;
  (User as any).findById = () => ({
    select: async () => ({
      _id: learnerId,
      name: 'Learner',
      email: 'learner@test.com',
      role: 'learner',
      status: 'active',
    }),
  });

  try {
    const response = await invoke(app, 'GET', '/api/reviews/admin', undefined, token);
    assert.equal(response.status, 403);
    assert.equal(response.data.code, 'FORBIDDEN_ROLE');
  } finally {
    User.findById = originalFindById;
  }
});

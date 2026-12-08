import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { config } from '../config/env';
import {
  buildMonthlyActivityBuckets,
  computeCategoryDistribution,
  fetchPlatformAnalytics,
  getMonthlyWindowBounds,
  PlatformAnalyticsStore,
} from '../services/analyticsService';
import { getPlatformAnalytics } from '../controllers/analyticsController';
import { User } from '../models/User';
import { ExchangeRequest } from '../models/ExchangeRequest';
import { Session } from '../models/Session';
import { Skill } from '../models/Skill';
import { SkillCategory } from '../models/SkillCategory';
import { Review } from '../models/Review';

test('empty DB returns 6 zero-filled monthly buckets, zero stats, and no NaN values', async () => {
  const emptyStore: PlatformAnalyticsStore = {
    getSummaryCounts: async () => ({
      totalUsers: 0,
      totalLearners: 0,
      totalMentors: 0,
      activeUsers: 0,
      totalExchanges: 0,
      completedExchanges: 0,
      totalSessions: 0,
      activeSessions: 0,
      completedSessions: 0,
      totalSkills: 0,
      avgRating: 0,
    }),
    getDailyGrowthAggregations: async () => ({
      userBuckets: [],
      exchangeBuckets: [],
      sessionBuckets: [],
    }),
    getMonthlyAggregations: async () => ({
      exchangeBuckets: [],
      sessionBuckets: [],
      userBuckets: [],
    }),
    getCategoryData: async () => ({
      categories: [],
      skillCounts: new Map(),
      userCounts: new Map(),
      sessionCounts: new Map(),
    }),
    getTopSkills: async () => [],
  };

  const refDate = new Date('2026-12-07T12:00:00.000Z');
  const result = await fetchPlatformAnalytics(refDate, emptyStore);

  assert.equal(result.monthlyActivity.length, 6);
  assert.deepEqual(
    result.monthlyActivity.map((m) => m.month),
    ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  );
  for (const point of result.monthlyActivity) {
    assert.equal(point.exchanges, 0);
    assert.equal(point.sessions, 0);
    assert.equal(point.newUsers, 0);
  }
  assert.equal(result.stats.avgRating, 0);
  assert.equal(Number.isNaN(result.stats.avgRating), false);
  assert.deepEqual(result.categoryDistribution, []);
  assert.deepEqual(result.topSkills, []);

  // Empty categories (categories exist in catalog but 0 skills) -> 0% shares, no NaN
  const zeroActivityCategories = computeCategoryDistribution({
    categories: [{ name: 'Programming' }, { name: 'Design' }],
    skillCounts: new Map(),
    userCounts: new Map(),
    sessionCounts: new Map(),
  });
  assert.deepEqual(zeroActivityCategories, [
    { name: 'Programming', skills: 0, share: 0 },
    { name: 'Design', skills: 0, share: 0 },
  ]);
  for (const item of zeroActivityCategories) {
    assert.equal(Number.isNaN(item.share), false);
  }
});

test('6-month bucket filling spans year boundaries and fills missing months with 0', () => {
  const refDate = new Date('2026-02-15T00:00:00.000Z');
  const { windowStart, windowEnd, months } = getMonthlyWindowBounds(refDate);

  assert.equal(windowStart.toISOString(), '2025-09-01T00:00:00.000Z');
  assert.equal(windowEnd.toISOString(), '2026-03-01T00:00:00.000Z');
  assert.deepEqual(
    months.map((m) => m.label),
    ['Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb']
  );

  const buckets = buildMonthlyActivityBuckets(refDate, {
    exchangeBuckets: [
      { _id: { year: 2025, month: 8 }, count: 99 }, // Out of window -> ignored
      { _id: { year: 2025, month: 10 }, count: 4 },
      { _id: { year: 2026, month: 2 }, count: 7 },
    ],
    sessionBuckets: [
      { _id: { year: 2025, month: 12 }, count: 3 },
      { _id: { year: 2026, month: 2 }, count: 5 },
    ],
    userBuckets: [
      { _id: { year: 2025, month: 9 }, count: 2 },
      { _id: { year: 2026, month: 1 }, count: 6 },
    ],
  });

  assert.deepEqual(buckets, [
    { month: 'Sep', exchanges: 0, sessions: 0, newUsers: 2 },
    { month: 'Oct', exchanges: 4, sessions: 0, newUsers: 0 },
    { month: 'Nov', exchanges: 0, sessions: 0, newUsers: 0 },
    { month: 'Dec', exchanges: 0, sessions: 3, newUsers: 0 },
    { month: 'Jan', exchanges: 0, sessions: 0, newUsers: 6 },
    { month: 'Feb', exchanges: 7, sessions: 5, newUsers: 0 },
  ]);
});

test('category distribution handles single category with and without skills', () => {
  const singleActive = computeCategoryDistribution({
    categories: [{ name: 'Programming' }],
    skillCounts: new Map([['Programming', 5]]),
    userCounts: new Map(),
    sessionCounts: new Map(),
  });
  assert.deepEqual(singleActive, [{ name: 'Programming', skills: 5, share: 100 }]);

  const singleZero = computeCategoryDistribution({
    categories: [{ name: 'Programming' }],
    skillCounts: new Map(),
    userCounts: new Map(),
    sessionCounts: new Map(),
  });
  assert.deepEqual(singleZero, [{ name: 'Programming', skills: 0, share: 0 }]);
  assert.equal(Number.isNaN(singleZero[0].share), false);
});

test('category distribution computes deterministic integer percentage shares from skill counts', () => {
  // Equal skill counts across 3 categories -> deterministic 34 + 33 + 33 = 100
  const equal = computeCategoryDistribution({
    categories: [{ name: 'Design' }, { name: 'Business' }, { name: 'Programming' }],
    skillCounts: new Map([
      ['Design', 1],
      ['Business', 1],
      ['Programming', 1],
    ]),
    userCounts: new Map(),
    sessionCounts: new Map(),
  });

  assert.equal(
    equal.reduce((sum, item) => sum + item.share, 0),
    100
  );
  // Alphabetical tie-breaker gives the remainder point to Business
  assert.deepEqual(equal, [
    { name: 'Design', skills: 1, share: 33 },
    { name: 'Business', skills: 1, share: 34 },
    { name: 'Programming', skills: 1, share: 33 },
  ]);

  // Normal uneven distribution from Skill counts per category
  const mixedInput = {
    categories: [
      { name: 'Programming' },
      { name: 'Design' },
      { name: 'Data Science' },
      { name: 'Language' },
    ],
    skillCounts: new Map([
      ['Programming', 3],
      ['Design', 2],
      ['Data Science', 1],
    ]),
    userCounts: new Map(),
    sessionCounts: new Map(),
  };

  // Skill counts: Programming = 3, Design = 2, Data Science = 1, Language = 0 (total = 6 -> 50, 33, 17, 0)
  const run1 = computeCategoryDistribution(mixedInput);
  const run2 = computeCategoryDistribution(mixedInput);

  assert.deepEqual(run1, run2);
  assert.deepEqual(run1, [
    { name: 'Programming', skills: 3, share: 50 },
    { name: 'Design', skills: 2, share: 33 },
    { name: 'Data Science', skills: 1, share: 17 },
    { name: 'Language', skills: 0, share: 0 },
  ]);
  assert.equal(
    run1.reduce((sum, item) => sum + item.share, 0),
    100
  );
});

test('getPlatformAnalytics controller preserves response shape with live aggregated data', async () => {
  const origUserCount = User.countDocuments;
  const origExchangeCount = ExchangeRequest.countDocuments;
  const origSessionCount = Session.countDocuments;
  const origSkillCount = Skill.countDocuments;
  const origReviewAggregate = Review.aggregate;
  const origExchangeAggregate = ExchangeRequest.aggregate;
  const origSessionAggregate = Session.aggregate;
  const origUserAggregate = User.aggregate;
  const origSkillCategoryFind = SkillCategory.find;
  const origSkillFind = Skill.find;
  const origSkillAggregate = Skill.aggregate;

  (User as any).countDocuments = async (filter?: any) => {
    if (filter?.status === 'active') return 3;
    if (Array.isArray(filter?.role?.$in) && filter.role.$in.includes('learner')) return 2;
    if (Array.isArray(filter?.role?.$in) && filter.role.$in.includes('mentor')) return 2;
    return 4;
  };
  (ExchangeRequest as any).countDocuments = async (filter?: any) =>
    filter?.status === 'completed' ? 1 : 2;
  (Session as any).countDocuments = async (filter?: any) => (filter?.status === 'completed' ? 1 : 3);
  (Skill as any).countDocuments = async () => 2;
  (Review as any).aggregate = async () => [{ _id: null, avg: 4.75 }];

  const now = new Date();
  const curBucket = { _id: { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 }, count: 2 };
  const capturedPipelines: {
    exchange: any[] | null;
    session: any[] | null;
    user: any[] | null;
  } = {
    exchange: null,
    session: null,
    user: null,
  };

  (ExchangeRequest as any).aggregate = async (pipeline: any[]) => {
    capturedPipelines.exchange = pipeline;
    return [curBucket];
  };
  (Session as any).aggregate = async (pipeline: any[]) => {
    // Distinguish monthly aggregation vs category skill grouping
    const hasMatch = pipeline.some((stage) => stage.$match);
    if (hasMatch) capturedPipelines.session = pipeline;
    return hasMatch ? [curBucket] : [{ _id: 'React & TypeScript', count: 2 }];
  };
  (User as any).aggregate = async (pipeline: any[]) => {
    const hasMatch = pipeline.some((stage) => stage.$match);
    if (hasMatch) capturedPipelines.user = pipeline;
    return hasMatch ? [curBucket] : [{ _id: 'Programming', count: 2 }];
  };
  (SkillCategory as any).find = () => ({
    select: () => ({
      lean: async () => [{ name: 'Programming' }, { name: 'Design' }],
    }),
  });
  (Skill as any).find = () => ({
    select: () => ({
      lean: async () => [
        { title: 'React & TypeScript', category: 'Programming' },
        { title: 'Figma UI/UX', category: 'Design' },
      ],
    }),
    sort: () => ({
      limit: () => ({
        lean: async () => [
          { _id: 's1', title: 'React & TypeScript', category: 'Programming', learnerCount: 100, mentorCount: 10, rating: 4.9 },
        ],
      }),
    }),
  });
  (Skill as any).aggregate = async () => [
    { _id: 'Programming', count: 3 },
    { _id: 'Design', count: 1 },
  ];

  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
  };

  try {
    await getPlatformAnalytics({ query: {} } as any, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.deepEqual(res.body.stats, {
      totalUsers: 4,
      totalLearners: 2,
      totalMentors: 2,
      activeUsers: 3,
      totalExchanges: 2,
      completedExchanges: 1,
      totalSessions: 3,
      activeSessions: 3,
      completedSessions: 1,
      totalSkills: 2,
      avgRating: 4.75,
    });
    assert.equal(res.body.monthlyActivity.length, 6);
    assert.equal(res.body.monthlyActivity[5].exchanges, 2);
    assert.equal(res.body.monthlyActivity[5].sessions, 2);
    assert.equal(res.body.monthlyActivity[5].newUsers, 2);
    assert.ok(capturedPipelines.session);
    assert.equal(capturedPipelines.session[0].$match.status, 'completed');
    assert.ok(capturedPipelines.session[0].$match.createdAt.$gte instanceof Date);
    assert.ok(capturedPipelines.session[0].$match.createdAt.$lt instanceof Date);
    assert.ok(capturedPipelines.exchange);
    assert.equal(capturedPipelines.exchange[0].$match.status, undefined);
    assert.ok(capturedPipelines.user);
    assert.equal(capturedPipelines.user[0].$match.status, undefined);
    assert.deepEqual(res.body.categoryDistribution, [
      { name: 'Programming', skills: 3, share: 87 },
      { name: 'Design', skills: 1, share: 13 },
    ]);
    assert.equal(
      res.body.categoryDistribution.reduce((sum: number, item: any) => sum + item.share, 0),
      100
    );
    assert.equal(res.body.topSkills.length, 1);
  } finally {
    User.countDocuments = origUserCount;
    ExchangeRequest.countDocuments = origExchangeCount;
    Session.countDocuments = origSessionCount;
    Skill.countDocuments = origSkillCount;
    Review.aggregate = origReviewAggregate;
    ExchangeRequest.aggregate = origExchangeAggregate;
    Session.aggregate = origSessionAggregate;
    User.aggregate = origUserAggregate;
    SkillCategory.find = origSkillCategoryFind;
    Skill.find = origSkillFind;
    Skill.aggregate = origSkillAggregate;
  }
});

test('GET /api/analytics/platform rejects unauthenticated and non-admin requests', async () => {
  const app = createApp();
  const learnerId = new mongoose.Types.ObjectId();
  const learnerToken = jwt.sign({ id: learnerId.toString(), role: 'learner' }, config.jwtSecret, {
    expiresIn: '1h',
  });

  const origUserFindById = User.findById;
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
      const sock = new PassThrough() as any;
      sock.remoteAddress = '127.0.0.1';
      const req = new http.IncomingMessage(sock);
      req.method = 'GET';
      req.url = '/api/analytics/platform';
      req.headers = { host: '127.0.0.1', ...(token ? { authorization: `Bearer ${token}` } : {}) };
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
      req.push(null);
    });

  try {
    const unauth = await invoke();
    assert.equal(unauth.status, 401);

    const forbidden = await invoke(learnerToken);
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.data.code, 'FORBIDDEN_ROLE');
  } finally {
    User.findById = origUserFindById;
  }
});

test('getPlatformAnalytics returns HTTP 500 when database aggregation fails', async () => {
  const origUserCount = User.countDocuments;
  (User as any).countDocuments = async () => {
    throw new Error('DB connection failure');
  };

  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
  };

  try {
    await getPlatformAnalytics({ query: {} } as any, res);
    assert.equal(res.statusCode, 500);
    assert.equal(res.body.success, false);
  } finally {
    User.countDocuments = origUserCount;
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { config } from '../config/env';
import {
  buildDailyGrowthBuckets,
  buildMonthlyActivityBuckets,
  computeCategoryDistribution,
  fetchPlatformAnalytics,
  getMonthlyWindowBounds,
  parseGrowthRange,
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

  // Empty categories (categories exist in catalog but 0 skills/users/sessions) -> 0% shares, no NaN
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

test('category distribution computes deterministic integer percentage shares summing cleanly to 100', () => {
  // Equal weights across 3 categories -> deterministic 34 + 33 + 33 = 100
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

  // Mixed real counts across Skill, User, and Session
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
    userCounts: new Map([
      ['Programming', 4],
      ['Design', 2],
      ['Data Science', 1],
    ]),
    sessionCounts: new Map([
      ['Programming', 3],
      ['Design', 1],
    ]),
  };

  // Weights: Programming = 10, Design = 5, Data Science = 2, Language = 0 (total = 17)
  const run1 = computeCategoryDistribution(mixedInput);
  const run2 = computeCategoryDistribution(mixedInput);

  assert.deepEqual(run1, run2);
  assert.equal(
    run1.reduce((sum, item) => sum + item.share, 0),
    100
  );
  assert.equal(run1.find((c) => c.name === 'Programming')?.skills, 3);
  assert.equal(run1.find((c) => c.name === 'Language')?.share, 0);
  assert.ok(run1[0].share > run1[1].share && run1[1].share > run1[2].share);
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

  (User as any).countDocuments = async (filter?: any) => (filter?.status === 'active' ? 3 : 4);
  (ExchangeRequest as any).countDocuments = async (filter?: any) =>
    filter?.status === 'completed' ? 1 : 2;
  (Session as any).countDocuments = async (filter?: any) => (filter?.status === 'completed' ? 1 : 3);
  (Skill as any).countDocuments = async () => 2;
  (Review as any).aggregate = async () => [{ _id: null, avg: 4.75 }];

  const now = new Date();
  const curBucket = { _id: { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 }, count: 2 };

  (ExchangeRequest as any).aggregate = async () => [curBucket];
  (Session as any).aggregate = async (pipeline: any[]) => {
    // Distinguish monthly aggregation vs category skill grouping
    const hasMatch = pipeline.some((stage) => stage.$match);
    return hasMatch ? [curBucket] : [{ _id: 'React & TypeScript', count: 2 }];
  };
  (User as any).aggregate = async (pipeline: any[]) => {
    const hasMatch = pipeline.some((stage) => stage.$match);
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
    { _id: 'Programming', count: 1 },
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
    assert.equal(
      res.body.categoryDistribution.reduce((s: number, c: any) => s + c.share, 0),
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

test('buildDailyGrowthBuckets aggregates 7D, 30D, and 90D ranges across UTC date boundaries', () => {
  const refDate = new Date('2026-03-02T23:59:59.000Z');

  const res7 = buildDailyGrowthBuckets(7, refDate, {
    userBuckets: [
      { _id: '2026-02-24', count: 3 },
      { _id: '2026-03-02', count: 5 },
    ],
    exchangeBuckets: [{ _id: '2026-03-01', count: 4 }],
    sessionBuckets: [{ _id: '2026-03-02', count: 2 }],
  });

  assert.equal(res7.length, 7);
  assert.equal(res7[0].isoDate, '2026-02-24');
  assert.equal(res7[0].newUsers, 3);
  assert.equal(res7[5].isoDate, '2026-03-01');
  assert.equal(res7[5].exchanges, 4);
  assert.equal(res7[6].isoDate, '2026-03-02');
  assert.equal(res7[6].newUsers, 5);
  assert.equal(res7[6].completedSessions, 2);

  const res30 = buildDailyGrowthBuckets(30, refDate, {
    userBuckets: [],
    exchangeBuckets: [],
    sessionBuckets: [],
  });
  assert.equal(res30.length, 30);
  assert.equal(res30.every((p) => p.newUsers === 0 && p.exchanges === 0 && p.completedSessions === 0), true);

  const res90 = buildDailyGrowthBuckets(90, refDate, {
    userBuckets: [{ _id: '2025-12-03', count: 7 }],
    exchangeBuckets: [],
    sessionBuckets: [],
  });
  assert.equal(res90.length, 90);
  assert.equal(res90[0].isoDate, '2025-12-03');
  assert.equal(res90[0].newUsers, 7);
});

test('parseGrowthRange validates 7d/30d/90d and getPlatformAnalytics returns 400 on invalid range', async () => {
  assert.deepEqual(parseGrowthRange(undefined), { ok: true, range: '30D', days: 30 });
  assert.deepEqual(parseGrowthRange('7d'), { ok: true, range: '7D', days: 7 });
  assert.deepEqual(parseGrowthRange('90D'), { ok: true, range: '90D', days: 90 });
  assert.equal(parseGrowthRange('180d').ok, false);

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

  await getPlatformAnalytics({ query: { range: 'invalid' } } as any, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});

test('GET /api/analytics/platform rejects unauthorized requests', async () => {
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
      req.url = '/api/analytics/platform?range=7d';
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

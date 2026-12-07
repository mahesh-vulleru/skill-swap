import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { config } from '../config/env';
import { Report, IReport } from '../models/Report';
import { User } from '../models/User';
import { Session } from '../models/Session';
import { Message } from '../models/Message';

interface TestUserRecord {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  avatar: string;
  role: 'learner' | 'mentor' | 'learner_mentor' | 'admin';
  status: 'active' | 'inactive';
}

interface TestSessionRecord {
  _id: mongoose.Types.ObjectId;
  mentor: mongoose.Types.ObjectId;
  learner: mongoose.Types.ObjectId;
}

interface TestMessageRecord {
  _id: mongoose.Types.ObjectId;
  sender: mongoose.Types.ObjectId;
  receiver: mongoose.Types.ObjectId;
  content: string;
  attachmentUrl: string;
}

const makeToken = (user: TestUserRecord): string =>
  jwt.sign({ id: user._id.toString(), role: user.role }, config.jwtSecret, { expiresIn: '1h' });

const invokeApp = (
  app: ReturnType<typeof createApp>,
  method: string,
  path: string,
  body?: unknown,
  token?: string
): Promise<{ status: number; data: any }> => {
  return new Promise((resolve, reject) => {
    const reqSocket = new PassThrough() as any;
    reqSocket.remoteAddress = '127.0.0.1';

    const req = new http.IncomingMessage(reqSocket);
    req.method = method;
    req.url = `/api${path}`;
    const payload = body !== undefined ? Buffer.from(JSON.stringify(body), 'utf8') : null;
    req.headers = {
      host: '127.0.0.1',
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(payload ? { 'content-length': String(payload.length) } : {}),
    };

    if (payload) {
      req.push(payload);
    }
    req.push(null);

    const res = new http.ServerResponse(req);
    const chunks: Buffer[] = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    const toBuffer = (chunk: any, encoding?: unknown): Buffer =>
      Buffer.isBuffer(chunk)
        ? chunk
        : Buffer.from(String(chunk), (typeof encoding === 'string' ? encoding : 'utf8') as BufferEncoding);

    (res as any).write = (chunk: any, encoding?: any, cb?: any) => {
      if (chunk) {
        chunks.push(toBuffer(chunk, encoding));
      }
      return origWrite(chunk, encoding, cb);
    };

    (res as any).end = (chunk?: any, encoding?: any, cb?: any) => {
      if (chunk && typeof chunk !== 'function') {
        chunks.push(toBuffer(chunk, encoding));
      }
      const raw = Buffer.concat(chunks).toString('utf8');
      let parsed: any = {};
      if (raw) {
        try {
          parsed = JSON.parse(raw);
        } catch {
          parsed = raw;
        }
      }
      resolve({ status: res.statusCode, data: parsed });
      return origEnd(chunk, encoding, cb);
    };

    app(req as any, res as any, (err: any) => {
      if (err) reject(err);
    });
  });
};

const setupInMemoryPersistence = () => {
  const adminUser: TestUserRecord = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Admin User',
    email: 'admin@skillswap.com',
    avatar: 'https://example.com/admin.png',
    role: 'admin',
    status: 'active',
  };

  const mentorUser: TestUserRecord = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Elena Mentor',
    email: 'elena@skillswap.com',
    avatar: 'https://example.com/elena.png',
    role: 'mentor',
    status: 'active',
  };

  const learnerUser: TestUserRecord = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Marcus Learner',
    email: 'marcus@skillswap.com',
    avatar: 'https://example.com/marcus.png',
    role: 'learner',
    status: 'active',
  };

  const outsiderUser: TestUserRecord = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Outsider User',
    email: 'outsider@skillswap.com',
    avatar: 'https://example.com/outsider.png',
    role: 'learner_mentor',
    status: 'active',
  };

  const inactiveUser: TestUserRecord = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Suspended User',
    email: 'suspended@skillswap.com',
    avatar: 'https://example.com/suspended.png',
    role: 'learner',
    status: 'inactive',
  };

  const users = [adminUser, mentorUser, learnerUser, outsiderUser, inactiveUser];

  const sessionRecord: TestSessionRecord = {
    _id: new mongoose.Types.ObjectId(),
    mentor: mentorUser._id,
    learner: learnerUser._id,
  };

  const sensitiveMessageContent = 'SECRET_PRIVATE_MESSAGE_CONTENT_DO_NOT_COPY';
  const sensitiveAttachmentUrl = 'https://private.example.com/secret-attachment.pdf';
  const messageRecord: TestMessageRecord = {
    _id: new mongoose.Types.ObjectId(),
    sender: mentorUser._id,
    receiver: learnerUser._id,
    content: sensitiveMessageContent,
    attachmentUrl: sensitiveAttachmentUrl,
  };

  const reportsStore: IReport[] = [];
  const messageSelectCalls: string[] = [];

  const originalUserFindById = User.findById;
  const originalUserFind = User.find;
  const originalSessionFindById = Session.findById;
  const originalMessageFindById = Message.findById;
  const originalReportCreate = Report.create;
  const originalReportFindOne = Report.findOne;
  const originalReportFindById = Report.findById;
  const originalReportFind = Report.find;
  const originalReportCountDocuments = Report.countDocuments;
  const originalReportAggregate = Report.aggregate;

  const findUserById = (id: unknown) =>
    users.find((u) => u._id.toString() === String(id)) || null;

  const projectUser = (u: TestUserRecord | null, selectExpr?: string) => {
    if (!u) return null;
    if (!selectExpr) return { ...u };
    const fields = selectExpr.split(/\s+/).filter(Boolean);
    const isExclusion = fields.every((f) => f.startsWith('-'));
    if (isExclusion) {
      const out: Record<string, any> = { ...u };
      for (const f of fields) {
        delete out[f.slice(1)];
      }
      return out;
    }
    const out: Record<string, any> = { _id: u._id };
    for (const f of fields) {
      if (f.startsWith('-')) continue;
      if (f in u) out[f] = (u as any)[f];
    }
    return out;
  };

  const matchesFilter = (doc: IReport, filter: Record<string, any>): boolean => {
    for (const [key, value] of Object.entries(filter)) {
      if (key === '$or' && Array.isArray(value)) {
        const anyMatch = value.some((clause) => matchesFilter(doc, clause));
        if (!anyMatch) return false;
        continue;
      }

      const docVal = (doc as any)[key];
      if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof RegExp) && !(value instanceof mongoose.Types.ObjectId)) {
        if ('$in' in value && Array.isArray(value.$in)) {
          const inList = value.$in.map((v: any) => String(v));
          if (!inList.includes(String(docVal))) return false;
          continue;
        }
      }

      if (value instanceof RegExp) {
        if (!value.test(String(docVal ?? ''))) return false;
        continue;
      }

      if (String(docVal) !== String(value)) return false;
    }
    return true;
  };

  const populateReportDoc = (doc: IReport, fields: Array<{ path: string; select?: string }>) => {
    const obj = doc.toObject() as any;
    for (const { path, select } of fields) {
      if (path === 'reporter' && obj.reporter) {
        obj.reporter = projectUser(findUserById(obj.reporter), select);
      } else if (path === 'reportedUser' && obj.reportedUser) {
        obj.reportedUser = projectUser(findUserById(obj.reportedUser), select);
      } else if (path === 'reviewedBy' && obj.reviewedBy) {
        obj.reviewedBy = projectUser(findUserById(obj.reviewedBy), select);
      }
    }
    return obj;
  };

  (User as any).findById = (id: unknown) => ({
    select: async (selectExpr?: string) => projectUser(findUserById(id), selectExpr),
  });

  (User as any).find = (query: Record<string, any> = {}) => ({
    select: async (selectExpr?: string) => {
      const matched = users.filter((u) => {
        if (query.$or && Array.isArray(query.$or)) {
          return query.$or.some((clause: Record<string, any>) =>
            Object.entries(clause).some(([k, v]) =>
              v instanceof RegExp ? v.test(String((u as any)[k] ?? '')) : String((u as any)[k]) === String(v)
            )
          );
        }
        return true;
      });
      return matched.map((u) => projectUser(u, selectExpr));
    },
  });

  (Session as any).findById = (id: unknown) => ({
    select: async (_selectExpr?: string) =>
      sessionRecord._id.toString() === String(id) ? { ...sessionRecord } : null,
  });

  (Message as any).findById = (id: unknown) => ({
    select: async (selectExpr?: string) => {
      messageSelectCalls.push(selectExpr || '');
      if (messageRecord._id.toString() !== String(id)) return null;
      if (selectExpr) {
        const fields = selectExpr.split(/\s+/).filter(Boolean);
        const projected: Record<string, any> = { _id: messageRecord._id };
        for (const f of fields) {
          if (f in messageRecord) projected[f] = (messageRecord as any)[f];
        }
        return projected;
      }
      return { ...messageRecord };
    },
  });

  const attachSave = (doc: IReport) => {
    (doc as any).save = async () => {
      const validationErr = doc.validateSync();
      if (validationErr) throw validationErr;
      doc.updatedAt = new Date();
      const idx = reportsStore.findIndex((r) => r._id.toString() === doc._id.toString());
      if (idx >= 0) {
        reportsStore[idx] = doc;
      } else {
        reportsStore.push(doc);
      }
      return doc;
    };
    return doc;
  };

  (Report as any).create = async (payload: Record<string, any>) => {
    const doc = new Report(payload);
    const now = new Date();
    doc.createdAt = now;
    doc.updatedAt = now;
    const validationErr = doc.validateSync();
    if (validationErr) throw validationErr;

    const duplicateOpen = reportsStore.find(
      (r) =>
        r.reporter.toString() === doc.reporter.toString() &&
        r.targetType === doc.targetType &&
        r.targetId.toString() === doc.targetId.toString() &&
        (r.status === 'pending' || r.status === 'under_review')
    );
    if (duplicateOpen) {
      const err: any = new Error('Duplicate active report');
      err.code = 11000;
      throw err;
    }

    attachSave(doc);
    reportsStore.push(doc);
    return doc;
  };

  (Report as any).findOne = async (filter: Record<string, any>) => {
    const found = reportsStore.find((r) => matchesFilter(r, filter));
    return found ? attachSave(found) : null;
  };

  (Report as any).findById = (id: unknown) => {
    const found = reportsStore.find((r) => r._id.toString() === String(id)) || null;
    const populateQueue: Array<{ path: string; select?: string }> = [];

    const queryObj: any = {
      populate(path: string, select?: string) {
        populateQueue.push({ path, select });
        return queryObj;
      },
      then(resolve: (val: any) => void, reject: (err: any) => void) {
        try {
          if (!found) return resolve(null);
          if (populateQueue.length > 0) {
            return resolve(populateReportDoc(found, populateQueue));
          }
          return resolve(attachSave(found));
        } catch (err) {
          return reject(err);
        }
      },
    };
    return queryObj;
  };

  (Report as any).find = (filter: Record<string, any> = {}) => {
    const populateQueue: Array<{ path: string; select?: string }> = [];
    let skipCount = 0;
    let limitCount = reportsStore.length || 20;

    const queryObj: any = {
      populate(path: string, select?: string) {
        populateQueue.push({ path, select });
        return queryObj;
      },
      sort() {
        return queryObj;
      },
      skip(n: number) {
        skipCount = n;
        return queryObj;
      },
      limit(n: number) {
        limitCount = n;
        return queryObj;
      },
      then(resolve: (val: any) => void, reject: (err: any) => void) {
        try {
          const matched = reportsStore
            .filter((r) => matchesFilter(r, filter))
            .slice()
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
            .slice(skipCount, skipCount + limitCount);
          const result =
            populateQueue.length > 0
              ? matched.map((r) => populateReportDoc(r, populateQueue))
              : matched;
          resolve(result);
        } catch (err) {
          reject(err);
        }
      },
    };
    return queryObj;
  };

  (Report as any).countDocuments = async (filter: Record<string, any> = {}) =>
    reportsStore.filter((r) => matchesFilter(r, filter)).length;

  (Report as any).aggregate = async () => {
    const counts = new Map<string, number>();
    for (const r of reportsStore) {
      counts.set(r.status, (counts.get(r.status) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([_id, count]) => ({ _id, count }));
  };

  const restore = () => {
    User.findById = originalUserFindById;
    User.find = originalUserFind;
    Session.findById = originalSessionFindById;
    Message.findById = originalMessageFindById;
    Report.create = originalReportCreate;
    Report.findOne = originalReportFindOne;
    Report.findById = originalReportFindById;
    Report.find = originalReportFind;
    Report.countDocuments = originalReportCountDocuments;
    Report.aggregate = originalReportAggregate;
  };

  return {
    adminUser,
    mentorUser,
    learnerUser,
    outsiderUser,
    inactiveUser,
    sessionRecord,
    messageRecord,
    sensitiveMessageContent,
    sensitiveAttachmentUrl,
    reportsStore,
    messageSelectCalls,
    restore,
  };
};

test('Report Mongoose schema validates fields and excludes message content fields', () => {
  const invalidDoc = new Report({
    reporter: new mongoose.Types.ObjectId(),
    targetType: 'invalid_entity' as any,
    targetId: new mongoose.Types.ObjectId(),
    reason: 'invalid_reason' as any,
    status: 'invalid_status' as any,
  });

  const validationError = invalidDoc.validateSync();
  assert.ok(validationError);
  assert.ok(validationError.errors.targetType);
  assert.ok(validationError.errors.reason);
  assert.ok(validationError.errors.status);

  assert.equal(Report.schema.path('content'), undefined);
  assert.equal(Report.schema.path('messageContent'), undefined);
  assert.equal(Report.schema.path('attachmentUrl'), undefined);
});

test('Report API enforces server-side authentication and role authorization across all endpoints', async () => {
  const env = setupInMemoryPersistence();
  const app = createApp();
  const httpJson = (method: string, path: string, body?: unknown, token?: string) =>
    invokeApp(app, method, path, body, token);

  try {
    const adminToken = makeToken(env.adminUser);
    const mentorToken = makeToken(env.mentorUser);
    const learnerToken = makeToken(env.learnerUser);
    const outsiderToken = makeToken(env.outsiderUser);
    const inactiveToken = makeToken(env.inactiveUser);

    // 1. Unauthenticated access rejected (401)
    const unauthCreate = await httpJson('POST', '/reports', {
      targetType: 'user',
      targetId: env.mentorUser._id.toString(),
      reason: 'spam',
    });
    assert.equal(unauthCreate.status, 401);

    const unauthAdminList = await httpJson('GET', '/admin/reports');
    assert.equal(unauthAdminList.status, 401);

    const unauthReportsList = await httpJson('GET', '/reports');
    assert.equal(unauthReportsList.status, 401);

    const fakeReportId = new mongoose.Types.ObjectId().toString();
    const unauthUpdate = await httpJson('PUT', `/admin/reports/${fakeReportId}`, {
      status: 'under_review',
    });
    assert.equal(unauthUpdate.status, 401);

    // 2. Inactive user blocked (403)
    const inactiveCreate = await httpJson(
      'POST',
      '/reports',
      {
        targetType: 'user',
        targetId: env.mentorUser._id.toString(),
        reason: 'spam',
      },
      inactiveToken
    );
    assert.equal(inactiveCreate.status, 403);

    // 3. Non-admin roles blocked from admin list/update routes (403)
    for (const [roleLabel, token] of [
      ['mentor', mentorToken],
      ['learner', learnerToken],
      ['learner_mentor', outsiderToken],
    ] as const) {
      const listAdminRoute = await httpJson('GET', '/admin/reports', undefined, token);
      assert.equal(listAdminRoute.status, 403, `${roleLabel} must get 403 on GET /admin/reports`);

      const listReportsRoute = await httpJson('GET', '/reports', undefined, token);
      assert.equal(listReportsRoute.status, 403, `${roleLabel} must get 403 on GET /reports`);

      const putAdminRoute = await httpJson(
        'PUT',
        `/admin/reports/${fakeReportId}`,
        { status: 'under_review' },
        token
      );
      assert.equal(putAdminRoute.status, 403, `${roleLabel} must get 403 on PUT /admin/reports/:id`);

      const patchReportsRoute = await httpJson(
        'PATCH',
        `/reports/${fakeReportId}`,
        { status: 'under_review' },
        token
      );
      assert.equal(patchReportsRoute.status, 403, `${roleLabel} must get 403 on PATCH /reports/:id`);
    }

    // 4. Non-participants cannot report someone else's private session or message (403)
    const outsiderSessionReport = await httpJson(
      'POST',
      '/reports',
      {
        targetType: 'session',
        targetId: env.sessionRecord._id.toString(),
        reason: 'no_show',
      },
      outsiderToken
    );
    assert.equal(outsiderSessionReport.status, 403);

    const outsiderMessageReport = await httpJson(
      'POST',
      '/reports',
      {
        targetType: 'message',
        targetId: env.messageRecord._id.toString(),
        reason: 'harassment',
      },
      outsiderToken
    );
    assert.equal(outsiderMessageReport.status, 403);

    // 5. Admin can list reports (200)
    const adminList = await httpJson('GET', '/admin/reports', undefined, adminToken);
    assert.equal(adminList.status, 200);
    assert.equal(adminList.data.success, true);
  } finally {
    env.restore();
  }
});

test('Report API validates payloads, target existence, and self-reporting rules', async () => {
  const env = setupInMemoryPersistence();
  const app = createApp();
  const httpJson = (method: string, path: string, body?: unknown, token?: string) =>
    invokeApp(app, method, path, body, token);

  try {
    const adminToken = makeToken(env.adminUser);
    const mentorToken = makeToken(env.mentorUser);
    const learnerToken = makeToken(env.learnerUser);

    const badTargetType = await httpJson(
      'POST',
      '/reports',
      { targetType: 'skill', targetId: env.mentorUser._id.toString(), reason: 'spam' },
      learnerToken
    );
    assert.equal(badTargetType.status, 400);

    const badObjectId = await httpJson(
      'POST',
      '/reports',
      { targetType: 'user', targetId: 'not-an-object-id', reason: 'spam' },
      learnerToken
    );
    assert.equal(badObjectId.status, 400);

    const badReason = await httpJson(
      'POST',
      '/reports',
      { targetType: 'user', targetId: env.mentorUser._id.toString(), reason: 'rude' },
      learnerToken
    );
    assert.equal(badReason.status, 400);

    const otherWithoutDetails = await httpJson(
      'POST',
      '/reports',
      { targetType: 'user', targetId: env.mentorUser._id.toString(), reason: 'other', details: 'hi' },
      learnerToken
    );
    assert.equal(otherWithoutDetails.status, 400);

    const oversizedDetails = await httpJson(
      'POST',
      '/reports',
      {
        targetType: 'user',
        targetId: env.mentorUser._id.toString(),
        reason: 'spam',
        details: 'a'.repeat(1001),
      },
      learnerToken
    );
    assert.equal(oversizedDetails.status, 400);

    const selfUserReport = await httpJson(
      'POST',
      '/reports',
      { targetType: 'user', targetId: env.learnerUser._id.toString(), reason: 'spam' },
      learnerToken
    );
    assert.equal(selfUserReport.status, 400);

    const selfMessageReport = await httpJson(
      'POST',
      '/reports',
      { targetType: 'message', targetId: env.messageRecord._id.toString(), reason: 'spam' },
      mentorToken
    );
    assert.equal(selfMessageReport.status, 400);

    const missingTarget = await httpJson(
      'POST',
      '/reports',
      {
        targetType: 'user',
        targetId: new mongoose.Types.ObjectId().toString(),
        reason: 'spam',
      },
      learnerToken
    );
    assert.equal(missingTarget.status, 404);

    // Invalid filter values on admin list
    const badFilterStatus = await httpJson(
      'GET',
      '/admin/reports?status=bogus',
      undefined,
      adminToken
    );
    assert.equal(badFilterStatus.status, 400);

    const badFilterTarget = await httpJson(
      'GET',
      '/admin/reports?targetType=bogus',
      undefined,
      adminToken
    );
    assert.equal(badFilterTarget.status, 400);

    const badUpdateId = await httpJson(
      'PUT',
      '/admin/reports/not-valid-id',
      { status: 'under_review' },
      adminToken
    );
    assert.equal(badUpdateId.status, 400);
  } finally {
    env.restore();
  }
});

test('Report API persists reports without sensitive message content, supports filtering, and enforces status transitions', async () => {
  const env = setupInMemoryPersistence();
  const app = createApp();
  const httpJson = (method: string, path: string, body?: unknown, token?: string) =>
    invokeApp(app, method, path, body, token);

  try {
    const adminToken = makeToken(env.adminUser);
    const learnerToken = makeToken(env.learnerUser);
    const mentorToken = makeToken(env.mentorUser);

    // 1. Persist user report
    const createUserReport = await httpJson(
      'POST',
      '/reports',
      {
        targetType: 'user',
        targetId: env.mentorUser._id.toString(),
        reason: 'spam',
        details: 'Repeated unsolicited promotional links.',
      },
      learnerToken
    );
    assert.equal(createUserReport.status, 201);
    assert.equal(createUserReport.data.report.status, 'pending');
    assert.equal(
      String(createUserReport.data.report.reportedUser),
      env.mentorUser._id.toString()
    );

    // Duplicate open report blocked (409)
    const duplicateReport = await httpJson(
      'POST',
      '/reports',
      {
        targetType: 'user',
        targetId: env.mentorUser._id.toString(),
        reason: 'harassment',
      },
      learnerToken
    );
    assert.equal(duplicateReport.status, 409);

    // 2. Persist session report
    const createSessionReport = await httpJson(
      'POST',
      '/reports',
      {
        targetType: 'session',
        targetId: env.sessionRecord._id.toString(),
        reason: 'no_show',
        details: 'Partner did not join the scheduled video call.',
      },
      mentorToken
    );
    assert.equal(createSessionReport.status, 201);
    assert.equal(
      String(createSessionReport.data.report.reportedUser),
      env.learnerUser._id.toString()
    );

    // 3. Persist message report and verify NO sensitive message content is fetched or stored
    const createMessageReport = await httpJson(
      'POST',
      '/reports',
      {
        targetType: 'message',
        targetId: env.messageRecord._id.toString(),
        reason: 'harassment',
        details: 'Hostile language in direct message.',
      },
      learnerToken
    );
    assert.equal(createMessageReport.status, 201);
    assert.equal(env.reportsStore.length, 3);
    assert.deepEqual(env.messageSelectCalls, ['_id sender receiver']);

    const serializedStore = JSON.stringify(env.reportsStore.map((r) => r.toObject()));
    assert.equal(serializedStore.includes(env.sensitiveMessageContent), false);
    assert.equal(serializedStore.includes(env.sensitiveAttachmentUrl), false);

    // 4. Admin list & filter queries
    const allReports = await httpJson('GET', '/admin/reports', undefined, adminToken);
    assert.equal(allReports.status, 200);
    assert.equal(allReports.data.total, 3);
    assert.equal(allReports.data.countsByStatus.pending, 3);
    assert.equal(JSON.stringify(allReports.data).includes(env.sensitiveMessageContent), false);

    const messageOnly = await httpJson(
      'GET',
      '/admin/reports?targetType=message&reason=harassment',
      undefined,
      adminToken
    );
    assert.equal(messageOnly.status, 200);
    assert.equal(messageOnly.data.total, 1);
    assert.equal(messageOnly.data.reports[0].targetType, 'message');

    const searchByDetails = await httpJson(
      'GET',
      '/admin/reports?search=unsolicited',
      undefined,
      adminToken
    );
    assert.equal(searchByDetails.status, 200);
    assert.equal(searchByDetails.data.total, 1);
    assert.equal(searchByDetails.data.reports[0].targetType, 'user');

    // 5. Status transitions & resolution notes validation
    const reportId = createMessageReport.data.report._id;

    // Resolving without resolutionNotes fails (400)
    const resolveNoNotes = await httpJson(
      'PUT',
      `/admin/reports/${reportId}`,
      { status: 'resolved', resolutionNotes: '   ' },
      adminToken
    );
    assert.equal(resolveNoNotes.status, 400);

    // pending -> under_review succeeds
    const toUnderReview = await httpJson(
      'PUT',
      `/admin/reports/${reportId}`,
      { status: 'under_review', resolutionNotes: 'Reviewing conversation metadata.' },
      adminToken
    );
    assert.equal(toUnderReview.status, 200);
    assert.equal(toUnderReview.data.report.status, 'under_review');
    assert.equal(toUnderReview.data.report.reviewedBy._id.toString(), env.adminUser._id.toString());

    // under_review -> pending is invalid (400)
    const backwardTransition = await httpJson(
      'PUT',
      `/admin/reports/${reportId}`,
      { status: 'pending' },
      adminToken
    );
    assert.equal(backwardTransition.status, 400);

    // under_review -> resolved with resolutionNotes succeeds
    const toResolved = await httpJson(
      'PUT',
      `/admin/reports/${reportId}`,
      { status: 'resolved', resolutionNotes: 'Issued formal warning to sender.' },
      adminToken
    );
    assert.equal(toResolved.status, 200);
    assert.equal(toResolved.data.report.status, 'resolved');
    assert.equal(toResolved.data.report.resolutionNotes, 'Issued formal warning to sender.');
    assert.ok(toResolved.data.report.resolvedAt);

    // Terminal state 'resolved' cannot transition to 'dismissed' or 'pending' (400)
    const fromResolvedToDismissed = await httpJson(
      'PUT',
      `/admin/reports/${reportId}`,
      { status: 'dismissed', resolutionNotes: 'Trying to overwrite closed report.' },
      adminToken
    );
    assert.equal(fromResolvedToDismissed.status, 400);

    // pending -> dismissed with resolutionNotes succeeds on another report
    const userReportId = createUserReport.data.report._id;
    const toDismissed = await httpJson(
      'PATCH',
      `/reports/${userReportId}`,
      { status: 'dismissed', resolutionNotes: 'No policy violation observed.' },
      adminToken
    );
    assert.equal(toDismissed.status, 200);
    assert.equal(toDismissed.data.report.status, 'dismissed');

    // Terminal state 'dismissed' cannot transition to 'resolved' (400)
    const fromDismissedToResolved = await httpJson(
      'PUT',
      `/admin/reports/${userReportId}`,
      { status: 'resolved', resolutionNotes: 'Reopening dismissed report.' },
      adminToken
    );
    assert.equal(fromDismissedToResolved.status, 400);

    // Verify updated countsByStatus
    const finalList = await httpJson(
      'GET',
      '/admin/reports?status=resolved',
      undefined,
      adminToken
    );
    assert.equal(finalList.status, 200);
    assert.equal(finalList.data.total, 1);
    assert.deepEqual(finalList.data.countsByStatus, {
      pending: 1,
      under_review: 0,
      resolved: 1,
      dismissed: 1,
      total: 3,
    });
  } finally {
    env.restore();
  }
});

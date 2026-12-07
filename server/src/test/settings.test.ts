import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { config } from '../config/env';
import {
  DEFAULT_PLATFORM_SETTINGS,
  IPlatformSettings,
  PlatformSettings,
} from '../models/PlatformSettings';
import { User } from '../models/User';
import { createMaintenanceMiddleware } from '../middleware/maintenanceMiddleware';
import { validateSettingsUpdatePayload } from '../services/settingsService';

interface TestUserRecord {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  role: 'learner' | 'mentor' | 'learner_mentor' | 'admin';
  status: 'active' | 'inactive';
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

    if (payload) req.push(payload);
    req.push(null);

    const res = new http.ServerResponse(req);
    const chunks: Buffer[] = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    const toBuffer = (chunk: any, encoding?: unknown): Buffer =>
      Buffer.isBuffer(chunk)
        ? chunk
        : Buffer.from(
            String(chunk),
            (typeof encoding === 'string' ? encoding : 'utf8') as BufferEncoding
          );

    (res as any).write = (chunk: any, encoding?: any, cb?: any) => {
      if (chunk) chunks.push(toBuffer(chunk, encoding));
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

const setupInMemorySettingsEnv = () => {
  const adminUser: TestUserRecord = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Platform Admin',
    email: 'admin@skillswap.com',
    role: 'admin',
    status: 'active',
  };

  const mentorUser: TestUserRecord = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Elena Mentor',
    email: 'elena@skillswap.com',
    role: 'mentor',
    status: 'active',
  };

  const learnerUser: TestUserRecord = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Marcus Learner',
    email: 'marcus@skillswap.com',
    role: 'learner',
    status: 'active',
  };

  const dualUser: TestUserRecord = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Dual Role User',
    email: 'dual@skillswap.com',
    role: 'learner_mentor',
    status: 'active',
  };

  const inactiveAdmin: TestUserRecord = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Inactive Admin',
    email: 'inactive-admin@skillswap.com',
    role: 'admin',
    status: 'inactive',
  };

  const users = [adminUser, mentorUser, learnerUser, dualUser, inactiveAdmin];
  let storedDoc: IPlatformSettings | null = null;

  const originalUserFindById = User.findById;
  const originalSettingsFindOne = PlatformSettings.findOne;
  const originalSettingsFindById = PlatformSettings.findById;
  const originalSettingsCreate = PlatformSettings.create;

  const findUserById = (id: unknown) =>
    users.find((u) => u._id.toString() === String(id)) || null;

  const projectUser = (u: TestUserRecord | null, selectExpr?: string) => {
    if (!u) return null;
    if (!selectExpr) return { ...u };
    const fields = selectExpr.split(/\s+/).filter(Boolean);
    const isExclusion = fields.every((f) => f.startsWith('-'));
    if (isExclusion) {
      const out: Record<string, any> = { ...u };
      for (const f of fields) delete out[f.slice(1)];
      return out;
    }
    const out: Record<string, any> = { _id: u._id };
    for (const f of fields) {
      if (f in u) out[f] = (u as any)[f];
    }
    return out;
  };

  const attachSave = (doc: IPlatformSettings) => {
    (doc as any).save = async () => {
      const err = doc.validateSync();
      if (err) throw err;
      doc.updatedAt = new Date();
      storedDoc = doc;
      return doc;
    };
    return doc;
  };

  const populateDoc = (doc: IPlatformSettings, selectExpr?: string) => {
    const obj = doc.toObject() as any;
    if (obj.updatedBy) {
      obj.updatedBy = projectUser(findUserById(obj.updatedBy), selectExpr);
    }
    return obj;
  };

  (User as any).findById = (id: unknown) => ({
    select: async (selectExpr?: string) => projectUser(findUserById(id), selectExpr),
  });

  (PlatformSettings as any).findOne = (filter: Record<string, any> = {}) => {
    let populateSelect: string | undefined;
    let shouldPopulate = false;
    const matched = storedDoc && (!filter.key || storedDoc.key === filter.key) ? storedDoc : null;

    const queryObj: any = {
      populate(_path: string, select?: string) {
        shouldPopulate = true;
        populateSelect = select;
        return queryObj;
      },
      then(resolve: (val: any) => void, reject: (err: any) => void) {
        try {
          if (!matched) return resolve(null);
          if (shouldPopulate) return resolve(populateDoc(matched, populateSelect));
          return resolve(attachSave(matched));
        } catch (err) {
          return reject(err);
        }
      },
    };
    return queryObj;
  };

  (PlatformSettings as any).findById = (id: unknown) => {
    let populateSelect: string | undefined;
    let shouldPopulate = false;
    const matched = storedDoc && storedDoc._id.toString() === String(id) ? storedDoc : null;

    const queryObj: any = {
      populate(_path: string, select?: string) {
        shouldPopulate = true;
        populateSelect = select;
        return queryObj;
      },
      then(resolve: (val: any) => void, reject: (err: any) => void) {
        try {
          if (!matched) return resolve(null);
          if (shouldPopulate) return resolve(populateDoc(matched, populateSelect));
          return resolve(attachSave(matched));
        } catch (err) {
          return reject(err);
        }
      },
    };
    return queryObj;
  };

  (PlatformSettings as any).create = async (payload: Record<string, any>) => {
    const doc = new PlatformSettings(payload);
    const now = new Date();
    doc.createdAt = now;
    doc.updatedAt = now;
    const err = doc.validateSync();
    if (err) throw err;
    storedDoc = attachSave(doc);
    return storedDoc;
  };

  const restore = () => {
    User.findById = originalUserFindById;
    PlatformSettings.findOne = originalSettingsFindOne;
    PlatformSettings.findById = originalSettingsFindById;
    PlatformSettings.create = originalSettingsCreate;
  };

  return {
    adminUser,
    mentorUser,
    learnerUser,
    dualUser,
    inactiveAdmin,
    getStoredDoc: () => storedDoc,
    restore,
  };
};

test('PlatformSettings Mongoose schema enforces types, enum, and range bounds', () => {
  const valid = new PlatformSettings({ ...DEFAULT_PLATFORM_SETTINGS });
  assert.equal(valid.validateSync(), undefined);

  const invalid = new PlatformSettings({
    welcomeCredits: -5,
    sessionTeachingCredits: 0,
    reviewBonusCredits: 100,
    defaultMeetingMode: 'Skype' as any,
    maintenanceMessage: 'x'.repeat(301),
  });

  const err = invalid.validateSync();
  assert.ok(err);
  assert.ok(err.errors.welcomeCredits);
  assert.ok(err.errors.sessionTeachingCredits);
  assert.ok(err.errors.reviewBonusCredits);
  assert.ok(err.errors.defaultMeetingMode);
  assert.ok(err.errors.maintenanceMessage);
});

test('Settings API restricts read and write access exclusively to active admin users', async () => {
  const env = setupInMemorySettingsEnv();
  const app = createApp();

  try {
    const adminToken = makeToken(env.adminUser);
    const mentorToken = makeToken(env.mentorUser);
    const learnerToken = makeToken(env.learnerUser);
    const dualToken = makeToken(env.dualUser);
    const inactiveAdminToken = makeToken(env.inactiveAdmin);

    // Unauthenticated rejected (401)
    const unauthGet = await invokeApp(app, 'GET', '/admin/settings');
    assert.equal(unauthGet.status, 401);

    const unauthPut = await invokeApp(app, 'PUT', '/admin/settings', {
      welcomeCredits: 50,
    });
    assert.equal(unauthPut.status, 401);

    // Inactive admin blocked (403)
    const inactiveGet = await invokeApp(app, 'GET', '/admin/settings', undefined, inactiveAdminToken);
    assert.equal(inactiveGet.status, 403);

    // Non-admin roles blocked from both read and write (403)
    for (const [label, token] of [
      ['mentor', mentorToken],
      ['learner', learnerToken],
      ['learner_mentor', dualToken],
    ] as const) {
      const readRes = await invokeApp(app, 'GET', '/admin/settings', undefined, token);
      assert.equal(readRes.status, 403, `${label} must be blocked from GET /admin/settings`);

      const writeRes = await invokeApp(
        app,
        'PUT',
        '/admin/settings',
        { welcomeCredits: 45 },
        token
      );
      assert.equal(writeRes.status, 403, `${label} must be blocked from PUT /admin/settings`);
    }

    // Active admin authorized (200)
    const adminGet = await invokeApp(app, 'GET', '/admin/settings', undefined, adminToken);
    assert.equal(adminGet.status, 200);
    assert.equal(adminGet.data.success, true);
  } finally {
    env.restore();
  }
});

test('Settings API validates types, ranges, maintenance rules, and rejects unknown/secret keys', async () => {
  const env = setupInMemorySettingsEnv();
  const app = createApp();

  try {
    const adminToken = makeToken(env.adminUser);

    // Pure validator checks
    assert.equal(validateSettingsUpdatePayload({}).ok, false);
    assert.equal(validateSettingsUpdatePayload({ welcomeCredits: 12.5 }).ok, false);
    assert.equal(validateSettingsUpdatePayload({ welcomeCredits: '30' }).ok, false);
    assert.equal(validateSettingsUpdatePayload({ sessionTeachingCredits: 0 }).ok, false);
    assert.equal(validateSettingsUpdatePayload({ sessionTeachingCredits: 201 }).ok, false);
    assert.equal(validateSettingsUpdatePayload({ reviewBonusCredits: 51 }).ok, false);
    assert.equal(validateSettingsUpdatePayload({ maintenanceMode: 'true' }).ok, false);
    assert.equal(validateSettingsUpdatePayload({ defaultMeetingMode: 'Teams' }).ok, false);

    // Unknown / secret field rejection via HTTP
    const secretInjection = await invokeApp(
      app,
      'PUT',
      '/admin/settings',
      { welcomeCredits: 40, jwtSecret: 'stolen_secret_attempt' },
      adminToken
    );
    assert.equal(secretInjection.status, 400);

    const outOfRange = await invokeApp(
      app,
      'PUT',
      '/admin/settings',
      { welcomeCredits: 9999 },
      adminToken
    );
    assert.equal(outOfRange.status, 400);

    const floatValue = await invokeApp(
      app,
      'PUT',
      '/admin/settings',
      { sessionTeachingCredits: 10.5 },
      adminToken
    );
    assert.equal(floatValue.status, 400);

    const badMaintenanceMsg = await invokeApp(
      app,
      'PUT',
      '/admin/settings',
      { maintenanceMode: true, maintenanceMessage: 'ok' },
      adminToken
    );
    assert.equal(badMaintenanceMsg.status, 400);
  } finally {
    env.restore();
  }
});

test('Settings API persists updates without exposing secrets and enforces maintenance mode gate', async () => {
  const env = setupInMemorySettingsEnv();
  const app = createApp();

  try {
    const adminToken = makeToken(env.adminUser);

    // 1. Initial GET initializes default settings and omits secrets
    const initialGet = await invokeApp(app, 'GET', '/admin/settings', undefined, adminToken);
    assert.equal(initialGet.status, 200);
    assert.equal(initialGet.data.settings.welcomeCredits, 30);
    assert.equal(initialGet.data.settings.sessionTeachingCredits, 10);
    assert.equal(initialGet.data.settings.reviewBonusCredits, 2);
    assert.equal(initialGet.data.settings.defaultMeetingMode, 'Google Meet');
    assert.equal(initialGet.data.settings.maintenanceMode, false);

    const initialJson = JSON.stringify(initialGet.data);
    assert.equal(initialJson.includes(config.jwtSecret), false);
    assert.equal(initialJson.includes(config.mongoUri), false);
    assert.equal('jwtSecret' in initialGet.data, false);
    assert.equal('mongoUri' in initialGet.data, false);

    // 2. PUT persists updated settings and records updatedBy
    const updateRes = await invokeApp(
      app,
      'PUT',
      '/admin/settings',
      {
        welcomeCredits: 45,
        sessionTeachingCredits: 15,
        reviewBonusCredits: 4,
        defaultMeetingMode: 'SkillSwap Live Video',
        maintenanceMode: true,
        maintenanceMessage: 'Scheduled database maintenance in progress.',
      },
      adminToken
    );
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.settings.welcomeCredits, 45);
    assert.equal(updateRes.data.settings.sessionTeachingCredits, 15);
    assert.equal(updateRes.data.settings.reviewBonusCredits, 4);
    assert.equal(updateRes.data.settings.defaultMeetingMode, 'SkillSwap Live Video');
    assert.equal(updateRes.data.settings.maintenanceMode, true);
    assert.equal(
      updateRes.data.settings.maintenanceMessage,
      'Scheduled database maintenance in progress.'
    );
    assert.equal(
      updateRes.data.settings.updatedBy._id.toString(),
      env.adminUser._id.toString()
    );

    // 3. Subsequent GET reads persisted database values
    const persistedGet = await invokeApp(app, 'GET', '/admin/settings', undefined, adminToken);
    assert.equal(persistedGet.status, 200);
    assert.equal(persistedGet.data.settings.welcomeCredits, 45);
    assert.equal(persistedGet.data.settings.sessionTeachingCredits, 15);
    assert.equal(persistedGet.data.settings.reviewBonusCredits, 4);
    assert.equal(persistedGet.data.settings.maintenanceMode, true);

    // 4. Maintenance middleware blocks non-admin traffic (503) while allowing health, login, and admins
    const gate = createMaintenanceMiddleware(async () => ({
      welcomeCredits: 45,
      sessionTeachingCredits: 15,
      reviewBonusCredits: 4,
      defaultMeetingMode: 'SkillSwap Live Video',
      maintenanceMode: true,
      maintenanceMessage: 'Scheduled database maintenance in progress.',
    }));

    const runGate = (url: string, token?: string): Promise<{ blocked: boolean; status?: number; body?: any }> =>
      new Promise((resolve) => {
        const req = {
          originalUrl: url,
          url,
          headers: token ? { authorization: `Bearer ${token}` } : {},
        } as any;
        let statusCode = 200;
        const res = {
          status(code: number) {
            statusCode = code;
            return res;
          },
          json(body: any) {
            resolve({ blocked: true, status: statusCode, body });
          },
        } as any;
        gate(req, res, () => resolve({ blocked: false }));
      });

    const healthCheck = await runGate('/api/health');
    assert.equal(healthCheck.blocked, false);

    const loginCheck = await runGate('/api/auth/login');
    assert.equal(loginCheck.blocked, false);

    const adminRouteCheck = await runGate('/api/admin/settings', adminToken);
    assert.equal(adminRouteCheck.blocked, false);

    const adminAtSkillsCheck = await runGate('/api/skills', adminToken);
    assert.equal(adminAtSkillsCheck.blocked, false);

    const learnerToken = makeToken(env.learnerUser);
    const learnerBlocked = await runGate('/api/skills', learnerToken);
    assert.equal(learnerBlocked.blocked, true);
    assert.equal(learnerBlocked.status, 503);
    assert.equal(learnerBlocked.body.code, 'MAINTENANCE_MODE');
    assert.equal(learnerBlocked.body.message, 'Scheduled database maintenance in progress.');
  } finally {
    env.restore();
  }
});

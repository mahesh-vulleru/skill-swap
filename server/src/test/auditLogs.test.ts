import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { config } from '../config/env';
import { AuditLog } from '../models/AuditLog';
import { DEFAULT_PLATFORM_SETTINGS, PlatformSettings } from '../models/PlatformSettings';
import { User } from '../models/User';
import { auditPersistenceDeps, recordAuditEvent } from '../services/auditService';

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
      ...(payload
        ? {
            'content-type': 'application/json',
            'content-length': String(payload.length),
          }
        : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    };

    const chunks: Buffer[] = [];
    const res = new http.ServerResponse(req);
    res.assignSocket(reqSocket);
    res.write = ((chunk: any) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      return true;
    }) as any;
    res.end = ((chunk: any) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      const raw = Buffer.concat(chunks).toString('utf8');
      let parsed: any = raw;
      try {
        parsed = raw ? JSON.parse(raw) : {};
      } catch {
        // Keep raw string for non-JSON responses
      }
      resolve({ status: res.statusCode, data: parsed });
      return res;
    }) as any;

    (app as any).handle(req, res, (err: any) => {
      if (err) reject(err);
    });

    if (payload) {
      req.push(payload);
    }
    req.push(null);
  });
};

test('recordAuditEvent persists sanitized audit payload through persistence hook', async () => {
  const originalCreate = auditPersistenceDeps.create;
  const captured: any[] = [];

  auditPersistenceDeps.create = (async (doc: any) => {
    captured.push(doc);
    return {
      _id: new mongoose.Types.ObjectId(),
      ...doc,
      createdAt: new Date('2026-12-07T10:00:00.000Z'),
    };
  }) as any;

  try {
    const saved = await recordAuditEvent({
      action: 'USER_STATUS_UPDATED',
      category: 'user_management',
      actorId: new mongoose.Types.ObjectId().toString(),
      actorName: 'Admin User',
      actorRole: 'admin',
      targetType: 'User',
      targetId: 'u123',
      targetLabel: 'learner@example.com',
      status: 'SUSPENDED',
      details: { previous: { status: 'active' }, next: { status: 'suspended' } },
      ipAddress: '127.0.0.1',
    });

    assert.equal(captured.length, 1);
    assert.equal(captured[0].action, 'USER_STATUS_UPDATED');
    assert.equal(captured[0].category, 'user_management');
    assert.ok(saved);
    assert.equal(saved.targetLabel, 'learner@example.com');
    assert.equal(saved.status, 'SUSPENDED');
  } finally {
    auditPersistenceDeps.create = originalCreate;
  }
});

test('GET /api/admin/audit-logs requires admin authentication and authorization', async () => {
  const app = createApp();
  const learner: TestUserRecord = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Learner User',
    email: 'learner@test.com',
    role: 'learner',
    status: 'active',
  };

  const originalUserFindById = User.findById;
  User.findById = (() => ({
    select: async () => learner,
  })) as any;

  try {
    const unauth = await invokeApp(app, 'GET', '/admin/audit-logs');
    assert.equal(unauth.status, 401);

    const forbidden = await invokeApp(app, 'GET', '/admin/audit-logs', undefined, makeToken(learner));
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.data.code, 'FORBIDDEN_ROLE');
  } finally {
    User.findById = originalUserFindById;
  }
});

test('GET /api/admin/audit-logs returns paginated filtered logs for admin', async () => {
  const app = createApp();
  const admin: TestUserRecord = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Admin User',
    email: 'admin@test.com',
    role: 'admin',
    status: 'active',
  };

  let capturedFilter: any = null;
  let capturedSkip = 0;
  let capturedLimit = 0;

  const originalUserFindById = User.findById;
  const originalAuditFind = AuditLog.find;
  const originalAuditCount = AuditLog.countDocuments;

  User.findById = (() => ({
    select: async () => admin,
  })) as any;

  AuditLog.find = ((filter: any) => {
    capturedFilter = filter;
    return {
      populate: () => ({
        sort: () => ({
          skip: (n: number) => {
            capturedSkip = n;
            return {
              limit: async (l: number) => {
                capturedLimit = l;
                return [
                  {
                    _id: new mongoose.Types.ObjectId(),
                    action: 'PLATFORM_SETTINGS_UPDATED',
                    category: 'settings',
                    actor: { _id: admin._id, name: admin.name, email: admin.email, role: 'admin' },
                    actorName: admin.name,
                    actorRole: 'admin',
                    targetType: 'PlatformSettings',
                    targetId: 'global',
                    targetLabel: 'maintenanceMode',
                    status: 'UPDATED',
                    details: { changedFields: { maintenanceMode: { previous: false, next: true } } },
                    ipAddress: '127.0.0.1',
                    createdAt: new Date('2026-12-07T11:00:00.000Z'),
                  },
                ];
              },
            };
          },
        }),
      }),
    };
  }) as any;

  AuditLog.countDocuments = (async () => 1) as any;

  try {
    const res = await invokeApp(
      app,
      'GET',
      '/admin/audit-logs?page=2&limit=10&category=settings&search=maintenance',
      undefined,
      makeToken(admin)
    );

    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
    assert.equal(res.data.total, 1);
    assert.equal(res.data.page, 2);
    assert.equal(res.data.limit, 10);
    assert.equal(capturedSkip, 10);
    assert.equal(capturedLimit, 10);
    assert.equal(capturedFilter.category, 'settings');
    assert.ok(Array.isArray(capturedFilter.$or));
    assert.equal(res.data.logs[0].action, 'PLATFORM_SETTINGS_UPDATED');
  } finally {
    User.findById = originalUserFindById;
    AuditLog.find = originalAuditFind;
    AuditLog.countDocuments = originalAuditCount;
  }
});

test('PUT /api/admin/users/:id and PUT /api/admin/settings persist audit log events', async () => {
  const app = createApp();
  const admin: TestUserRecord = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Admin User',
    email: 'admin@test.com',
    role: 'admin',
    status: 'active',
  };
  const targetUserId = new mongoose.Types.ObjectId();
  const targetUserDoc: any = {
    _id: targetUserId,
    name: 'Target Learner',
    email: 'target@test.com',
    role: 'learner',
    status: 'active',
    credits: 30,
    save: async () => targetUserDoc,
  };

  const settingsDoc: any = {
    _id: new mongoose.Types.ObjectId(),
    ...DEFAULT_PLATFORM_SETTINGS,
    save: async () => settingsDoc,
  };

  const recordedEvents: any[] = [];
  const originalCreate = auditPersistenceDeps.create;
  const originalUserFindById = User.findById;
  const originalSettingsFindOne = PlatformSettings.findOne;
  const originalSettingsFindById = PlatformSettings.findById;

  auditPersistenceDeps.create = (async (doc: any) => {
    recordedEvents.push(doc);
    return { _id: new mongoose.Types.ObjectId(), ...doc, createdAt: new Date() };
  }) as any;

  User.findById = ((id: any) => {
    if (String(id) === admin._id.toString()) {
      return { select: async () => admin };
    }
    if (String(id) === targetUserId.toString()) {
      return Promise.resolve(targetUserDoc);
    }
    return Promise.resolve(null);
  }) as any;

  PlatformSettings.findOne = (async () => settingsDoc) as any;
  PlatformSettings.findById = (() => ({
    populate: async () => settingsDoc,
  })) as any;

  try {
    const userRes = await invokeApp(
      app,
      'PUT',
      `/admin/users/${targetUserId.toString()}`,
      { role: 'mentor', status: 'active' },
      makeToken(admin)
    );
    assert.equal(userRes.status, 200);

    const settingsRes = await invokeApp(
      app,
      'PUT',
      '/admin/settings',
      { welcomeCredits: 45 },
      makeToken(admin)
    );
    assert.equal(settingsRes.status, 200);

    // Allow microtask queue to flush async void call in recordSettingsAuditEvent
    await new Promise((r) => setTimeout(r, 10));

    assert.equal(recordedEvents.length, 2);
    assert.equal(recordedEvents[0].action, 'USER_ROLE_UPDATED');
    assert.equal(recordedEvents[0].category, 'user_management');
    assert.equal(recordedEvents[1].action, 'PLATFORM_SETTINGS_UPDATED');
    assert.equal(recordedEvents[1].category, 'settings');
  } finally {
    auditPersistenceDeps.create = originalCreate;
    User.findById = originalUserFindById;
    PlatformSettings.findOne = originalSettingsFindOne;
    PlatformSettings.findById = originalSettingsFindById;
  }
});

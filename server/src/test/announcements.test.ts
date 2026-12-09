import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { config } from '../config/env';
import { Announcement } from '../models/Announcement';
import { User } from '../models/User';
import { notificationPersistenceDeps } from '../services/notificationService';
import { activateScheduledAnnouncements } from '../controllers/announcementController';

const invoke = (
  app: ReturnType<typeof createApp>,
  method: 'GET' | 'POST' | 'PATCH',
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

test('admin announcement creation persists the announcement and broadcasts notifications', async () => {
  const app = createApp();
  const adminId = new mongoose.Types.ObjectId();
  const token = makeToken(adminId, 'admin');
  const admin = {
    _id: adminId,
    name: 'Admin',
    email: 'admin@test.com',
    role: 'admin',
    status: 'active',
  };
  const recipients = [
    { _id: new mongoose.Types.ObjectId() },
    { _id: new mongoose.Types.ObjectId() },
  ];
  const createdNotifications: any[] = [];

  const originalFindById = User.findById;
  const originalFind = User.find;
  const originalCreate = Announcement.create;
  const originalUpdateMany = Announcement.updateMany;
  const originalUpdateOne = Announcement.updateOne;
  const originalNotificationCreate = notificationPersistenceDeps.create;

  (User as any).findById = () => ({ select: async () => admin });
  (User as any).find = () => ({
    select: () => ({ lean: async () => recipients }),
  });
  (Announcement as any).create = async (entry: any) => ({
    _id: new mongoose.Types.ObjectId(),
    views: 0,
    clicks: 0,
    notificationsSent: false,
    ...entry,
  });
  (Announcement as any).updateMany = async () => ({ acknowledged: true });
  (Announcement as any).updateOne = async () => ({ acknowledged: true });
  notificationPersistenceDeps.create = async (entry: any) => {
    createdNotifications.push(entry);
    return entry;
  };

  try {
    const response = await invoke(
      app,
      'POST',
      '/api/admin/announcements',
      {
        title: 'Platform Maintenance',
        message: 'The platform will be unavailable for 15 minutes.',
        type: 'Scheduled Maintenance',
        audience: 'All Users',
        channels: { topBanner: true, inAppNotification: true },
        status: 'Active',
      },
      token
    );

    assert.equal(response.status, 201, JSON.stringify(response.data));
    assert.equal(response.data.success, true);
    assert.equal(response.data.announcement.status, 'Active');
    assert.equal(createdNotifications.length, recipients.length);
    assert.equal(createdNotifications[0].type, 'system_broadcast');
  } finally {
    User.findById = originalFindById;
    User.find = originalFind;
    Announcement.create = originalCreate;
    Announcement.updateMany = originalUpdateMany;
    Announcement.updateOne = originalUpdateOne;
    notificationPersistenceDeps.create = originalNotificationCreate;
  }
});

test('announcement validation rejects invalid channels and past schedules', async () => {
  const app = createApp();
  const adminId = new mongoose.Types.ObjectId();
  const token = makeToken(adminId, 'admin');
  const originalFindById = User.findById;
  (User as any).findById = () => ({
    select: async () => ({
      _id: adminId,
      name: 'Admin',
      email: 'admin@test.com',
      role: 'admin',
      status: 'active',
    }),
  });

  try {
    const noChannel = await invoke(
      app,
      'POST',
      '/api/admin/announcements',
      {
        title: 'Update',
        message: 'A valid announcement message.',
        type: 'Feature Update',
        audience: 'All Users',
        channels: { topBanner: false, inAppNotification: false },
        status: 'Active',
      },
      token
    );
    assert.equal(noChannel.status, 400);

    const pastSchedule = await invoke(
      app,
      'POST',
      '/api/admin/announcements',
      {
        title: 'Update',
        message: 'A valid announcement message.',
        type: 'Feature Update',
        audience: 'All Users',
        channels: { topBanner: true, inAppNotification: false },
        status: 'Scheduled',
        scheduledAt: '2020-01-01T00:00:00.000Z',
      },
      token
    );
    assert.equal(pastSchedule.status, 400);
  } finally {
    User.findById = originalFindById;
  }
});

test('scheduled announcements activate when their persisted publish time arrives', async () => {
  const originalFind = Announcement.find;
  const originalUpdateOne = Announcement.updateOne;
  const originalUserFind = User.find;
  const originalNotificationCreate = notificationPersistenceDeps.create;
  let saved = false;
  const dueAnnouncement = {
    _id: new mongoose.Types.ObjectId(),
    title: 'Scheduled update',
    message: 'This announcement is now live.',
    type: 'Feature Update',
    audience: 'All Users',
    channels: { topBanner: true, inAppNotification: false },
    status: 'Scheduled',
    scheduledAt: new Date(Date.now() - 60_000),
    notificationsSent: false,
    views: 0,
    clicks: 0,
    isPinned: false,
    save: async () => {
      saved = true;
    },
  };

  (Announcement as any).find = () => [dueAnnouncement];
  (Announcement as any).updateOne = async () => ({ acknowledged: true });
  (User as any).find = () => ({
    select: () => ({ lean: async () => [] }),
  });
  notificationPersistenceDeps.create = async (entry: any) => entry;

  try {
    await activateScheduledAnnouncements();
    assert.equal(saved, true);
    assert.equal(dueAnnouncement.status, 'Active');
  } finally {
    Announcement.find = originalFind;
    Announcement.updateOne = originalUpdateOne;
    User.find = originalUserFind;
    notificationPersistenceDeps.create = originalNotificationCreate;
  }
});

test('announcement routes require admin authorization', async () => {
  const app = createApp();
  const learnerId = new mongoose.Types.ObjectId();
  const learnerToken = makeToken(learnerId, 'learner');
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
    const unauthenticated = await invoke(app, 'GET', '/api/admin/announcements');
    assert.equal(unauthenticated.status, 401);

    const forbidden = await invoke(
      app,
      'GET',
      '/api/admin/announcements',
      undefined,
      learnerToken
    );
    assert.equal(forbidden.status, 403);
  } finally {
    User.findById = originalFindById;
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { config } from '../config/env';
import { serializeReportCsv } from '../controllers/adminReportExportController';
import { ReportExport } from '../models/ReportExport';
import { User } from '../models/User';

const invoke = (
  app: ReturnType<typeof createApp>,
  method: 'GET' | 'POST',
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
      ...(body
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

test('serializeReportCsv escapes commas, quotes, and line breaks', () => {
  const csv = serializeReportCsv([
    { name: 'Ada, "A"', notes: 'first\nsecond', count: 2 },
  ]);
  assert.equal(
    csv,
    'name,notes,count\r\n"Ada, ""A""","first\nsecond",2'
  );
});

test('admin report export endpoint generates persisted live rows for admins', async () => {
  const app = createApp();
  const adminId = new mongoose.Types.ObjectId();
  const admin = {
    _id: adminId,
    name: 'Admin',
    email: 'admin@test.com',
    role: 'admin',
    status: 'active',
  };
  const token = jwt.sign({ id: adminId.toString(), role: 'admin' }, config.jwtSecret, {
    expiresIn: '1h',
  });

  const originalFindById = User.findById;
  const originalFind = User.find;
  const originalCreate = ReportExport.create;
  (User as any).findById = () => ({
    select: async () => admin,
  });
  (User as any).find = () => ({
    select: () => ({
      sort: () => ({
        limit: () => ({
          lean: async () => [
            {
              _id: new mongoose.Types.ObjectId(),
              name: 'Learner',
              email: 'learner@test.com',
              role: 'learner',
              status: 'active',
              credits: 30,
              rating: 4.8,
              sessionsCompleted: 1,
              createdAt: new Date('2026-12-01T10:00:00.000Z'),
            },
          ],
        }),
      }),
    }),
  });
  (ReportExport as any).create = async (entry: any) => ({
    _id: new mongoose.Types.ObjectId(),
    ...entry,
  });

  try {
    const response = await invoke(
      app,
      'POST',
      '/api/admin/reports/exports',
      {
        reportName: 'December Users',
        datasetType: 'User Growth & Retention',
        format: 'CSV',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
      },
      token
    );

    assert.equal(response.status, 201, JSON.stringify(response.data));
    assert.equal(response.data.success, true);
    assert.equal(response.data.export.recordCount, 1);
    assert.match(response.data.content, /learner@test\.com/);
  } finally {
    User.findById = originalFindById;
    User.find = originalFind;
    ReportExport.create = originalCreate;
  }
});

test('admin report export route rejects invalid payloads and unauthorized roles', async () => {
  const app = createApp();
  const adminId = new mongoose.Types.ObjectId();
  const learnerId = new mongoose.Types.ObjectId();
  const adminToken = jwt.sign({ id: adminId.toString(), role: 'admin' }, config.jwtSecret, {
    expiresIn: '1h',
  });
  const learnerToken = jwt.sign({ id: learnerId.toString(), role: 'learner' }, config.jwtSecret, {
    expiresIn: '1h',
  });
  const originalFindById = User.findById;
  (User as any).findById = (id: mongoose.Types.ObjectId) => ({
    select: async () =>
      String(id) === adminId.toString()
        ? {
            _id: adminId,
            name: 'Admin',
            email: 'admin@test.com',
            role: 'admin',
            status: 'active',
          }
        : {
            _id: learnerId,
            name: 'Learner',
            email: 'learner@test.com',
            role: 'learner',
            status: 'active',
          },
  });

  try {
    const unauthenticated = await invoke(app, 'POST', '/api/admin/reports/exports', {});
    assert.equal(unauthenticated.status, 401);

    const forbidden = await invoke(
      app,
      'POST',
      '/api/admin/reports/exports',
      {},
      learnerToken
    );
    assert.equal(forbidden.status, 403);

    const invalid = await invoke(
      app,
      'POST',
      '/api/admin/reports/exports',
      {
        reportName: 'x',
        datasetType: 'Unknown',
        format: 'XML',
        startDate: 'bad',
        endDate: 'bad',
      },
      adminToken
    );
    assert.equal(invalid.status, 400);
  } finally {
    User.findById = originalFindById;
  }
});

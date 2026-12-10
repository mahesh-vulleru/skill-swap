import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { config } from '../config/env';
import { User } from '../models/User';
import {
  createWebhook,
  decryptSecret,
  dispatchWebhook,
  encryptSecret,
  getIntegrationDashboard,
  integrationPersistenceDeps,
  validateWebhookUrl,
} from '../services/integrationService';

const invoke = (
  app: ReturnType<typeof createApp>,
  method: 'GET' | 'POST',
  path: string,
  token?: string
) =>
  new Promise<{ status: number; data: any }>((resolve, reject) => {
    const socket = new PassThrough() as any;
    socket.remoteAddress = '127.0.0.1';
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = path;
    req.headers = {
      host: '127.0.0.1',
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
    req.push(null);
  });

test('integration secrets encrypt and decrypt without exposing plaintext in dashboard data', { concurrency: false }, async () => {
  const originalIsConnected = integrationPersistenceDeps.isConnected;
  integrationPersistenceDeps.isConnected = () => false;
  try {
    const plain = 'super-secret-credential';
    const encrypted = encryptSecret(plain);
    assert.notEqual(encrypted.ciphertext, plain);
    assert.equal(decryptSecret(encrypted), plain);

    const actorId = new mongoose.Types.ObjectId().toString();
    const created = await createWebhook(
      {
        url: 'https://8.8.8.8/hooks/skillswap',
        description: 'Test endpoint',
        events: ['session.completed'],
      },
      actorId
    );
    const dashboard = await getIntegrationDashboard();
    assert.equal(created.secret.startsWith('whsec_'), true);
    assert.equal(dashboard.webhooks.some((item) => item.id === created.webhook.id), true);
    assert.equal(
      dashboard.webhooks.find((item) => item.id === created.webhook.id)?.secretMasked.includes('••'),
      true
    );
    assert.equal(JSON.stringify(dashboard).includes(created.secret), false);
  } finally {
    integrationPersistenceDeps.isConnected = originalIsConnected;
  }
});

test('webhook URL validation rejects private, local, and credential-bearing targets', { concurrency: false }, async () => {
  await assert.rejects(() => validateWebhookUrl('http://127.0.0.1/hook'), /private/);
  await assert.rejects(() => validateWebhookUrl('http://localhost/hook'), /local or private/);
  await assert.rejects(() => validateWebhookUrl('https://user:pass@example.com/hook'), /credentials/);
});

test('webhook dispatch signs payloads, persists delivery history, and retries failures', { concurrency: false }, async () => {
  const originalIsConnected = integrationPersistenceDeps.isConnected;
  integrationPersistenceDeps.isConnected = () => false;
  try {
    const created = await createWebhook(
      {
        url: 'https://8.8.8.8/hooks/skillswap',
        description: 'Signed endpoint',
        events: ['credit.adjusted'],
      },
      new mongoose.Types.ObjectId().toString()
    );
    let requestCount = 0;
    let signature = '';
    const fetchImpl = (async (_url: string | URL | Request, init?: RequestInit) => {
      requestCount += 1;
      signature = String(init?.headers && new Headers(init.headers).get('x-skillswap-signature'));
      return new Response(null, { status: 204 });
    }) as typeof fetch;

    const delivery = await dispatchWebhook(
      created.webhook.id,
      'credit.adjusted',
      { amount: 10, test: true },
      fetchImpl
    );
    assert.equal(requestCount, 1);
    assert.match(signature, /^t=\d+,v1=[a-f0-9]{64}$/);
    assert.equal(delivery.statusCode, 204);
    assert.equal(delivery.attemptCount, 1);

    let failedRequests = 0;
    const failingFetch = (async () => {
      failedRequests += 1;
      return new Response('unavailable', { status: 503 });
    }) as typeof fetch;
    const failedDelivery = await dispatchWebhook(
      created.webhook.id,
      'credit.adjusted',
      { amount: 20 },
      failingFetch
    );
    assert.equal(failedRequests, 3);
    assert.equal(failedDelivery.attemptCount, 3);
    assert.equal(failedDelivery.statusCode, 503);
  } finally {
    integrationPersistenceDeps.isConnected = originalIsConnected;
  }
});

test('integration dashboard routes require admin authentication and authorization', { concurrency: false }, async () => {
  const app = createApp();
  const adminId = new mongoose.Types.ObjectId();
  const learnerId = new mongoose.Types.ObjectId();
  const originalFindById = User.findById;
  (User as any).findById = (id: string) => ({
    select: async () => ({
      _id: new mongoose.Types.ObjectId(id),
      name: id === adminId.toString() ? 'Admin' : 'Learner',
      email: 'user@test.com',
      role: id === adminId.toString() ? 'admin' : 'learner',
      status: 'active',
    }),
  });

  try {
    const unauth = await invoke(app, 'GET', '/api/admin/integrations');
    assert.equal(unauth.status, 401);

    const learnerToken = jwt.sign(
      { id: learnerId.toString(), role: 'learner' },
      config.jwtSecret,
      { expiresIn: '1h' }
    );
    const forbidden = await invoke(app, 'GET', '/api/admin/integrations', learnerToken);
    assert.equal(forbidden.status, 403);
  } finally {
    User.findById = originalFindById;
  }
});

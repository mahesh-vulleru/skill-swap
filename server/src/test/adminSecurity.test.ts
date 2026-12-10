import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import { createHmac } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { createApp } from '../app';
import { setInMemoryModeForTests } from '../config/db';
import { seedInMemoryStore } from '../config/memoryStore';

const invoke = (
  app: ReturnType<typeof createApp>,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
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
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120',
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

const base32Decode = (value: string): Buffer => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const character of value) {
    bits += alphabet.indexOf(character).toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let index = 0; index + 8 <= bits.length; index += 8) {
    bytes.push(parseInt(bits.slice(index, index + 8), 2));
  }
  return Buffer.from(bytes);
};

const totpCode = (secret: string): string => {
  const counter = Math.floor(Date.now() / 30_000);
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac('sha1', base32Decode(secret)).update(buffer).digest();
  const offset = digest[digest.length - 1] & 0xf;
  const value =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return `${value % 1_000_000}`.padStart(6, '0');
};

test('admin profile security supports real 2FA, session revocation, and password rotation', async () => {
  try {
    setInMemoryModeForTests(true);
    await seedInMemoryStore();
    const app = createApp();

    const initialLogin = await invoke(app, 'POST', '/api/auth/login', {
      email: 'admin@skillswap.com',
      password: 'password123',
    });
    assert.equal(initialLogin.status, 200, JSON.stringify(initialLogin.data));
    const initialToken = initialLogin.data.token as string;

    const setup = await invoke(app, 'POST', '/api/admin/security/2fa/setup', undefined, initialToken);
    assert.equal(setup.status, 200, JSON.stringify(setup.data));
    assert.match(setup.data.setup.qrDataUrl, /^data:image\/png;base64,/);

    const code = totpCode(setup.data.setup.secret);
    const enabled = await invoke(
      app,
      'POST',
      '/api/admin/security/2fa/verify',
      { code },
      initialToken
    );
    assert.equal(enabled.status, 200, JSON.stringify(enabled.data));
    assert.equal(enabled.data.recoveryCodes.length, 10);
    const rotatedToken = enabled.data.token as string;

    const reconfigureWithProof = await invoke(
      app,
      'POST',
      '/api/admin/security/2fa/setup',
      {
        password: 'password123',
        code: totpCode(setup.data.setup.secret),
      },
      rotatedToken
    );
    assert.equal(reconfigureWithProof.status, 200, JSON.stringify(reconfigureWithProof.data));
    const activeProfileDuringSetup = await invoke(
      app,
      'GET',
      '/api/admin/security/profile',
      undefined,
      rotatedToken
    );
    assert.equal(activeProfileDuringSetup.data.profile.twoFactorEnabled, true);

    const reconfigureWithoutProof = await invoke(
      app,
      'POST',
      '/api/admin/security/2fa/setup',
      undefined,
      rotatedToken
    );
    assert.equal(reconfigureWithoutProof.status, 401);

    const loginWithout2fa = await invoke(app, 'POST', '/api/auth/login', {
      email: 'admin@skillswap.com',
      password: 'password123',
    });
    assert.equal(loginWithout2fa.status, 403);
    assert.equal(loginWithout2fa.data.code, 'TWO_FACTOR_REQUIRED');

    const loginWith2fa = await invoke(app, 'POST', '/api/auth/login', {
      email: 'admin@skillswap.com',
      password: 'password123',
      twoFactorCode: totpCode(setup.data.setup.secret),
    });
    assert.equal(loginWith2fa.status, 200, JSON.stringify(loginWith2fa.data));

    const recoveryCode = enabled.data.recoveryCodes[0];
    const loginWithRecovery = await invoke(app, 'POST', '/api/auth/login', {
      email: 'admin@skillswap.com',
      password: 'password123',
      twoFactorCode: recoveryCode,
    });
    assert.equal(loginWithRecovery.status, 200, JSON.stringify(loginWithRecovery.data));
    const reusedRecovery = await invoke(app, 'POST', '/api/auth/login', {
      email: 'admin@skillswap.com',
      password: 'password123',
      twoFactorCode: recoveryCode,
    });
    assert.equal(reusedRecovery.status, 401);

    const concurrentRecoveryCode = enabled.data.recoveryCodes[1];
    const concurrentRecoveryLogins = await Promise.all([
      invoke(app, 'POST', '/api/auth/login', {
        email: 'admin@skillswap.com',
        password: 'password123',
        twoFactorCode: concurrentRecoveryCode,
      }),
      invoke(app, 'POST', '/api/auth/login', {
        email: 'admin@skillswap.com',
        password: 'password123',
        twoFactorCode: concurrentRecoveryCode,
      }),
    ]);
    assert.deepEqual(
      concurrentRecoveryLogins.map((response) => response.status).sort(),
      [200, 401]
    );

    const profile = await invoke(app, 'GET', '/api/admin/security/profile', undefined, rotatedToken);
    assert.equal(profile.status, 200, JSON.stringify(profile.data));
    assert.equal(profile.data.profile.twoFactorEnabled, true);
    assert.equal(profile.data.sessions.length >= 3, true);

    const recoverySessionId = (jwt.decode(loginWithRecovery.data.token) as { jti: string }).jti;
    const sessionToRevoke = profile.data.sessions.find(
      (session: any) => session.id === recoverySessionId
    );
    assert.ok(sessionToRevoke);
    const revokedSession = await invoke(
      app,
      'DELETE',
      `/api/admin/security/sessions/${sessionToRevoke.id}`,
      undefined,
      rotatedToken
    );
    assert.equal(revokedSession.status, 200, JSON.stringify(revokedSession.data));
    const revokedSessionAccess = await invoke(
      app,
      'GET',
      '/api/admin/security/profile',
      undefined,
      loginWithRecovery.data.token
    );
    assert.equal(revokedSessionAccess.status, 401);

    const profileUpdate = await invoke(
      app,
      'PUT',
      '/api/admin/security/profile',
      {
        name: 'Admin Security',
        timezone: 'UTC',
        adminDigestPreferences: {
          highPriorityTickets: false,
          moderationFlags: true,
          systemWarnings: true,
        },
      },
      rotatedToken
    );
    assert.equal(profileUpdate.status, 200, JSON.stringify(profileUpdate.data));
    assert.equal(profileUpdate.data.profile.name, 'Admin Security');

    const passwordChange = await invoke(
      app,
      'PUT',
      '/api/admin/security/password',
      {
        currentPassword: 'password123',
        newPassword: 'Strong-Admin-Password1!',
      },
      rotatedToken
    );
    assert.equal(passwordChange.status, 200, JSON.stringify(passwordChange.data));
    assert.equal(passwordChange.data.revokedSessions >= 1, true);

    const revokedOldSession = await invoke(
      app,
      'GET',
      '/api/admin/security/profile',
      undefined,
      initialLogin.data.token
    );
    assert.equal(revokedOldSession.status, 401);
    assert.equal(revokedOldSession.data.code, 'SESSION_REVOKED');
    const passwordRevokedSession = await invoke(
      app,
      'GET',
      '/api/admin/security/profile',
      undefined,
      loginWith2fa.data.token
    );
    assert.equal(passwordRevokedSession.status, 401);

    const logout = await invoke(
      app,
      'POST',
      '/api/auth/logout',
      undefined,
      passwordChange.data.token
    );
    assert.equal(logout.status, 200, JSON.stringify(logout.data));
    const loggedOutSession = await invoke(
      app,
      'GET',
      '/api/admin/security/profile',
      undefined,
      passwordChange.data.token
    );
    assert.equal(loggedOutSession.status, 401);
  } finally {
    setInMemoryModeForTests(false);
  }
});

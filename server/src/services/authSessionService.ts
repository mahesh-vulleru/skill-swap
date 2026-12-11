import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { config } from '../config/env';
import { isInMemoryMode } from '../config/db';
import { AuthSession, IAuthSession } from '../models/AuthSession';
import { IUser } from '../models/User';

export interface SessionDTO {
  id: string;
  deviceLabel: string;
  platformType: 'desktop' | 'laptop' | 'mobile';
  ipAddress: string;
  lastActive: string;
  isCurrent: boolean;
}

interface SessionRequestInfo {
  ipAddress: string;
  userAgent: string;
}

const memorySessions = new Map<string, IAuthSession>();

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

const inferPlatform = (userAgent: string): 'desktop' | 'laptop' | 'mobile' => {
  if (/mobile|iphone|android/i.test(userAgent)) return 'mobile';
  if (/macbook|laptop/i.test(userAgent)) return 'laptop';
  return 'desktop';
};

const describeDevice = (userAgent: string): string => {
  if (/iphone/i.test(userAgent)) return 'iPhone • Safari';
  if (/android/i.test(userAgent)) return 'Android • Mobile Browser';
  if (/macintosh/i.test(userAgent)) return 'macOS • Browser';
  if (/windows/i.test(userAgent)) return 'Windows • Browser';
  return 'Unknown Device • Browser';
};

export const getSessionRequestInfo = (
  request: Pick<import('express').Request, 'headers' | 'ip' | 'socket'>
): SessionRequestInfo => {
  const forwarded = request.headers['x-forwarded-for'];
  const ipAddress =
    typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : Array.isArray(forwarded)
        ? String(forwarded[0]).trim()
        : request.ip || request.socket.remoteAddress || '';
  return {
    ipAddress,
    userAgent: String(request.headers['user-agent'] || ''),
  };
};

export const createAuthSession = async (
  user: IUser,
  requestInfo: SessionRequestInfo
): Promise<{ token: string; sessionId: string }> => {
  const sessionId = randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const token = jwt.sign(
    {
      id: user._id,
      role: user.role,
      email: user.email,
      jti: sessionId,
      securityVersion: user.securityVersion || 0,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'] }
  );
  const entry = {
    _id: new mongoose.Types.ObjectId(),
    sessionId,
    user: user._id,
    tokenHash: hashToken(token),
    securityVersion: user.securityVersion || 0,
    deviceLabel: describeDevice(requestInfo.userAgent),
    platformType: inferPlatform(requestInfo.userAgent),
    ipAddress: requestInfo.ipAddress,
    userAgent: requestInfo.userAgent,
    lastActiveAt: new Date(),
    expiresAt,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as IAuthSession;

  if (isInMemoryMode()) {
    memorySessions.set(sessionId, entry);
  } else {
    await AuthSession.create(entry);
  }
  return { token, sessionId };
};

export const validateAuthSession = async (
  sessionId: string,
  token: string,
  userId: string,
  securityVersion: number
): Promise<boolean> => {
  const session = isInMemoryMode()
    ? memorySessions.get(sessionId)
    : await AuthSession.findOne({ sessionId, user: userId });
  return Boolean(
    session &&
      session.tokenHash === hashToken(token) &&
      session.user.toString() === userId &&
      !session.revokedAt &&
      session.expiresAt.getTime() > Date.now() &&
      securityVersion === session.securityVersion
  );
};

export const touchAuthSession = async (sessionId: string): Promise<void> => {
  if (isInMemoryMode()) {
    const session = memorySessions.get(sessionId);
    if (session) session.lastActiveAt = new Date();
    return;
  }
  await AuthSession.updateOne({ sessionId }, { $set: { lastActiveAt: new Date() } });
};

export const rotateAuthSession = async (
  user: IUser,
  sessionId: string
): Promise<string> => {
  const token = jwt.sign(
    {
      id: user._id,
      role: user.role,
      email: user.email,
      jti: sessionId,
      securityVersion: user.securityVersion || 0,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'] }
  );
  if (isInMemoryMode()) {
    const session = memorySessions.get(sessionId);
    if (!session) throw new Error('Session not found.');
    session.tokenHash = hashToken(token);
    session.securityVersion = user.securityVersion || 0;
  } else {
    const result = await AuthSession.updateOne(
      { sessionId, user: user._id },
      {
        $set: {
          tokenHash: hashToken(token),
          securityVersion: user.securityVersion || 0,
          lastActiveAt: new Date(),
        },
      }
    );
    if (result.matchedCount !== 1) throw new Error('Session not found.');
  }
  return token;
};

export const listAuthSessions = async (
  userId: string,
  currentSessionId: string
): Promise<SessionDTO[]> => {
  const sessions = isInMemoryMode()
    ? [...memorySessions.values()].filter(
        (item) => item.user.toString() === userId && !item.revokedAt && item.expiresAt > new Date()
      )
    : await AuthSession.find({
        user: userId,
        revokedAt: { $exists: false },
        expiresAt: { $gt: new Date() },
      }).sort({ lastActiveAt: -1 }).lean();
  return sessions.map((session) => ({
    id: session.sessionId,
    deviceLabel: session.deviceLabel,
    platformType: session.platformType,
    ipAddress: session.ipAddress,
    lastActive: session.lastActiveAt.toISOString(),
    isCurrent: session.sessionId === currentSessionId,
  }));
};

export const revokeAuthSession = async (
  userId: string,
  sessionId: string,
  currentSessionId: string
): Promise<void> => {
  if (sessionId === currentSessionId) throw new Error('The current session cannot be revoked here.');
  if (isInMemoryMode()) {
    const session = memorySessions.get(sessionId);
    if (!session || session.user.toString() !== userId) throw new Error('Session not found.');
    session.revokedAt = new Date();
    return;
  }
  const result = await AuthSession.updateOne(
    { sessionId, user: userId, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } }
  );
  if (result.matchedCount !== 1) throw new Error('Session not found.');
};

export const revokeCurrentAuthSession = async (
  userId: string,
  sessionId: string
): Promise<void> => {
  if (isInMemoryMode()) {
    const session = memorySessions.get(sessionId);
    if (!session || session.user.toString() !== userId) throw new Error('Session not found.');
    session.revokedAt = new Date();
    return;
  }
  const result = await AuthSession.updateOne(
    { sessionId, user: userId, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } }
  );
  if (result.matchedCount !== 1) throw new Error('Session not found.');
};

export const revokeOtherAuthSessions = async (
  userId: string,
  currentSessionId: string
): Promise<number> => {
  if (isInMemoryMode()) {
    let count = 0;
    for (const session of memorySessions.values()) {
      if (
        session.user.toString() === userId &&
        session.sessionId !== currentSessionId &&
        !session.revokedAt
      ) {
        session.revokedAt = new Date();
        count += 1;
      }
    }
    return count;
  }
  const result = await AuthSession.updateMany(
    { user: userId, sessionId: { $ne: currentSessionId }, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } }
  );
  return result.modifiedCount;
};

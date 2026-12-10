import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import { randomBytes } from 'node:crypto';
import { Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import { isInMemoryMode } from '../config/db';
import {
  findMemoryUserById,
  sanitizeMemoryUser,
  updateMemoryUser,
} from '../config/memoryStore';
import { User } from '../models/User';
import {
  listAuthSessions,
  rotateAuthSession,
  revokeAuthSession,
  revokeOtherAuthSessions,
} from '../services/authSessionService';
import { extractRequestIp, recordAuditEvent } from '../services/auditService';
import {
  buildTotpUri,
  decryptTwoFactorSecret,
  encryptTwoFactorSecret,
  generateTotpSecret,
  verifyTotp,
} from '../services/twoFactorService';

const requireAdmin = (req: AuthRequest, res: Response): boolean => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return false;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({ success: false, message: 'Admin access required.' });
    return false;
  }
  return true;
};

const getSecurityUser = async (req: AuthRequest) => {
  if (isInMemoryMode()) return findMemoryUserById(req.user!._id.toString());
  return User.findById(req.user!._id).select(
    '+twoFactorSecretEncrypted +twoFactorSecretIv +twoFactorSecretTag +pendingTwoFactorSecretEncrypted +pendingTwoFactorSecretIv +pendingTwoFactorSecretTag +recoveryCodeHashes'
  );
};

const audit = (req: AuthRequest, action: string, details: Record<string, unknown>) => {
  if (!req.user) return;
  void recordAuditEvent({
    action,
    category: 'security',
    actorId: req.user._id,
    actorName: req.user.name,
    actorRole: req.user.role,
    targetType: 'admin_security',
    targetId: req.user._id.toString(),
    targetLabel: req.user.email,
    details,
    ipAddress: extractRequestIp(req),
  });
};

const sanitizeProfile = (user: any) => ({
  _id: String(user._id),
  name: user.name,
  email: user.email,
  avatar: user.avatar,
  timezone: user.timezone || 'UTC',
  adminDigestPreferences: {
    highPriorityTickets: user.adminDigestPreferences?.highPriorityTickets ?? true,
    moderationFlags: user.adminDigestPreferences?.moderationFlags ?? true,
    systemWarnings: user.adminDigestPreferences?.systemWarnings ?? true,
  },
  twoFactorEnabled: Boolean(user.twoFactorEnabled),
});

export const getAdminSecurity = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireAdmin(req, res) || !req.sessionId) return;
  try {
    const user = await getSecurityUser(req);
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }
    const sessions = await listAuthSessions(req.user!._id.toString(), req.sessionId);
    res.status(200).json({
      success: true,
      profile: sanitizeProfile(user),
      sessions,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Unable to load security settings.' });
  }
};

export const updateAdminProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireAdmin(req, res)) return;
  try {
    const { name, timezone, avatar, adminDigestPreferences } = req.body;
    if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2)) {
      res.status(400).json({ success: false, message: 'Name must be at least 2 characters.' });
      return;
    }
    if (timezone !== undefined && typeof timezone !== 'string') {
      res.status(400).json({ success: false, message: 'Timezone must be a string.' });
      return;
    }
    if (
      avatar !== undefined &&
      (typeof avatar !== 'string' ||
        (!avatar.startsWith('data:image/png;base64,') &&
          !avatar.startsWith('data:image/jpeg;base64,') &&
          !avatar.startsWith('data:image/webp;base64,')) ||
        avatar.length > 2_800_000)
    ) {
      res.status(400).json({ success: false, message: 'Avatar must be a PNG, JPG, or WebP image under 2MB.' });
      return;
    }
    if (
      adminDigestPreferences !== undefined &&
      (!adminDigestPreferences ||
        typeof adminDigestPreferences !== 'object' ||
        ['highPriorityTickets', 'moderationFlags', 'systemWarnings'].some(
          (key) => typeof adminDigestPreferences[key] !== 'boolean'
        ))
    ) {
      res.status(400).json({ success: false, message: 'Invalid notification preferences.' });
      return;
    }

    const updates: Record<string, unknown> = {};
    if (name !== undefined) updates.name = name.trim();
    if (timezone !== undefined) updates.timezone = timezone.trim();
    if (avatar !== undefined) updates.avatar = avatar;
    if (adminDigestPreferences !== undefined) {
      updates.adminDigestPreferences = adminDigestPreferences;
    }

    let user: any;
    if (isInMemoryMode()) {
      user = updateMemoryUser(req.user!._id.toString(), updates);
    } else {
      user = await User.findById(req.user!._id);
      if (!user) {
        res.status(404).json({ success: false, message: 'User not found.' });
        return;
      }
      Object.assign(user, updates);
      await user.save();
    }
    audit(req, 'ADMIN_PROFILE_UPDATED', {
      fields: Object.keys(updates),
    });
    res.status(200).json({ success: true, profile: sanitizeProfile(user) });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Unable to update profile.' });
  }
};

export const changeAdminPassword = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireAdmin(req, res) || !req.sessionId) return;
  try {
    const { currentPassword, newPassword } = req.body;
    if (
      typeof currentPassword !== 'string' ||
      typeof newPassword !== 'string' ||
      newPassword.length < 12 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/\d/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      res.status(400).json({
        success: false,
        message:
          'New password must be at least 12 characters and include uppercase, lowercase, number, and symbol.',
      });
      return;
    }

    const user = await getSecurityUser(req);
    if (!user || !(await bcrypt.compare(currentPassword, user.password || ''))) {
      res.status(401).json({ success: false, message: 'Current password is incorrect.' });
      return;
    }
    user.password = await bcrypt.hash(newPassword, 12);
    user.securityVersion = (user.securityVersion || 0) + 1;
    if (isInMemoryMode()) {
      updateMemoryUser(user._id.toString(), {
        password: user.password,
        securityVersion: user.securityVersion,
      });
    } else {
      await (user as any).save();
    }
    const revoked = await revokeOtherAuthSessions(req.user!._id.toString(), req.sessionId);
    const token = await rotateAuthSession(user as any, req.sessionId);
    audit(req, 'ADMIN_PASSWORD_CHANGED', { revokedSessions: revoked });
    res.status(200).json({ success: true, revokedSessions: revoked, token });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Unable to change password.' });
  }
};

export const beginTwoFactorSetup = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireAdmin(req, res)) return;
  try {
    const { password, code } = req.body;
    const user = await getSecurityUser(req);
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }
    if (user.twoFactorEnabled) {
      if (!user.twoFactorSecretEncrypted || !user.twoFactorSecretIv || !user.twoFactorSecretTag) {
        res.status(400).json({ success: false, message: 'Existing 2FA configuration is incomplete.' });
        return;
      }
      if (!(await bcrypt.compare(String(password || ''), user.password || ''))) {
        res.status(401).json({ success: false, message: 'Password is incorrect.' });
        return;
      }
      const existingSecret = decryptTwoFactorSecret(
        user.twoFactorSecretEncrypted,
        user.twoFactorSecretIv,
        user.twoFactorSecretTag
      );
      if (typeof code !== 'string' || !verifyTotp(existingSecret, code)) {
        res.status(400).json({ success: false, message: 'Invalid existing authenticator code.' });
        return;
      }
    }

    const secret = generateTotpSecret();
    const encrypted = encryptTwoFactorSecret(secret);
    user.pendingTwoFactorSecretEncrypted = encrypted.encrypted;
    user.pendingTwoFactorSecretIv = encrypted.iv;
    user.pendingTwoFactorSecretTag = encrypted.tag;
    if (isInMemoryMode()) {
      updateMemoryUser(user._id.toString(), {
        pendingTwoFactorSecretEncrypted: encrypted.encrypted,
        pendingTwoFactorSecretIv: encrypted.iv,
        pendingTwoFactorSecretTag: encrypted.tag,
      });
    } else {
      await (user as any).save();
    }
    const uri = buildTotpUri(secret, user.email);
    const qrDataUrl = await QRCode.toDataURL(uri, { width: 256, margin: 1 });
    audit(req, 'ADMIN_2FA_SETUP_STARTED', {});
    res.status(200).json({
      success: true,
      setup: {
        secret,
        uri,
        qrDataUrl,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Unable to start 2FA setup.' });
  }
};

const generateRecoveryCodes = (): string[] =>
  Array.from({ length: 10 }, () =>
    Array.from({ length: 4 }, () => randomBytes(2).toString('hex').toUpperCase()).join('-')
  );

export const verifyTwoFactorSetup = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireAdmin(req, res) || !req.sessionId) return;
  try {
    const { code } = req.body;
    if (typeof code !== 'string') {
      res.status(400).json({ success: false, message: 'A 6-digit verification code is required.' });
      return;
    }
    const user = await getSecurityUser(req);
    if (
      !user?.pendingTwoFactorSecretEncrypted ||
      !user.pendingTwoFactorSecretIv ||
      !user.pendingTwoFactorSecretTag
    ) {
      res.status(400).json({ success: false, message: 'Start two-factor setup before verification.' });
      return;
    }
    const secret = decryptTwoFactorSecret(
      user.pendingTwoFactorSecretEncrypted,
      user.pendingTwoFactorSecretIv,
      user.pendingTwoFactorSecretTag
    );
    if (!verifyTotp(secret, code)) {
      res.status(400).json({ success: false, message: 'Invalid authenticator code.' });
      return;
    }
    const recoveryCodes = generateRecoveryCodes();
    const recoveryCodeHashes = await Promise.all(recoveryCodes.map((value) => bcrypt.hash(value, 12)));
    user.twoFactorSecretEncrypted = user.pendingTwoFactorSecretEncrypted;
    user.twoFactorSecretIv = user.pendingTwoFactorSecretIv;
    user.twoFactorSecretTag = user.pendingTwoFactorSecretTag;
    user.pendingTwoFactorSecretEncrypted = undefined;
    user.pendingTwoFactorSecretIv = undefined;
    user.pendingTwoFactorSecretTag = undefined;
    user.twoFactorEnabled = true;
    user.recoveryCodeHashes = recoveryCodeHashes;
    user.securityVersion = (user.securityVersion || 0) + 1;
    if (isInMemoryMode()) {
      updateMemoryUser(user._id.toString(), {
        twoFactorSecretEncrypted: user.twoFactorSecretEncrypted,
        twoFactorSecretIv: user.twoFactorSecretIv,
        twoFactorSecretTag: user.twoFactorSecretTag,
        pendingTwoFactorSecretEncrypted: undefined,
        pendingTwoFactorSecretIv: undefined,
        pendingTwoFactorSecretTag: undefined,
        twoFactorEnabled: true,
        recoveryCodeHashes,
        securityVersion: user.securityVersion,
      });
    } else {
      await (user as any).save();
    }
    const revoked = await revokeOtherAuthSessions(req.user!._id.toString(), req.sessionId);
    const token = await rotateAuthSession(user as any, req.sessionId);
    audit(req, 'ADMIN_2FA_ENABLED', { recoveryCodesIssued: recoveryCodes.length, revokedSessions: revoked });
    res.status(200).json({ success: true, recoveryCodes, token });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Unable to enable 2FA.' });
  }
};

export const disableTwoFactor = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireAdmin(req, res) || !req.sessionId) return;
  try {
    const { password, code } = req.body;
    const user = await getSecurityUser(req);
    if (!user || !(await bcrypt.compare(String(password || ''), user.password || ''))) {
      res.status(401).json({ success: false, message: 'Password is incorrect.' });
      return;
    }
    if (!user.twoFactorEnabled || !user.twoFactorSecretEncrypted || !user.twoFactorSecretIv || !user.twoFactorSecretTag) {
      res.status(400).json({ success: false, message: 'Two-factor authentication is not enabled.' });
      return;
    }
    const secret = decryptTwoFactorSecret(
      user.twoFactorSecretEncrypted,
      user.twoFactorSecretIv,
      user.twoFactorSecretTag
    );
    if (typeof code !== 'string' || !verifyTotp(secret, code)) {
      res.status(400).json({ success: false, message: 'Invalid authenticator code.' });
      return;
    }
    user.twoFactorEnabled = false;
    user.twoFactorSecretEncrypted = undefined;
    user.twoFactorSecretIv = undefined;
    user.twoFactorSecretTag = undefined;
    user.recoveryCodeHashes = [];
    user.securityVersion = (user.securityVersion || 0) + 1;
    if (isInMemoryMode()) {
      updateMemoryUser(user._id.toString(), {
        twoFactorEnabled: false,
        twoFactorSecretEncrypted: undefined,
        twoFactorSecretIv: undefined,
        twoFactorSecretTag: undefined,
        recoveryCodeHashes: [],
        securityVersion: user.securityVersion,
      });
    } else {
      await (user as any).save();
    }
    const revoked = await revokeOtherAuthSessions(req.user!._id.toString(), req.sessionId);
    const token = await rotateAuthSession(user as any, req.sessionId);
    audit(req, 'ADMIN_2FA_DISABLED', { revokedSessions: revoked });
    res.status(200).json({ success: true, revokedSessions: revoked, token });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Unable to disable 2FA.' });
  }
};

export const revokeAdminSession = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireAdmin(req, res) || !req.sessionId) return;
  try {
    await revokeAuthSession(req.user!._id.toString(), String(req.params.id), req.sessionId);
    audit(req, 'ADMIN_SESSION_REVOKED', { sessionId: String(req.params.id) });
    res.status(200).json({ success: true });
  } catch (error: any) {
    res.status(error.message === 'Session not found.' ? 404 : 400).json({
      success: false,
      message: error.message || 'Unable to revoke session.',
    });
  }
};

export const revokeOtherAdminSessions = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireAdmin(req, res) || !req.sessionId) return;
  try {
    const revoked = await revokeOtherAuthSessions(req.user!._id.toString(), req.sessionId);
    audit(req, 'ADMIN_SESSIONS_REVOKED', { revokedSessions: revoked });
    res.status(200).json({ success: true, revokedSessions: revoked });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Unable to revoke sessions.' });
  }
};

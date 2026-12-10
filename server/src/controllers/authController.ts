import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { User, IUser, UserRole } from '../models/User';
import { CreditTransaction } from '../models/CreditTransaction';
import { isInMemoryMode } from '../config/db';
import {
  createMemoryUser,
  findMemoryUserByEmail,
  sanitizeMemoryUser,
} from '../config/memoryStore';
import { AuthRequest } from '../middleware/authMiddleware';
import { getEffectivePlatformSettings } from '../services/settingsService';
import {
  createAuthSession,
  getSessionRequestInfo,
  revokeCurrentAuthSession,
} from '../services/authSessionService';
import { decryptTwoFactorSecret, verifyTotp } from '../services/twoFactorService';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_REGISTER_ROLES: UserRole[] = ['learner', 'mentor', 'learner_mentor'];
const recoveryCodeLocks = new Map<string, Promise<void>>();

const consumeRecoveryCode = async (
  user: IUser | ReturnType<typeof findMemoryUserByEmail>,
  code: string
): Promise<boolean> => {
  const userId = String(user?._id);
  const previous = recoveryCodeLocks.get(userId) || Promise.resolve();
  let consumed = false;
  const operation = previous.catch(() => undefined).then(async () => {
    const hashes = user?.recoveryCodeHashes || [];
    let matchedHash = '';
    for (const hash of hashes) {
      if (await bcrypt.compare(code, hash)) {
        matchedHash = hash;
        break;
      }
    }
    if (!matchedHash) return;

    if (isInMemoryMode()) {
      const memoryUser = findMemoryUserByEmail(user!.email);
      if (!memoryUser) return;
      const index = memoryUser.recoveryCodeHashes?.indexOf(matchedHash) ?? -1;
      if (index < 0) return;
      memoryUser.recoveryCodeHashes?.splice(index, 1);
      consumed = true;
      return;
    }

    const result = await User.updateOne(
      { _id: user!._id, recoveryCodeHashes: matchedHash },
      { $pull: { recoveryCodeHashes: matchedHash } }
    );
    consumed = result.modifiedCount === 1;
  });
  recoveryCodeLocks.set(userId, operation);
  try {
    await operation;
  } finally {
    if (recoveryCodeLocks.get(userId) === operation) recoveryCodeLocks.delete(userId);
  }
  return consumed;
};

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, role, skillsOffered, skillsWanted } = req.body;

    // 1. Validate name
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({
        success: false,
        message: 'Name is required and must be at least 2 characters long.',
      });
      return;
    }

    // 2. Validate email
    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      res.status(400).json({
        success: false,
        message: 'A valid email address is required.',
      });
      return;
    }

    // 3. Validate password
    if (!password || typeof password !== 'string' || password.length < 6) {
      res.status(400).json({
        success: false,
        message: 'Password is required and must be at least 6 characters long.',
      });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    // 4. Role validation & Privilege Escalation Prevention
    let assignedRole: UserRole = 'learner_mentor';
    if (role) {
      if (!ALLOWED_REGISTER_ROLES.includes(role)) {
        res.status(400).json({
          success: false,
          message: `Invalid role selected. Allowed registration roles are: ${ALLOWED_REGISTER_ROLES.join(', ')}. Admin accounts must be granted by existing administrators.`,
        });
        return;
      }
      assignedRole = role;
    }

    if (isInMemoryMode()) {
      const existingMemUser = findMemoryUserByEmail(cleanEmail);
      if (existingMemUser) {
        res.status(400).json({ success: false, message: 'An account with this email address already exists.' });
        return;
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);
      const settings = await getEffectivePlatformSettings();
      const welcomeCredits = settings.welcomeCredits;

      const memUser = createMemoryUser({
        name: cleanName,
        email: cleanEmail,
        password: hashedPassword,
        role: assignedRole,
        skillsOffered: Array.isArray(skillsOffered) ? skillsOffered : [],
        skillsWanted: Array.isArray(skillsWanted) ? skillsWanted : [],
        credits: welcomeCredits,
      });

      const { token } = await createAuthSession(
        memUser as unknown as IUser,
        getSessionRequestInfo(req)
      );
      res.status(201).json({
        success: true,
        message: 'Registration successful!',
        token,
        user: sanitizeMemoryUser(memUser),
      });
      return;
    }

    // 5. Check duplicate user
    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      res.status(400).json({ success: false, message: 'An account with this email address already exists.' });
      return;
    }

    // 6. Password Hashing with bcrypt
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const settings = await getEffectivePlatformSettings();
    const welcomeCredits = settings.welcomeCredits;

    // 7. Create User
    const newUser = await User.create({
      name: cleanName,
      email: cleanEmail,
      password: hashedPassword,
      role: assignedRole,
      skillsOffered: Array.isArray(skillsOffered) ? skillsOffered : [],
      skillsWanted: Array.isArray(skillsWanted) ? skillsWanted : [],
      credits: welcomeCredits,
      badges: ['Active Learner'],
    });

    // 8. Record initial welcome bonus transaction when enabled
    if (welcomeCredits > 0) {
      await CreditTransaction.create({
        user: newUser._id,
        amount: welcomeCredits,
        type: 'bonus',
        description: 'Welcome bonus learning credits',
      });
    }

    const { token } = await createAuthSession(newUser, getSessionRequestInfo(req));
    const userSafe = newUser.toObject();
    delete userSafe.password;

    res.status(201).json({
      success: true,
      message: 'Registration successful!',
      token,
      user: userSafe,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Server error during registration.' });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password, twoFactorCode } = req.body;

    // 1. Validate inputs
    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
      return;
    }

    if (!password || typeof password !== 'string') {
      res.status(400).json({ success: false, message: 'Please provide your password.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();

    if (isInMemoryMode()) {
      const memUser = findMemoryUserByEmail(cleanEmail);
      if (!memUser) {
        res.status(401).json({ success: false, message: 'Invalid email or password.' });
        return;
      }

      if (memUser.status === 'inactive') {
        res.status(403).json({ success: false, message: 'Your account has been deactivated. Please contact support.' });
        return;
      }

      const isMatch = await bcrypt.compare(password, memUser.password || '');
      if (!isMatch) {
        res.status(401).json({ success: false, message: 'Invalid email or password.' });
        return;
      }

      if (memUser.twoFactorEnabled) {
        if (typeof twoFactorCode !== 'string') {
          res.status(403).json({
            success: false,
            code: 'TWO_FACTOR_REQUIRED',
            message: 'A two-factor code is required.',
          });
          return;
        }
        const secret = memUser.twoFactorSecretEncrypted
          ? decryptTwoFactorSecret(
              memUser.twoFactorSecretEncrypted,
              memUser.twoFactorSecretIv || '',
              memUser.twoFactorSecretTag || ''
            )
          : '';
        let valid = secret ? verifyTotp(secret, twoFactorCode) : false;
        if (!valid) {
          valid = await consumeRecoveryCode(memUser as unknown as IUser, twoFactorCode);
        }
        if (!valid) {
          res.status(401).json({ success: false, message: 'Invalid two-factor code or recovery code.' });
          return;
        }
      }

      const { token } = await createAuthSession(
        memUser as unknown as IUser,
        getSessionRequestInfo(req)
      );
      res.status(200).json({
        success: true,
        message: 'Login successful!',
        token,
        user: sanitizeMemoryUser(memUser),
      });
      return;
    }

    // 2. Locate user
    const user = await User.findOne({ email: cleanEmail }).select(
      '+twoFactorSecretEncrypted +twoFactorSecretIv +twoFactorSecretTag +recoveryCodeHashes'
    );
    if (!user) {
      res.status(401).json({ success: false, message: 'Invalid email or password.' });
      return;
    }

    // 3. Status check
    if (user.status === 'inactive') {
      res.status(403).json({ success: false, message: 'Your account has been deactivated. Please contact support.' });
      return;
    }

    // 4. Verify password hash
    const isMatch = await bcrypt.compare(password, user.password || '');
    if (!isMatch) {
      res.status(401).json({ success: false, message: 'Invalid email or password.' });
      return;
    }

    if (user.twoFactorEnabled) {
      if (typeof twoFactorCode !== 'string') {
        res.status(403).json({
          success: false,
          code: 'TWO_FACTOR_REQUIRED',
          message: 'A two-factor code is required.',
        });
        return;
      }
      const secret = user.twoFactorSecretEncrypted
        ? decryptTwoFactorSecret(
            user.twoFactorSecretEncrypted,
            user.twoFactorSecretIv || '',
            user.twoFactorSecretTag || ''
          )
        : '';
      let valid = secret ? verifyTotp(secret, twoFactorCode) : false;
      if (!valid) {
        valid = await consumeRecoveryCode(user, twoFactorCode);
      }
      if (!valid) {
        res.status(401).json({ success: false, message: 'Invalid two-factor code or recovery code.' });
        return;
      }
    }

    // 5. Generate secure JWT token and persisted session
    const { token } = await createAuthSession(user, getSessionRequestInfo(req));
    const userSafe = user.toObject();
    delete userSafe.password;
    delete userSafe.twoFactorSecretEncrypted;
    delete userSafe.twoFactorSecretIv;
    delete userSafe.twoFactorSecretTag;
    delete userSafe.recoveryCodeHashes;

    res.status(200).json({
      success: true,
      message: 'Login successful!',
      token,
      user: userSafe,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Server error during login.' });
  }
};

export const getMe = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Not authenticated.' });
    return;
  }

  res.status(200).json({
    success: true,
    user: req.user,
  });
};

export const logout = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user || !req.sessionId) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }
  try {
    await revokeCurrentAuthSession(req.user._id.toString(), req.sessionId);
    res.status(200).json({ success: true });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Unable to revoke session.' });
  }
};

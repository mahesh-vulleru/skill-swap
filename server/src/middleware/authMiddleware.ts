import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import { isInMemoryMode } from '../config/db';
import { findMemoryUserById, sanitizeMemoryUser } from '../config/memoryStore';
import { User, IUser, UserRole } from '../models/User';
import { validateAuthSession, touchAuthSession } from '../services/authSessionService';

export interface AuthRequest extends Request {
  user?: IUser;
  sessionId?: string;
}

const resolveUserFromHeader = async (authHeader?: string): Promise<IUser | null> => {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.split(' ')[1];
  if (!token || token.trim() === '') {
    return null;
  }

  const decoded = jwt.verify(token, config.jwtSecret) as {
    id: string;
    role: string;
    jti?: string;
    securityVersion?: number;
  };
  if (isInMemoryMode()) {
    const memUser = findMemoryUserById(decoded.id);
    if (!memUser || memUser.status === 'inactive') {
      return null;
    }
    if (
      !decoded.jti ||
      !(await validateAuthSession(
        decoded.jti,
        token,
        decoded.id,
        decoded.securityVersion || 0
      ))
    ) {
      return null;
    }
    return sanitizeMemoryUser(memUser) as unknown as IUser;
  }

  const user = await User.findById(decoded.id).select('-password');
  if (!user || user.status === 'inactive') {
    return null;
  }

  if (
    !decoded.jti ||
    !(await validateAuthSession(
      decoded.jti,
      token,
      decoded.id,
      decoded.securityVersion || 0
    ))
  ) {
    return null;
  }

  return user;
};
export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ success: false, message: 'Authentication required. No token provided.' });
      return;
    }

    const token = authHeader.split(' ')[1];
    if (!token || token.trim() === '') {
      res.status(401).json({ success: false, message: 'Authentication token is empty.' });
      return;
    }

    const decoded = jwt.verify(token, config.jwtSecret) as {
      id: string;
      role: string;
      jti?: string;
      securityVersion?: number;
    };

    let user: IUser | null = null;
    if (isInMemoryMode()) {
      const memUser = findMemoryUserById(decoded.id);
      user = memUser ? (sanitizeMemoryUser(memUser) as unknown as IUser) : null;
    } else {
      user = await User.findById(decoded.id).select('-password');
    }

    if (!user) {
      res.status(401).json({ success: false, message: 'User not found or token revoked.' });
      return;
    }

    if (user.status === 'inactive') {
      res.status(403).json({ success: false, message: 'Your account has been deactivated. Please contact support.' });
      return;
    }

    if (
      !decoded.jti ||
      !(await validateAuthSession(
        decoded.jti,
        token,
        decoded.id,
        decoded.securityVersion || 0
      ))
    ) {
      res.status(401).json({ success: false, message: 'Session is no longer active.', code: 'SESSION_REVOKED' });
      return;
    }

    req.user = user;
    req.sessionId = decoded.jti;
    await touchAuthSession(decoded.jti);
    next();
  } catch (error: any) {
    if (error.name === 'TokenExpiredError') {
      res.status(401).json({ success: false, message: 'Token has expired. Please log in again.', code: 'TOKEN_EXPIRED' });
      return;
    }
    if (error.name === 'JsonWebTokenError') {
      res.status(401).json({ success: false, message: 'Invalid authentication token.', code: 'TOKEN_INVALID' });
      return;
    }
    res.status(401).json({ success: false, message: 'Authentication failed.' });
  }
};
export const optionalAuthenticate = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await resolveUserFromHeader(req.headers.authorization);
    if (user) {
      req.user = user;
      const decoded = jwt.verify(tokenFromHeader(req.headers.authorization), config.jwtSecret) as {
        jti?: string;
      };
      req.sessionId = decoded.jti;
      if (decoded.jti) await touchAuthSession(decoded.jti);
    }
  } catch {
    // Non-blocking: invalid or expired tokens fall back to anonymous matching
    req.user = undefined;
  }
  next();
};

const tokenFromHeader = (authHeader?: string): string => {
  if (!authHeader?.startsWith('Bearer ')) return '';
  return authHeader.split(' ')[1] || '';
};

export const requireRole = (allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: `Access denied. This action requires one of the following roles: [${allowedRoles.join(', ')}]. Current role: '${req.user.role}'.`,
        code: 'FORBIDDEN_ROLE',
      });
      return;
    }

    next();
  };
};

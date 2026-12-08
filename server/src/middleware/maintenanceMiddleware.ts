import { NextFunction, Response } from 'express';
import { AuthRequest, optionalAuthenticate } from './authMiddleware';
import {
  PlatformSettingsValues,
  getEffectivePlatformSettings,
} from '../services/settingsService';

const BYPASS_PREFIXES = ['/api/health', '/api/auth/login', '/api/auth/me', '/api/admin'];

export const createMaintenanceMiddleware = (
  loadSettings: () => Promise<PlatformSettingsValues> = getEffectivePlatformSettings
) => {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const path = req.originalUrl || req.url;
      if (BYPASS_PREFIXES.some((prefix) => path.startsWith(prefix))) {
        next();
        return;
      }

      const settings = await loadSettings();
      if (!settings.maintenanceMode) {
        next();
        return;
      }

      await new Promise<void>((resolve) => {
        optionalAuthenticate(req, res, () => resolve());
      });

      if (req.user?.role === 'admin') {
        next();
        return;
      }

      res.status(503).json({
        success: false,
        code: 'MAINTENANCE_MODE',
        message: settings.maintenanceMessage,
      });
    } catch {
      // Non-blocking fallback so transient settings lookup failures do not take down API routes
      next();
    }
  };
};

export const maintenanceMiddleware = createMaintenanceMiddleware();

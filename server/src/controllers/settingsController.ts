import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/authMiddleware';
import { config } from '../config/env';
import {
  DEFAULT_PLATFORM_SETTINGS,
  PlatformSettings,
  SETTINGS_CONSTRAINTS,
} from '../models/PlatformSettings';
import {
  ALLOWED_SETTINGS_FIELDS,
  recordSettingsAuditEvent,
  sanitizeSettingsResponse,
  validateSettingsUpdatePayload,
} from '../services/settingsService';
import { extractRequestIp } from '../services/auditService';

const getRuntimeInfo = () => ({
  jwtExpiresIn: config.jwtExpiresIn,
  environment: config.nodeEnv,
});

export const getPlatformSettingsAdmin = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    if (req.user.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: `Access denied. This action requires one of the following roles: [admin]. Current role: '${req.user.role}'.`,
        code: 'FORBIDDEN_ROLE',
      });
      return;
    }

    let settingsDoc = await PlatformSettings.findOne({ key: 'global' }).populate(
      'updatedBy',
      'name email role'
    );

    if (!settingsDoc) {
      const created = await PlatformSettings.create({ ...DEFAULT_PLATFORM_SETTINGS });
      settingsDoc =
        (await PlatformSettings.findById(created._id).populate('updatedBy', 'name email role')) ||
        created;
    }

    res.status(200).json({
      success: true,
      settings: sanitizeSettingsResponse(settingsDoc),
      runtimeInfo: getRuntimeInfo(),
      constraints: SETTINGS_CONSTRAINTS,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching platform settings.',
    });
  }
};

export const updatePlatformSettingsAdmin = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    if (req.user.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: `Access denied. This action requires one of the following roles: [admin]. Current role: '${req.user.role}'.`,
        code: 'FORBIDDEN_ROLE',
      });
      return;
    }

    const parsed = validateSettingsUpdatePayload(req.body);
    if (!parsed.ok) {
      res.status(400).json({ success: false, message: parsed.message });
      return;
    }

    let settingsDoc = await PlatformSettings.findOne({ key: 'global' });
    if (!settingsDoc) {
      settingsDoc = await PlatformSettings.create({ ...DEFAULT_PLATFORM_SETTINGS });
    }

    const updates = parsed.updates;
    const nextMaintenanceMode =
      updates.maintenanceMode !== undefined
        ? updates.maintenanceMode
        : settingsDoc.maintenanceMode;
    const nextMaintenanceMessage =
      updates.maintenanceMessage !== undefined
        ? updates.maintenanceMessage
        : settingsDoc.maintenanceMessage;

    if (
      nextMaintenanceMode &&
      nextMaintenanceMessage.trim().length < SETTINGS_CONSTRAINTS.maintenanceMessage.minLength
    ) {
      res.status(400).json({
        success: false,
        message: `maintenanceMessage must be at least ${SETTINGS_CONSTRAINTS.maintenanceMessage.minLength} characters when maintenanceMode is enabled.`,
      });
      return;
    }

    const changedFields: Record<string, { previous: unknown; next: unknown }> = {};
    for (const field of ALLOWED_SETTINGS_FIELDS) {
      if (field in updates) {
        const previousVal = (settingsDoc as any)[field];
        const nextVal = (updates as any)[field];
        if (previousVal !== nextVal) {
          changedFields[field] = { previous: previousVal, next: nextVal };
        }
        (settingsDoc as any)[field] = nextVal;
      }
    }

    settingsDoc.updatedBy = req.user._id as mongoose.Types.ObjectId;
    await settingsDoc.save();

    if (Object.keys(changedFields).length > 0) {
      recordSettingsAuditEvent({
        action: 'PLATFORM_SETTINGS_UPDATED',
        actorId: req.user._id.toString(),
        actorName: req.user.name,
        actorRole: req.user.role,
        changedFields,
        ipAddress: extractRequestIp(req),
        timestamp: new Date().toISOString(),
      });
    }

    const populated = await PlatformSettings.findById(settingsDoc._id).populate(
      'updatedBy',
      'name email role'
    );

    res.status(200).json({
      success: true,
      message: 'Platform settings updated successfully.',
      settings: sanitizeSettingsResponse(populated || settingsDoc),
      runtimeInfo: getRuntimeInfo(),
      constraints: SETTINGS_CONSTRAINTS,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error updating platform settings.',
    });
  }
};

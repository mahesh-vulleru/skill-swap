import { Response } from 'express';
import mongoose from 'mongoose';
import { User } from '../models/User';
import { AuditLog } from '../models/AuditLog';
import {
  MODERATION_STATUSES,
  ModerationReport,
  ModerationReportStatus,
} from '../models/ModerationReport';
import {
  DEFAULT_PLATFORM_SETTINGS,
  PlatformSetting,
} from '../models/PlatformSetting';
import { AuthRequest } from '../middleware/authMiddleware';
import { recordAuditLog } from '../services/auditLogService';

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getParamId = (raw: string | string[] | undefined): string =>
  Array.isArray(raw) ? raw[0] : raw || '';

export const getAllUsersAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { search, role, status } = req.query;
    const filter: any = {};

    if (search) {
      const regex = new RegExp(escapeRegex(String(search)), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { location: regex }];
    }

    if (role && role !== 'all') {
      filter.role = role;
    }

    if (status && status !== 'all') {
      filter.status = status;
    }

    const users = await User.find(filter).select('-password').sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: users.length, users });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching users for admin.' });
  }
};

export const updateUserStatusAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = getParamId(req.params.id);
    const { status, role, credits } = req.body;

    const user = await User.findById(id);
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    const before = {
      status: user.status,
      role: user.role,
      credits: user.credits,
    };

    if (status) user.status = status;
    if (role) user.role = role;
    if (credits !== undefined) user.credits = Number(credits);

    await user.save();

    await recordAuditLog({
      actorId: req.user?._id,
      action: 'USER_UPDATED',
      targetType: 'user',
      targetId: String(user._id),
      metadata: {
        email: user.email,
        name: user.name,
        before,
        after: {
          status: user.status,
          role: user.role,
          credits: user.credits,
        },
      },
    });

    const userSafe = user.toObject();
    delete userSafe.password;

    res.status(200).json({ success: true, message: 'User updated successfully!', user: userSafe });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating user.' });
  }
};

export const deleteUserAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = getParamId(req.params.id);
    const deletedUser = await User.findByIdAndDelete(id);
    if (!deletedUser) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    await recordAuditLog({
      actorId: req.user?._id,
      action: 'USER_DELETED',
      targetType: 'user',
      targetId: String(id),
      metadata: {
        email: deletedUser.email,
        name: deletedUser.name,
        role: deletedUser.role,
      },
    });

    res.status(200).json({ success: true, message: 'User deleted successfully.' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error deleting user.' });
  }
};

export const getAuditLogsAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { action, targetType, search, page, limit } = req.query;
    const filter: Record<string, any> = {};

    if (action && action !== 'all') {
      filter.action = String(action).trim();
    }

    if (targetType && targetType !== 'all') {
      filter.targetType = String(targetType).trim();
    }

    if (typeof search === 'string' && search.trim().length > 0) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      const matchingActors = await User.find({
        $or: [{ name: regex }, { email: regex }],
      }).select('_id');
      const actorIds = matchingActors.map((u) => u._id);

      filter.$or = [
        { action: regex },
        { targetType: regex },
        { targetId: regex },
        ...(actorIds.length > 0 ? [{ actor: { $in: actorIds } }] : []),
      ];
    }

    const parsedPage = Math.max(1, parseInt(String(page || '1'), 10) || 1);
    const parsedLimit = Math.min(100, Math.max(1, parseInt(String(limit || '50'), 10) || 50));
    const skip = (parsedPage - 1) * parsedLimit;

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('actor', 'name email role avatar')
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(parsedLimit),
      AuditLog.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      count: logs.length,
      total,
      page: parsedPage,
      totalPages: Math.max(1, Math.ceil(total / parsedLimit)),
      logs,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching audit logs.' });
  }
};

export const getModerationReportsAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, search } = req.query;
    const filter: Record<string, any> = {};

    if (status && status !== 'all') {
      if (
        typeof status !== 'string' ||
        !MODERATION_STATUSES.includes(status as ModerationReportStatus)
      ) {
        res.status(400).json({
          success: false,
          message: `Invalid status filter. Must be one of: ${MODERATION_STATUSES.join(', ')}, all.`,
        });
        return;
      }
      filter.status = status;
    }

    if (typeof search === 'string' && search.trim().length > 0) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      const matchingUsers = await User.find({
        $or: [{ name: regex }, { email: regex }],
      }).select('_id');
      const userIds = matchingUsers.map((u) => u._id);

      filter.$or = [
        { reason: regex },
        { resolutionNotes: regex },
        ...(userIds.length > 0
          ? [{ reporter: { $in: userIds } }, { reportedUser: { $in: userIds } }]
          : []),
      ];
    }

    const [reports, groupedCounts] = await Promise.all([
      ModerationReport.find(filter)
        .populate('reporter', 'name email avatar role')
        .populate('reportedUser', 'name email avatar role status')
        .populate('reviewedBy', 'name email role')
        .sort({ createdAt: -1 }),
      ModerationReport.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);

    const countsByStatus: Record<ModerationReportStatus | 'total', number> = {
      pending: 0,
      resolved: 0,
      dismissed: 0,
      total: 0,
    };

    for (const entry of groupedCounts) {
      if (entry._id && entry._id in countsByStatus) {
        countsByStatus[entry._id as ModerationReportStatus] = entry.count;
        countsByStatus.total += entry.count;
      }
    }

    res.status(200).json({
      success: true,
      count: reports.length,
      countsByStatus,
      reports,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching moderation reports.',
    });
  }
};

export const resolveModerationReportAdmin = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const id = getParamId(req.params.id);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid moderation report ID.' });
      return;
    }

    const { status, resolutionNotes } = req.body || {};
    if (status !== 'resolved' && status !== 'dismissed') {
      res.status(400).json({
        success: false,
        message: "Status must be 'resolved' or 'dismissed'.",
      });
      return;
    }

    if (resolutionNotes !== undefined && typeof resolutionNotes !== 'string') {
      res.status(400).json({ success: false, message: 'resolutionNotes must be a string.' });
      return;
    }

    const cleanNotes = typeof resolutionNotes === 'string' ? resolutionNotes.trim() : '';
    if (cleanNotes.length === 0) {
      res.status(400).json({
        success: false,
        message: 'Resolution notes are required when resolving or dismissing a report.',
      });
      return;
    }
    if (cleanNotes.length > 1000) {
      res.status(400).json({
        success: false,
        message: 'Resolution notes cannot exceed 1000 characters.',
      });
      return;
    }

    const report = await ModerationReport.findById(id);
    if (!report) {
      res.status(404).json({ success: false, message: 'Moderation report not found.' });
      return;
    }

    if (report.status === 'resolved' || report.status === 'dismissed') {
      res.status(400).json({
        success: false,
        message: `Moderation report is already ${report.status} and cannot be modified.`,
      });
      return;
    }

    report.status = status;
    report.resolutionNotes = cleanNotes;
    report.reviewedBy = req.user?._id as mongoose.Types.ObjectId;
    report.resolvedAt = new Date();
    await report.save();

    await recordAuditLog({
      actorId: req.user?._id,
      action:
        status === 'resolved' ? 'MODERATION_REPORT_RESOLVED' : 'MODERATION_REPORT_DISMISSED',
      targetType: 'moderation_report',
      targetId: String(report._id),
      metadata: {
        reporter: String(report.reporter),
        reportedUser: String(report.reportedUser),
        reason: report.reason,
        status,
        resolutionNotes: cleanNotes,
      },
    });

    const populated = await ModerationReport.findById(report._id)
      .populate('reporter', 'name email avatar role')
      .populate('reportedUser', 'name email avatar role status')
      .populate('reviewedBy', 'name email role');

    res.status(200).json({
      success: true,
      message: `Moderation report ${status} successfully!`,
      report: populated || report,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error resolving moderation report.',
    });
  }
};

const ensureDefaultPlatformSettings = async () => {
  await Promise.all(
    DEFAULT_PLATFORM_SETTINGS.map((def) =>
      PlatformSetting.findOneAndUpdate(
        { key: def.key },
        {
          $setOnInsert: {
            key: def.key,
            value: def.value,
            description: def.description,
            updatedAt: new Date(),
          },
        },
        { upsert: true }
      )
    )
  );
};

export const getPlatformSettingsAdmin = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    await ensureDefaultPlatformSettings();
    const settings = await PlatformSetting.find()
      .populate('updatedBy', 'name email role')
      .sort({ key: 1 });

    res.status(200).json({
      success: true,
      count: settings.length,
      settings,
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
    const body = req.body || {};
    const updates: Array<{ key: string; value: unknown; description?: string }> = Array.isArray(
      body.settings
    )
      ? body.settings
      : typeof body.key === 'string'
      ? [{ key: body.key, value: body.value, description: body.description }]
      : [];

    if (updates.length === 0) {
      res.status(400).json({
        success: false,
        message: 'Provide either { key, value } or { settings: [...] } to update.',
      });
      return;
    }

    const numericNonNegativeKeys = new Set([
      'welcomeCredits',
      'sessionMentorCredits',
      'reviewBonusCredits',
      'maxSessionDurationMinutes',
    ]);

    for (const item of updates) {
      if (!item || typeof item.key !== 'string' || item.key.trim().length === 0) {
        res.status(400).json({ success: false, message: 'Each setting must have a non-empty key.' });
        return;
      }
      if (item.value === undefined) {
        res.status(400).json({
          success: false,
          message: `Setting '${item.key}' must include a value.`,
        });
        return;
      }
      if (numericNonNegativeKeys.has(item.key.trim())) {
        const num = Number(item.value);
        if (!Number.isFinite(num) || num < 0) {
          res.status(400).json({
            success: false,
            message: `Setting '${item.key}' must be a non-negative number.`,
          });
          return;
        }
      }
      if (item.key.trim() === 'maintenanceMode' && typeof item.value !== 'boolean') {
        res.status(400).json({
          success: false,
          message: "Setting 'maintenanceMode' must be a boolean.",
        });
        return;
      }
    }

    const changes: Array<{ key: string; before: unknown; after: unknown }> = [];
    const now = new Date();

    for (const item of updates) {
      const cleanKey = item.key.trim();
      const normalizedValue = numericNonNegativeKeys.has(cleanKey)
        ? Number(item.value)
        : item.value;

      const existing = await PlatformSetting.findOne({ key: cleanKey });
      const beforeVal = existing ? existing.value : undefined;

      await PlatformSetting.findOneAndUpdate(
        { key: cleanKey },
        {
          $set: {
            value: normalizedValue,
            ...(typeof item.description === 'string' ? { description: item.description.trim() } : {}),
            updatedBy: req.user?._id,
            updatedAt: now,
          },
        },
        { upsert: true, new: true }
      );

      changes.push({
        key: cleanKey,
        before: beforeVal,
        after: normalizedValue,
      });
    }

    await recordAuditLog({
      actorId: req.user?._id,
      action: 'PLATFORM_SETTINGS_UPDATED',
      targetType: 'platform_setting',
      targetId: changes.map((c) => c.key).join(','),
      metadata: { changes },
    });

    const settings = await PlatformSetting.find()
      .populate('updatedBy', 'name email role')
      .sort({ key: 1 });

    res.status(200).json({
      success: true,
      message: 'Platform settings updated successfully!',
      count: settings.length,
      settings,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error updating platform settings.',
    });
  }
};


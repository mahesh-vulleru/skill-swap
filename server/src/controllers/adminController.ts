import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/authMiddleware';
import { User } from '../models/User';
import {
  MODERATION_STATUSES,
  ModerationReport,
  ModerationStatus,
} from '../models/ModerationReport';
import { extractRequestIp, recordAuditEvent } from '../services/auditService';

export const getAllUsersAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { search, role, status } = req.query;
    const filter: any = {};

    if (search) {
      const regex = new RegExp(String(search), 'i');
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
    const { id } = req.params;
    const { status, role, credits } = req.body;

    const user = await User.findById(id);
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    const previous = {
      status: user.status,
      role: user.role,
      credits: user.credits,
    };

    if (status) user.status = status;
    if (role) user.role = role;
    if (credits !== undefined) user.credits = Number(credits);

    await user.save();

    const action =
      role && role !== previous.role
        ? 'USER_ROLE_UPDATED'
        : status && status !== previous.status
          ? 'USER_STATUS_UPDATED'
          : 'USER_ACCOUNT_UPDATED';

    await recordAuditEvent({
      action,
      category: 'user_management',
      actorId: req.user?._id?.toString() || null,
      actorName: req.user?.name || 'Admin',
      actorRole: req.user?.role || 'admin',
      targetType: 'User',
      targetId: user._id.toString(),
      targetLabel: user.email || user.name,
      status: String(user.status || 'SUCCESS').toUpperCase(),
      details: {
        previous,
        next: {
          status: user.status,
          role: user.role,
          credits: user.credits,
        },
      },
      ipAddress: extractRequestIp(req),
    });

    res.status(200).json({ success: true, message: 'User updated successfully!', user });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating user.' });
  }
};

export const deleteUserAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const deletedUser = await User.findByIdAndDelete(id);

    if (deletedUser) {
      await recordAuditEvent({
        action: 'USER_DELETED',
        category: 'user_management',
        actorId: req.user?._id?.toString() || null,
        actorName: req.user?.name || 'Admin',
        actorRole: req.user?.role || 'admin',
        targetType: 'User',
        targetId: deletedUser._id.toString(),
        targetLabel: deletedUser.email || deletedUser.name,
        status: 'DELETED',
        details: { deletedRole: deletedUser.role },
        ipAddress: extractRequestIp(req),
      });
    }

    res.status(200).json({ success: true, message: 'User deleted successfully.' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error deleting user.' });
  }
};

export const getModerationReportsAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status } = req.query;
    const filter: Record<string, unknown> = {};

    if (status && status !== 'all') {
      if (typeof status !== 'string' || !MODERATION_STATUSES.includes(status as ModerationStatus)) {
        res.status(400).json({
          success: false,
          message: `Invalid status filter. Must be one of: ${MODERATION_STATUSES.join(', ')}, all.`,
        });
        return;
      }
      filter.status = status;
    }

    const reports = await ModerationReport.find(filter)
      .populate('reporter', 'name email role')
      .populate('reportedUser', 'name email role status')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: reports.length, reports });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching moderation reports.' });
  }
};

export const updateModerationReportAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    if (typeof id !== 'string' || !mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid moderation report ID.' });
      return;
    }

    const { status, resolutionNotes } = req.body ?? {};
    if (status === undefined && resolutionNotes === undefined) {
      res.status(400).json({
        success: false,
        message: 'Provide status or resolutionNotes to update the moderation report.',
      });
      return;
    }

    if (
      status !== undefined &&
      (typeof status !== 'string' || !MODERATION_STATUSES.includes(status as ModerationStatus))
    ) {
      res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${MODERATION_STATUSES.join(', ')}.`,
      });
      return;
    }

    if (resolutionNotes !== undefined && typeof resolutionNotes !== 'string') {
      res.status(400).json({ success: false, message: 'Resolution notes must be a string.' });
      return;
    }

    const report = await ModerationReport.findById(id);
    if (!report) {
      res.status(404).json({ success: false, message: 'Moderation report not found.' });
      return;
    }

    if (status !== undefined) {
      report.status = status as ModerationStatus;
    }
    if (resolutionNotes !== undefined) {
      report.resolutionNotes = resolutionNotes.trim();
    }

    await report.save();
    await report.populate('reporter', 'name email role');
    await report.populate('reportedUser', 'name email role status');

    res.status(200).json({
      success: true,
      message: 'Moderation report updated successfully.',
      report,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating moderation report.' });
  }
};


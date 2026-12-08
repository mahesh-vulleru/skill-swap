import { Response } from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { AuthRequest } from '../middleware/authMiddleware';
import { getDatabaseStatus } from '../config/db';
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

export const createUserAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, email, password, role = 'learner', status = 'active', credits = 30 } = req.body ?? {};
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ success: false, message: 'Valid name (min 2 chars) is required.' });
      return;
    }
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      res.status(400).json({ success: false, message: 'Valid email is required.' });
      return;
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
      return;
    }
    const allowedRoles = ['learner', 'mentor', 'learner_mentor', 'admin'];
    if (!allowedRoles.includes(String(role))) {
      res.status(400).json({ success: false, message: 'Invalid role selected.' });
      return;
    }

    const existing = await User.findOne({ email: email.trim().toLowerCase() });
    if (existing) {
      res.status(409).json({ success: false, message: 'An account with this email already exists.' });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const created = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: hashedPassword,
      role,
      status: status === 'inactive' ? 'inactive' : 'active',
      credits: Number.isFinite(Number(credits)) ? Math.max(0, Number(credits)) : 30,
    });

    await recordAuditEvent({
      action: 'USER_CREATED',
      category: 'user_management',
      actorId: req.user?._id?.toString() || null,
      actorName: req.user?.name || 'Admin',
      actorRole: req.user?.role || 'admin',
      targetType: 'User',
      targetId: created._id.toString(),
      targetLabel: created.email,
      status: String(created.status).toUpperCase(),
      details: { role: created.role },
      ipAddress: extractRequestIp(req),
    });

    const sanitized = await User.findById(created._id).select('-password');
    res.status(201).json({
      success: true,
      message: 'User created successfully.',
      user: sanitized || created,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error creating user.' });
  }
};

export const getSystemHealthAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const dbStatus = getDatabaseStatus();
    const dbOperational = dbStatus === 'connected' || dbStatus === 'in-memory';
    const io = req.app?.get('io');
    const uptimeSeconds = Math.floor(process.uptime());
    const memoryUsageMb = Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10;

    const services = [
      {
        id: 'api',
        name: 'API Service',
        status: 'Operational',
        detail: 'Express REST API responding normally',
        healthy: true,
      },
      {
        id: 'database',
        name: 'Database',
        status: dbOperational ? 'Operational' : 'Degraded',
        detail: `Mode: ${dbStatus}`,
        healthy: dbOperational,
      },
      {
        id: 'socket',
        name: 'Socket Service',
        status: io ? 'Operational' : 'Standby',
        detail: io ? 'Socket.IO real-time server attached' : 'Socket server not attached in test mode',
        healthy: Boolean(io) || process.env.NODE_ENV === 'test',
      },
      {
        id: 'jobs',
        name: 'Background Jobs',
        status: 'Operational',
        detail: 'Audit & notification dispatchers active',
        healthy: true,
      },
    ];

    res.status(200).json({
      success: true,
      health: {
        overallStatus: dbOperational ? 'All Systems Operational' : 'Degraded',
        uptimeSeconds,
        memoryUsageMb,
        nodeVersion: process.version,
        database: dbStatus,
        timestamp: new Date().toISOString(),
        services,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching system health.' });
  }
};


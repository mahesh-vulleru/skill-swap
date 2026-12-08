import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/authMiddleware';
import {
  ALLOWED_REPORT_TRANSITIONS,
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
  Report,
  ReportReason,
  ReportStatus,
  ReportTargetType,
} from '../models/Report';
import { User } from '../models/User';
import { Session } from '../models/Session';
import { Message } from '../models/Message';
import { extractRequestIp, recordAuditEvent } from '../services/auditService';

const MAX_TEXT_LENGTH = 1000;

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isValidObjectId = (value: unknown): value is string =>
  typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);

export interface CreateReportInput {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details: string;
}

export const parseCreateReportBody = (
  body: unknown
): { ok: true; value: CreateReportInput } | { ok: false; message: string } => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, message: 'Invalid request payload.' };
  }

  const { targetType, targetId, reason, details } = body as Record<string, unknown>;

  if (typeof targetType !== 'string' || !REPORT_TARGET_TYPES.includes(targetType as ReportTargetType)) {
    return {
      ok: false,
      message: `Invalid targetType. Must be one of: ${REPORT_TARGET_TYPES.join(', ')}.`,
    };
  }

  if (!isValidObjectId(targetId)) {
    return { ok: false, message: 'A valid targetId is required.' };
  }

  if (typeof reason !== 'string' || !REPORT_REASONS.includes(reason as ReportReason)) {
    return {
      ok: false,
      message: `Invalid reason. Must be one of: ${REPORT_REASONS.join(', ')}.`,
    };
  }

  if (details !== undefined && typeof details !== 'string') {
    return { ok: false, message: 'Details must be a string.' };
  }

  const trimmedDetails = typeof details === 'string' ? details.trim() : '';
  if (trimmedDetails.length > MAX_TEXT_LENGTH) {
    return {
      ok: false,
      message: `Details cannot exceed ${MAX_TEXT_LENGTH} characters.`,
    };
  }

  if (reason === 'other' && trimmedDetails.length < 5) {
    return {
      ok: false,
      message: 'Please provide at least 5 characters of details when selecting reason "other".',
    };
  }

  return {
    ok: true,
    value: {
      targetType: targetType as ReportTargetType,
      targetId,
      reason: reason as ReportReason,
      details: trimmedDetails,
    },
  };
};

export interface UpdateReportInput {
  status?: ReportStatus;
  resolutionNotes?: string;
}

export const parseUpdateReportBody = (
  body: unknown
): { ok: true; value: UpdateReportInput } | { ok: false; message: string } => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, message: 'Invalid request payload.' };
  }

  const { status, resolutionNotes } = body as Record<string, unknown>;

  if (status !== undefined) {
    if (typeof status !== 'string' || !REPORT_STATUSES.includes(status as ReportStatus)) {
      return {
        ok: false,
        message: `Invalid status. Must be one of: ${REPORT_STATUSES.join(', ')}.`,
      };
    }
  }

  if (resolutionNotes !== undefined && typeof resolutionNotes !== 'string') {
    return { ok: false, message: 'Resolution notes must be a string.' };
  }

  const trimmedNotes =
    typeof resolutionNotes === 'string' ? resolutionNotes.trim() : undefined;

  if (trimmedNotes !== undefined && trimmedNotes.length > MAX_TEXT_LENGTH) {
    return {
      ok: false,
      message: `Resolution notes cannot exceed ${MAX_TEXT_LENGTH} characters.`,
    };
  }

  return {
    ok: true,
    value: {
      status: status as ReportStatus | undefined,
      resolutionNotes: trimmedNotes,
    },
  };
};

export const validateReportStatusTransition = (
  currentStatus: ReportStatus,
  requestedStatus: ReportStatus | undefined,
  hasNotesUpdate: boolean,
  nextNotes: string
): { ok: true; nextStatus: ReportStatus } | { ok: false; message: string } => {
  if (currentStatus === 'resolved' || currentStatus === 'dismissed') {
    return {
      ok: false,
      message: `Report is already ${currentStatus} and cannot be modified.`,
    };
  }

  const nextStatus = requestedStatus ?? currentStatus;

  if (nextStatus !== currentStatus) {
    const allowed = ALLOWED_REPORT_TRANSITIONS[currentStatus] || [];
    if (!allowed.includes(nextStatus)) {
      return {
        ok: false,
        message: `Invalid status transition from '${currentStatus}' to '${nextStatus}'.`,
      };
    }
  } else if (!hasNotesUpdate) {
    return {
      ok: false,
      message: 'Provide a status transition or resolution notes to update this report.',
    };
  }

  if ((nextStatus === 'resolved' || nextStatus === 'dismissed') && nextNotes.trim().length === 0) {
    return {
      ok: false,
      message: 'Resolution notes are required when resolving or dismissing a report.',
    };
  }

  return { ok: true, nextStatus };
};

export const createReport = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const reporterId = req.user?._id?.toString();
    if (!reporterId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const parsed = parseCreateReportBody(req.body);
    if (!parsed.ok) {
      res.status(400).json({ success: false, message: parsed.message });
      return;
    }

    const { targetType, targetId, reason, details } = parsed.value;
    let reportedUserId: mongoose.Types.ObjectId | undefined;

    if (targetType === 'user') {
      if (targetId === reporterId) {
        res.status(400).json({ success: false, message: 'You cannot report your own account.' });
        return;
      }

      const targetUser = await User.findById(targetId).select('_id');
      if (!targetUser) {
        res.status(404).json({ success: false, message: 'Reported user not found.' });
        return;
      }
      reportedUserId = targetUser._id as mongoose.Types.ObjectId;
    } else if (targetType === 'session') {
      const session = await Session.findById(targetId).select('_id mentor learner');
      if (!session) {
        res.status(404).json({ success: false, message: 'Reported session not found.' });
        return;
      }

      const mentorId = session.mentor.toString();
      const learnerId = session.learner.toString();
      const isParticipant = reporterId === mentorId || reporterId === learnerId;
      if (!isParticipant && req.user?.role !== 'admin') {
        res.status(403).json({
          success: false,
          message: 'You can only report sessions you participated in.',
        });
        return;
      }

      if (reporterId === mentorId) {
        reportedUserId = session.learner;
      } else if (reporterId === learnerId) {
        reportedUserId = session.mentor;
      }
    } else if (targetType === 'message') {
      // Only fetch participant metadata — never copy or expose private message content
      const message = await Message.findById(targetId).select('_id sender receiver');
      if (!message) {
        res.status(404).json({ success: false, message: 'Reported message not found.' });
        return;
      }

      const senderId = message.sender.toString();
      const receiverId = message.receiver.toString();
      const isParticipant = reporterId === senderId || reporterId === receiverId;
      if (!isParticipant && req.user?.role !== 'admin') {
        res.status(403).json({
          success: false,
          message: 'You can only report messages from your own conversations.',
        });
        return;
      }

      if (reporterId === senderId) {
        res.status(400).json({
          success: false,
          message: 'You cannot report your own message.',
        });
        return;
      }

      reportedUserId = message.sender;
    }

    const existingOpenReport = await Report.findOne({
      reporter: reporterId,
      targetType,
      targetId,
      status: { $in: ['pending', 'under_review'] },
    });

    if (existingOpenReport) {
      res.status(409).json({
        success: false,
        message: 'You already have an active report for this item.',
      });
      return;
    }

    const report = await Report.create({
      reporter: reporterId,
      targetType,
      targetId,
      reportedUser: reportedUserId,
      reason,
      details,
      status: 'pending',
    });

    res.status(201).json({
      success: true,
      message: 'Report submitted successfully. Our moderation team will review it.',
      report,
    });
  } catch (error: any) {
    if (error?.code === 11000) {
      res.status(409).json({
        success: false,
        message: 'You already have an active report for this item.',
      });
      return;
    }
    res.status(500).json({ success: false, message: error.message || 'Error submitting report.' });
  }
};

export const getReportsAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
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

    const { status, targetType, reason, search, page, limit } = req.query;
    const filter: Record<string, any> = {};

    if (status && status !== 'all') {
      if (typeof status !== 'string' || !REPORT_STATUSES.includes(status as ReportStatus)) {
        res.status(400).json({
          success: false,
          message: `Invalid status filter. Must be one of: ${REPORT_STATUSES.join(', ')}, all.`,
        });
        return;
      }
      filter.status = status;
    }

    if (targetType && targetType !== 'all') {
      if (typeof targetType !== 'string' || !REPORT_TARGET_TYPES.includes(targetType as ReportTargetType)) {
        res.status(400).json({
          success: false,
          message: `Invalid targetType filter. Must be one of: ${REPORT_TARGET_TYPES.join(', ')}, all.`,
        });
        return;
      }
      filter.targetType = targetType;
    }

    if (reason && reason !== 'all') {
      if (typeof reason !== 'string' || !REPORT_REASONS.includes(reason as ReportReason)) {
        res.status(400).json({
          success: false,
          message: `Invalid reason filter. Must be one of: ${REPORT_REASONS.join(', ')}, all.`,
        });
        return;
      }
      filter.reason = reason;
    }

    if (typeof search === 'string' && search.trim().length > 0) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      const matchingUsers = await User.find({
        $or: [{ name: regex }, { email: regex }],
      }).select('_id');
      const userIds = matchingUsers.map((u) => u._id);

      filter.$or = [
        { details: regex },
        { resolutionNotes: regex },
        ...(userIds.length > 0
          ? [{ reporter: { $in: userIds } }, { reportedUser: { $in: userIds } }]
          : []),
      ];
    }

    const parsedPage = Math.max(1, parseInt(String(page || '1'), 10) || 1);
    const parsedLimit = Math.min(100, Math.max(1, parseInt(String(limit || '20'), 10) || 20));
    const skip = (parsedPage - 1) * parsedLimit;

    const [reports, total, groupedCounts] = await Promise.all([
      Report.find(filter)
        .populate('reporter', 'name email avatar role')
        .populate('reportedUser', 'name email avatar role status')
        .populate('reviewedBy', 'name email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsedLimit),
      Report.countDocuments(filter),
      Report.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);

    const countsByStatus: Record<ReportStatus | 'total', number> = {
      pending: 0,
      under_review: 0,
      resolved: 0,
      dismissed: 0,
      total: 0,
    };

    for (const entry of groupedCounts) {
      if (entry._id && entry._id in countsByStatus) {
        countsByStatus[entry._id as ReportStatus] = entry.count;
        countsByStatus.total += entry.count;
      }
    }

    res.status(200).json({
      success: true,
      count: reports.length,
      total,
      page: parsedPage,
      totalPages: Math.max(1, Math.ceil(total / parsedLimit)),
      countsByStatus,
      reports,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching reports.' });
  }
};

export const updateReportAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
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

    const { id } = req.params;
    if (!isValidObjectId(id)) {
      res.status(400).json({ success: false, message: 'Invalid report ID.' });
      return;
    }

    const parsed = parseUpdateReportBody(req.body);
    if (!parsed.ok) {
      res.status(400).json({ success: false, message: parsed.message });
      return;
    }

    const report = await Report.findById(id);
    if (!report) {
      res.status(404).json({ success: false, message: 'Report not found.' });
      return;
    }

    const { status, resolutionNotes } = parsed.value;
    const nextNotes = resolutionNotes !== undefined ? resolutionNotes : report.resolutionNotes || '';

    const transition = validateReportStatusTransition(
      report.status,
      status,
      resolutionNotes !== undefined,
      nextNotes
    );

    if (!transition.ok) {
      res.status(400).json({ success: false, message: transition.message });
      return;
    }

    const previousStatus = report.status;
    report.status = transition.nextStatus;
    report.resolutionNotes = nextNotes;
    report.reviewedBy = req.user._id as mongoose.Types.ObjectId;

    if (transition.nextStatus === 'resolved' || transition.nextStatus === 'dismissed') {
      report.resolvedAt = new Date();
    }

    await report.save();

    await recordAuditEvent({
      action: 'REPORT_STATUS_UPDATED',
      category: 'moderation',
      actorId: req.user._id.toString(),
      actorName: req.user.name,
      actorRole: req.user.role,
      targetType: 'Report',
      targetId: report._id.toString(),
      targetLabel: `${report.targetType}: ${report.reason}`,
      status: transition.nextStatus.toUpperCase(),
      details: {
        previousStatus,
        nextStatus: transition.nextStatus,
        resolutionNotes: nextNotes,
      },
      ipAddress: extractRequestIp(req),
    });

    const updated = await Report.findById(report._id)
      .populate('reporter', 'name email avatar role')
      .populate('reportedUser', 'name email avatar role status')
      .populate('reviewedBy', 'name email role');

    res.status(200).json({
      success: true,
      message: `Report updated to '${transition.nextStatus}'.`,
      report: updated || report,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating report.' });
  }
};

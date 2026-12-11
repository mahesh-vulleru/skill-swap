import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/authMiddleware';
import {
  ANNOUNCEMENT_AUDIENCES,
  ANNOUNCEMENT_STATUSES,
  ANNOUNCEMENT_TYPES,
  Announcement,
  AnnouncementAudience,
  AnnouncementStatus,
  AnnouncementType,
} from '../models/Announcement';
import { User } from '../models/User';
import { createAndEmitNotification } from '../services/notificationService';
import { extractRequestIp, recordAuditEvent } from '../services/auditService';

interface AnnouncementInput {
  title: string;
  message: string;
  type: AnnouncementType;
  audience: AnnouncementAudience;
  channels: { topBanner: boolean; inAppNotification: boolean };
  status: AnnouncementStatus;
  scheduledAt?: Date;
}

const parseAnnouncementInput = (
  body: unknown,
  allowStatus = true
): { ok: true; value: AnnouncementInput } | { ok: false; message: string } => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, message: 'Invalid request payload.' };
  }
  const input = body as Record<string, unknown>;
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const message = typeof input.message === 'string' ? input.message.trim() : '';
  if (title.length < 3 || title.length > 160) {
    return { ok: false, message: 'Title must contain 3 to 160 characters.' };
  }
  if (message.length < 8 || message.length > 2000) {
    return { ok: false, message: 'Message must contain 8 to 2000 characters.' };
  }
  if (typeof input.type !== 'string' || !ANNOUNCEMENT_TYPES.includes(input.type as AnnouncementType)) {
    return { ok: false, message: `Invalid announcement type.` };
  }
  if (
    typeof input.audience !== 'string' ||
    !ANNOUNCEMENT_AUDIENCES.includes(input.audience as AnnouncementAudience)
  ) {
    return { ok: false, message: 'Invalid target audience.' };
  }
  if (!input.channels || typeof input.channels !== 'object' || Array.isArray(input.channels)) {
    return { ok: false, message: 'Channels are required.' };
  }
  const channels = input.channels as Record<string, unknown>;
  if (typeof channels.topBanner !== 'boolean' || typeof channels.inAppNotification !== 'boolean') {
    return { ok: false, message: 'Both channel values must be boolean.' };
  }
  if (!channels.topBanner && !channels.inAppNotification) {
    return { ok: false, message: 'Select at least one display channel.' };
  }

  const status = input.status;
  if (
    allowStatus &&
    (typeof status !== 'string' || !ANNOUNCEMENT_STATUSES.includes(status as AnnouncementStatus))
  ) {
    return { ok: false, message: 'Invalid announcement status.' };
  }
  const resolvedStatus = (status || 'Active') as AnnouncementStatus;
  let scheduledAt: Date | undefined;
  if (resolvedStatus === 'Scheduled') {
    scheduledAt = new Date(String(input.scheduledAt || ''));
    if (Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date()) {
      return { ok: false, message: 'Scheduled announcements require a future date.' };
    }
  }

  return {
    ok: true,
    value: {
      title,
      message,
      type: input.type as AnnouncementType,
      audience: input.audience as AnnouncementAudience,
      channels: {
        topBanner: channels.topBanner,
        inAppNotification: channels.inAppNotification,
      },
      status: resolvedStatus,
      scheduledAt,
    },
  };
};

const audienceFilter = (audience: AnnouncementAudience): Record<string, unknown> => {
  if (audience === 'Learners Only') return { role: { $in: ['learner', 'learner_mentor'] } };
  if (audience === 'Mentors Only') return { role: { $in: ['mentor', 'learner_mentor'] } };
  return { role: { $in: ['learner', 'mentor', 'learner_mentor'] } };
};

const broadcastAnnouncement = async (announcement: any): Promise<void> => {
  if (!announcement.channels.inAppNotification || announcement.notificationsSent) return;
  const users = await User.find({ ...audienceFilter(announcement.audience), status: 'active' })
    .select('_id')
    .lean();
  await Promise.all(
    users.map((user) =>
      createAndEmitNotification({
        user: user._id,
        title: announcement.title,
        message: announcement.message,
        type: 'system_broadcast',
        link: '/announcements',
      })
    )
  );
  await Announcement.updateOne(
    { _id: announcement._id, notificationsSent: false },
    { $set: { notificationsSent: true } }
  );
};

export const activateScheduledAnnouncements = async (): Promise<void> => {
  const due = await Announcement.find({
    status: 'Scheduled',
    scheduledAt: { $lte: new Date() },
  });
  for (const announcement of due) {
    announcement.status = 'Active';
    announcement.publishedAt = new Date();
    await announcement.save();
    await broadcastAnnouncement(announcement);
  }
};

const serializeAnnouncement = (item: any) => ({
  id: String(item._id),
  title: item.title,
  message: item.message,
  type: item.type,
  audience: item.audience,
  channels: item.channels,
  status: item.status,
  scheduledAt: item.scheduledAt,
  publishedDate:
    item.status === 'Scheduled'
      ? item.scheduledAt?.toLocaleDateString('en-US', {
          month: 'short',
          day: '2-digit',
          year: 'numeric',
        }) || ''
      : item.publishedAt?.toLocaleDateString('en-US', {
          month: 'short',
          day: '2-digit',
          year: 'numeric',
        }) || '',
  views: item.views,
  clicks: item.clicks,
  isPinned: item.isPinned,
});

export const listAnnouncementsAdmin = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    await activateScheduledAnnouncements();
    const announcements = await Announcement.find().sort({ createdAt: -1 }).lean();
    res.status(200).json({
      success: true,
      announcements: announcements.map(serializeAnnouncement),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching announcements.',
    });
  }
};

export const createAnnouncementAdmin = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const parsed = parseAnnouncementInput(req.body);
    if (!parsed.ok) {
      res.status(400).json({ success: false, message: parsed.message });
      return;
    }
    const value = parsed.value;
    const announcement = await Announcement.create({
      ...value,
      publishedAt: value.status === 'Active' ? new Date() : undefined,
      isPinned: value.status === 'Active' && value.channels.topBanner,
      notificationsSent: false,
      createdBy: req.user?._id,
    });
    if (value.status === 'Active') {
      if (announcement.isPinned) {
        await Announcement.updateMany(
          { _id: { $ne: announcement._id }, status: { $ne: 'Archived' } },
          { $set: { isPinned: false } }
        );
      }
      await broadcastAnnouncement(announcement);
    }

    await recordAuditEvent({
      action: 'ANNOUNCEMENT_CREATED',
      category: 'system',
      actorId: req.user?._id,
      actorName: req.user?.name,
      actorRole: req.user?.role,
      targetType: 'Announcement',
      targetId: announcement._id.toString(),
      targetLabel: announcement.title,
      status: 'SUCCESS',
      details: {
        status: announcement.status,
        audience: announcement.audience,
        channels: announcement.channels,
      },
      ipAddress: extractRequestIp(req),
    });

    res.status(201).json({
      success: true,
      announcement: serializeAnnouncement(announcement),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error creating announcement.',
    });
  }
};

export const updateAnnouncementAdmin = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid announcement ID.' });
      return;
    }
    const parsed = parseAnnouncementInput(req.body);
    if (!parsed.ok) {
      res.status(400).json({ success: false, message: parsed.message });
      return;
    }
    const announcement = await Announcement.findById(id);
    if (!announcement) {
      res.status(404).json({ success: false, message: 'Announcement not found.' });
      return;
    }
    const wasArchived = announcement.status === 'Archived';
    const value = parsed.value;
    Object.assign(announcement, value);
    if (value.status === 'Active') {
      announcement.publishedAt = announcement.publishedAt || new Date();
      announcement.scheduledAt = undefined;
    }
    if (wasArchived && value.status !== 'Archived') {
      announcement.notificationsSent = false;
    }
    await announcement.save();
    if (value.status === 'Active') await broadcastAnnouncement(announcement);

    res.status(200).json({
      success: true,
      announcement: serializeAnnouncement(announcement),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error updating announcement.',
    });
  }
};

export const updateAnnouncementStateAdmin = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid announcement ID.' });
      return;
    }
    const action = req.body?.action;
    if (!['pin', 'unpin', 'archive', 'restore'].includes(action)) {
      res.status(400).json({ success: false, message: 'Invalid announcement action.' });
      return;
    }
    const announcement = await Announcement.findById(id);
    if (!announcement) {
      res.status(404).json({ success: false, message: 'Announcement not found.' });
      return;
    }
    if (action === 'pin') {
      if (!announcement.channels.topBanner || announcement.status === 'Archived') {
        res.status(400).json({
          success: false,
          message: 'Only active announcements with the top-banner channel can be pinned.',
        });
        return;
      }
      await Announcement.updateMany(
        { _id: { $ne: announcement._id } },
        { $set: { isPinned: false } }
      );
      announcement.isPinned = true;
    } else if (action === 'unpin') {
      announcement.isPinned = false;
    } else if (action === 'archive') {
      announcement.status = 'Archived';
      announcement.isPinned = false;
    } else {
      announcement.status = 'Active';
      announcement.publishedAt = announcement.publishedAt || new Date();
      announcement.notificationsSent = false;
    }
    await announcement.save();
    if (action === 'restore') await broadcastAnnouncement(announcement);

    res.status(200).json({
      success: true,
      announcement: serializeAnnouncement(announcement),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error updating announcement.',
    });
  }
};

export const getActiveAnnouncement = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    await activateScheduledAnnouncements();
    const audience =
      req.user?.role === 'mentor'
        ? ['All Users', 'Mentors Only']
        : req.user?.role === 'learner'
          ? ['All Users', 'Learners Only']
          : req.user?.role === 'learner_mentor'
            ? ['All Users', 'Learners Only', 'Mentors Only']
            : ['All Users'];
    const announcement = await Announcement.findOne({
      status: 'Active',
      isPinned: true,
      'channels.topBanner': true,
      audience: { $in: audience },
    }).sort({ publishedAt: -1 }).lean();
    res.status(200).json({
      success: true,
      announcement: announcement ? serializeAnnouncement(announcement) : null,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching active announcement.',
    });
  }
};

export const recordAnnouncementEngagement = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const field = req.params.action === 'click' ? 'clicks' : 'views';
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid announcement ID.' });
      return;
    }
    const audience =
      req.user?.role === 'mentor'
        ? ['All Users', 'Mentors Only']
        : req.user?.role === 'learner'
          ? ['All Users', 'Learners Only']
          : req.user?.role === 'learner_mentor'
            ? ['All Users', 'Learners Only', 'Mentors Only']
            : ['All Users'];
    const updated = await Announcement.updateOne(
      { _id: id, status: 'Active', audience: { $in: audience } },
      { $inc: { [field]: 1 } }
    );
    if (!updated.matchedCount) {
      res.status(404).json({ success: false, message: 'Announcement not found.' });
      return;
    }
    res.status(204).send();
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error recording announcement engagement.',
    });
  }
};

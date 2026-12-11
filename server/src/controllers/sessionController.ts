import { Response } from 'express';
import { Session } from '../models/Session';
import { User } from '../models/User';
import { isValidObjectId } from '../utils/security';
import { AuthRequest } from '../middleware/authMiddleware';
import { isInMemoryMode } from '../config/db';
import { listMemorySessions } from '../config/memoryStore';
import { createAndEmitNotification } from '../services/notificationService';
import { getEffectivePlatformSettings } from '../services/settingsService';
import {
  completeSessionAtomically,
  LedgerError,
} from '../services/creditLedgerService';
import {
  DEFAULT_TIMEZONE,
  resolveTimezone,
  toUtcSessionInterval,
  validateSessionAgainstAvailability,
} from '../services/availabilityService';
import {
  bookSessionAtomically,
  findParticipantConflict,
  SessionConflictError,
  withParticipantLocks,
} from '../services/sessionBookingService';

export const getSessions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?._id;
    const userRole = req.user?.role;
    const { status } = req.query;

    if (isInMemoryMode()) {
      const sessions = listMemorySessions(
        String(userId),
        userRole,
        status ? String(status) : undefined
      );
      res.status(200).json({ success: true, count: sessions.length, sessions });
      return;
    }

    let filter: any = {};
    if (userRole === 'mentor') {
      // Mentors strictly retrieve only sessions they are teaching
      filter = { mentor: userId };
    } else if (userRole === 'learner') {
      // Learners strictly retrieve only sessions they are attending
      filter = { learner: userId };
    } else if (userRole === 'admin') {
      // Admins can see all platform sessions
      filter = {};
    } else {
      filter = { $or: [{ mentor: userId }, { learner: userId }] };
    }

    if (status && status !== 'all') {
      filter.status = status;
    }

    const sessions = await Session.find(filter)
      .populate('mentor', 'name avatar role location rating reputationScore')
      .populate('learner', 'name avatar role location rating reputationScore')
      .sort({ date: 1, time: 1 });

    res.status(200).json({ success: true, count: sessions.length, sessions });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching sessions.' });
  }
};

export const createSession = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const currentUserId = req.user?._id;
    if (!currentUserId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    const {
      partnerId,
      skill,
      topic,
      date,
      time,
      durationMinutes,
      mode,
      notes,
      exchangeId,
      timezone,
      enforceAvailability,
    } = req.body;

    if (!partnerId || !skill || !topic || !date || !time) {
      res.status(400).json({ success: false, message: 'Partner, skill, topic, date, and time are required.' });
      return;
    }

    if (!isValidObjectId(partnerId)) {
      res.status(400).json({ success: false, message: 'Invalid partner ID format.' });
      return;
    }
    if (currentUserId.toString() === partnerId.toString()) {
      res.status(400).json({ success: false, message: 'Cannot schedule a session with yourself.' });
      return;
    }

    const cleanSkill = String(skill).trim();
    const cleanTopic = String(topic).trim();
    const cleanNotes = notes ? String(notes).trim() : '';
    const cleanMode = String(mode || '').trim();
    if (!cleanSkill || cleanSkill.length > 100 || !cleanTopic || cleanTopic.length > 200 || cleanNotes.length > 2000) {
      res.status(400).json({ success: false, message: 'Skill, topic, or notes exceed the allowed length.' });
      return;
    }
    if (exchangeId && !isValidObjectId(exchangeId)) {
      res.status(400).json({ success: false, message: 'Invalid exchange ID format.' });
      return;
    }

    const effectiveDuration = durationMinutes !== undefined ? Number(durationMinutes) : 60;
    if (!Number.isFinite(effectiveDuration) || effectiveDuration <= 0 || effectiveDuration > 480) {
      res.status(400).json({
        success: false,
        message: 'Session durationMinutes must be a positive number up to 480 minutes.',
      });
      return;
    }

    const sessionTimezone = resolveTimezone(timezone ?? req.user?.timezone);
    const requestedUtc = toUtcSessionInterval(date, time, effectiveDuration, sessionTimezone);
    if (!requestedUtc) {
      res.status(400).json({
        success: false,
        message: 'Invalid session date or time format. Expected YYYY-MM-DD and HH:mm.',
      });
      return;
    }

    const partner = await User.findById(partnerId).select('name status availability timezone availabilitySlots');
    if (!partner || partner.status === 'inactive') {
      res.status(404).json({ success: false, message: 'Partner user not found or inactive.' });
      return;
    }

    const availabilityCheck = validateSessionAgainstAvailability({
      date,
      time,
      durationMinutes: effectiveDuration,
      timezone: sessionTimezone,
      partnerProfile: partner,
      userProfile: req.user,
    });

    if (enforceAvailability === true && !availabilityCheck.valid) {
      res.status(400).json({
        success: false,
        message: availabilityCheck.reason || 'Requested slot is outside partner availability.',
        availabilityCheck,
      });
      return;
    }

    const settings = await getEffectivePlatformSettings();
    const meetingModes = ['Google Meet', 'Zoom', 'SkillSwap Live Video'] as const;
    const defaultMeetingMode = meetingModes.includes(
      settings.defaultMeetingMode as (typeof meetingModes)[number]
    )
      ? (settings.defaultMeetingMode as (typeof meetingModes)[number])
      : 'Google Meet';
    const selectedMode = meetingModes.includes(cleanMode as (typeof meetingModes)[number])
      ? (cleanMode as (typeof meetingModes)[number])
      : defaultMeetingMode;

    const session = await bookSessionAtomically({
      mentorId: String(currentUserId),
      learnerId: String(partnerId),
      skill: cleanSkill,
      topic: cleanTopic,
      date,
      time,
      durationMinutes: effectiveDuration,
      timezone: sessionTimezone,
      startMs: requestedUtc.startMs,
      endMs: requestedUtc.endMs,
      mode: selectedMode,
      meetingLink: `https://meet.google.com/ss-${Math.random().toString(36).substring(2, 7)}`,
      notes: cleanNotes,
      exchangeId: exchangeId || undefined,
    });

    // Notify partner (non-blocking)
    await createAndEmitNotification({
      user: partnerId,
      title: 'New Session Scheduled',
      message: `${req.user?.name || 'A partner'} scheduled a '${skill}' session for ${date} at ${time} (${sessionTimezone}).`,
      type: 'session_scheduled',
      link: '/my-sessions',
    });

    const populated = await Session.findById(session._id)
      .populate('mentor', 'name avatar role location rating reputationScore')
      .populate('learner', 'name avatar role location rating reputationScore');

    res.status(201).json({
      success: true,
      message: 'Session scheduled successfully!',
      session: populated,
      availabilityCheck,
    });
  } catch (error: any) {
    if (error instanceof SessionConflictError) {
      res.status(409).json({
        success: false,
        code: error.code,
        message: error.message,
        conflict: error.conflict,
      });
      return;
    }
    res.status(500).json({ success: false, message: error.message || 'Error scheduling session.' });
  }
};

export const updateSessionStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const rawId = req.params.id;
    const id = Array.isArray(rawId) ? rawId[0] : rawId;
    const { status } = req.body;
    const currentUserId = req.user?._id?.toString() || '';
    const isAdmin = req.user?.role === 'admin';

    if (!currentUserId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    if (!isValidObjectId(id)) {
      res.status(400).json({ success: false, message: 'Invalid session ID format.' });
      return;
    }

    if (!['upcoming', 'ongoing', 'completed', 'cancelled'].includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid status.' });
      return;
    }

    if (status === 'completed') {
      const settings = await getEffectivePlatformSettings();
      const teachingReward = settings.sessionTeachingCredits;

      const { session: completedSession } = await completeSessionAtomically({
        sessionId: id,
        actorUserId: currentUserId,
        isAdmin,
        mentorCredits: teachingReward,
      });

      // Notify participants non-fatally after the atomic ledger commit succeeds
      await createAndEmitNotification({
        user: completedSession.mentor,
        title: `Session Completed (+${teachingReward} Credits)`,
        message: `You earned ${teachingReward} credits for completing your mentorship session on '${completedSession.skill}'!`,
        type: 'session_completed',
        link: '/credits',
      });

      await createAndEmitNotification({
        user: completedSession.learner,
        title: 'Session Completed',
        message: `Your learning session on '${completedSession.skill}' is marked completed. Leave a review for your mentor!`,
        type: 'session_completed',
        link: `/reviews?sessionId=${completedSession._id}&partnerId=${completedSession.mentor}`,
      });

      res.status(200).json({
        success: true,
        message: 'Session status updated to completed!',
        session: completedSession,
      });
      return;
    }

    const session = await Session.findById(id);
    if (!session) {
      res.status(404).json({ success: false, message: 'Session not found.' });
      return;
    }

    const mentorId = session.mentor.toString();
    const learnerId = session.learner.toString();

    // Authorization: Only participants or admin can update status
    if (currentUserId !== mentorId && currentUserId !== learnerId && !isAdmin) {
      res.status(403).json({
        success: false,
        message: 'Only session participants or administrators can update session status.',
      });
      return;
    }

    // Business Rules: Prevent invalid status transitions
    if (session.status === 'cancelled' && status === 'completed') {
      res.status(400).json({
        success: false,
        message: 'Cannot complete a session that has been cancelled.',
      });
      return;
    }

    if (session.status === 'completed' && status === 'completed') {
      res.status(400).json({
        success: false,
        message: 'Session is already marked as completed.',
      });
      return;
    }

    const previousStatus = session.status;

    // Prevent reactivating a cancelled session into a slot that now conflicts
    if (previousStatus === 'cancelled' && (status === 'upcoming' || status === 'ongoing')) {
      const utcBounds =
        session.startUtc instanceof Date && session.endUtc instanceof Date
          ? { startMs: session.startUtc.getTime(), endMs: session.endUtc.getTime() }
          : toUtcSessionInterval(
              session.date,
              session.time,
              session.durationMinutes || 60,
              session.timezone ?? DEFAULT_TIMEZONE
            );

      if (utcBounds) {
        await withParticipantLocks([mentorId, learnerId], async () => {
          const conflict = await findParticipantConflict({
            mentorId,
            learnerId,
            startMs: utcBounds.startMs,
            endMs: utcBounds.endMs,
            excludeSessionId: session._id.toString(),
          });
          if (conflict) {
            throw new SessionConflictError(
              'Cannot reactivate session: one or both participants now have an overlapping active session.',
              conflict
            );
          }
          session.status = status;
          await session.save();
        });
      } else {
        session.status = status;
        await session.save();
      }
    } else {
      session.status = status;
      await session.save();
    }

    res.status(200).json({ success: true, message: `Session status updated to ${status}!`, session });
  } catch (error: any) {
    if (error instanceof LedgerError) {
      res.status(error.statusCode).json({
        success: false,
        code: error.code,
        message: error.message,
      });
      return;
    }
    if (error instanceof SessionConflictError) {
      res.status(409).json({
        success: false,
        code: error.code,
        message: error.message,
        conflict: error.conflict,
      });
      return;
    }
    res.status(500).json({ success: false, message: error.message || 'Error updating session.' });
  }
};

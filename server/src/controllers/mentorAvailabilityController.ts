import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/authMiddleware';
import { MentorAvailability } from '../models/MentorAvailability';
import { Session } from '../models/Session';
import { isValidIanaTimeZone } from '../services/availabilityService';

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const getMyAvailability = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const mentorId = req.user?._id?.toString();
    if (!mentorId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const [availability, bookedSessions] = await Promise.all([
      MentorAvailability.findOne({ mentor: mentorId }).lean(),
      Session.find({
        mentor: mentorId,
        status: { $in: ['upcoming', 'ongoing'] },
      })
        .select('skill topic date time durationMinutes status learner')
        .populate('learner', 'name avatar')
        .sort({ date: 1, time: 1 })
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      availability: availability || {
        mentor: mentorId,
        timezone: 'UTC',
        sessionDurationMinutes: 60,
        bufferMinutes: 15,
        slots: [],
        unavailableDates: [],
      },
      bookedSessions,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching availability.' });
  }
};

export const updateMyAvailability = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const mentorId = req.user?._id?.toString();
    if (!mentorId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const {
      timezone = 'UTC',
      sessionDurationMinutes = 60,
      bufferMinutes = 15,
      slots = [],
      unavailableDates = [],
    } = req.body ?? {};

    if (typeof timezone !== 'string' || !isValidIanaTimeZone(timezone.trim())) {
      res.status(400).json({ success: false, message: 'Invalid IANA timezone.' });
      return;
    }

    const duration = Number(sessionDurationMinutes);
    if (!Number.isInteger(duration) || duration < 15 || duration > 180) {
      res.status(400).json({
        success: false,
        message: 'sessionDurationMinutes must be an integer between 15 and 180.',
      });
      return;
    }

    const buffer = Number(bufferMinutes);
    if (!Number.isInteger(buffer) || buffer < 0 || buffer > 60) {
      res.status(400).json({
        success: false,
        message: 'bufferMinutes must be an integer between 0 and 60.',
      });
      return;
    }

    if (!Array.isArray(slots)) {
      res.status(400).json({ success: false, message: 'slots must be an array.' });
      return;
    }

    const cleanSlots = [];
    for (const s of slots) {
      const day = Number(s?.dayOfWeek);
      const startTime = typeof s?.startTime === 'string' ? s.startTime.trim() : '';
      const endTime = typeof s?.endTime === 'string' ? s.endTime.trim() : '';
      if (!Number.isInteger(day) || day < 0 || day > 6) {
        res.status(400).json({ success: false, message: 'Slot dayOfWeek must be 0..6.' });
        return;
      }
      if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime)) {
        res.status(400).json({ success: false, message: 'Slot times must use HH:MM 24h format.' });
        return;
      }
      if (toMinutes(startTime) >= toMinutes(endTime)) {
        res.status(400).json({ success: false, message: 'Slot startTime must be before endTime.' });
        return;
      }
      cleanSlots.push({
        dayOfWeek: day,
        startTime,
        endTime,
        recurring: s?.recurring !== false,
      });
    }

    const cleanUnavailable = Array.isArray(unavailableDates)
      ? Array.from(
          new Set(
            unavailableDates
              .map((d: unknown) => String(d).trim())
              .filter((d: string) => DATE_RE.test(d))
          )
        )
      : [];

    const updated = await MentorAvailability.findOneAndUpdate(
      { mentor: mentorId },
      {
        $set: {
          timezone: timezone.trim(),
          sessionDurationMinutes: duration,
          bufferMinutes: buffer,
          slots: cleanSlots,
          unavailableDates: cleanUnavailable,
        },
      },
      { upsert: true, new: true }
    );

    res.status(200).json({
      success: true,
      message: 'Availability updated successfully.',
      availability: updated,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating availability.' });
  }
};

export const getPublicMentorAvailability = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { mentorId } = req.params;
    if (typeof mentorId !== 'string' || !mongoose.Types.ObjectId.isValid(mentorId)) {
      res.status(400).json({ success: false, message: 'Invalid mentor ID.' });
      return;
    }

    const [availability, bookedSessions] = await Promise.all([
      MentorAvailability.findOne({ mentor: mentorId }).lean(),
      Session.find({
        mentor: mentorId,
        status: { $in: ['upcoming', 'ongoing'] },
      })
        .select('date time durationMinutes status')
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      availability: availability || {
        mentor: mentorId,
        timezone: 'UTC',
        sessionDurationMinutes: 60,
        bufferMinutes: 15,
        slots: [],
        unavailableDates: [],
      },
      bookedSlots: bookedSessions,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching mentor availability.',
    });
  }
};

import mongoose, { Document, Schema } from 'mongoose';
import { DEFAULT_TIMEZONE, toUtcSessionInterval } from '../services/availabilityService';

export type SessionStatus = 'upcoming' | 'ongoing' | 'completed' | 'cancelled';

export interface ISession extends Document {
  exchangeId?: mongoose.Types.ObjectId;
  mentor: mongoose.Types.ObjectId;
  learner: mongoose.Types.ObjectId;
  skill: string;
  topic: string;
  date: string;
  time: string;
  durationMinutes: number;
  timezone?: string;
  startUtc?: Date;
  endUtc?: Date;
  mode: 'Google Meet' | 'Zoom' | 'SkillSwap Live Video';
  meetingLink: string;
  notes?: string;
  status: SessionStatus;
  createdAt: Date;
  updatedAt: Date;
}

const SessionSchema = new Schema<ISession>(
  {
    exchangeId: { type: Schema.Types.ObjectId, ref: 'ExchangeRequest' },
    mentor: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    learner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    skill: { type: String, required: true },
    topic: { type: String, required: true },
    date: { type: String, required: true },
    time: { type: String, required: true },
    durationMinutes: { type: Number, default: 60 },
    timezone: { type: String, default: DEFAULT_TIMEZONE },
    startUtc: { type: Date },
    endUtc: { type: Date },
    mode: {
      type: String,
      enum: ['Google Meet', 'Zoom', 'SkillSwap Live Video'],
      default: 'Google Meet',
    },
    meetingLink: {
      type: String,
      default: 'https://meet.google.com/swap-learn-skill',
    },
    notes: { type: String, default: '' },
    status: {
      type: String,
      enum: ['upcoming', 'ongoing', 'completed', 'cancelled'],
      default: 'upcoming',
      index: true,
    },
  },
  { timestamps: true }
);

// Derive canonical UTC interval bounds before validation/persistence
SessionSchema.pre('validate', function () {
  if ((!this.startUtc || !this.endUtc) && this.date && this.time) {
    const utcInterval = toUtcSessionInterval(
      this.date,
      this.time,
      this.durationMinutes || 60,
      this.timezone ?? DEFAULT_TIMEZONE
    );
    if (utcInterval) {
      this.startUtc = new Date(utcInterval.startMs);
      this.endUtc = new Date(utcInterval.endMs);
    }
  }
});

// Compound indexes for fast participant conflict lookups
SessionSchema.index({ mentor: 1, status: 1, startUtc: 1, endUtc: 1 });
SessionSchema.index({ learner: 1, status: 1, startUtc: 1, endUtc: 1 });

// Partial unique indexes preventing exact duplicate active bookings per participant
SessionSchema.index(
  { mentor: 1, startUtc: 1, endUtc: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['upcoming', 'ongoing'] },
      startUtc: { $type: 'date' },
      endUtc: { $type: 'date' },
    },
  }
);

SessionSchema.index(
  { learner: 1, startUtc: 1, endUtc: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['upcoming', 'ongoing'] },
      startUtc: { $type: 'date' },
      endUtc: { $type: 'date' },
    },
  }
);

export const Session = mongoose.model<ISession>('Session', SessionSchema);


import mongoose, { Document, Schema } from 'mongoose';

export interface IWeeklyAvailabilitySlot {
  _id?: mongoose.Types.ObjectId;
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  startTime: string; // HH:MM
  endTime: string;   // HH:MM
  recurring: boolean;
}

export interface IMentorAvailability extends Document {
  mentor: mongoose.Types.ObjectId;
  timezone: string;
  sessionDurationMinutes: number;
  bufferMinutes: number;
  slots: IWeeklyAvailabilitySlot[];
  unavailableDates: string[]; // YYYY-MM-DD
  createdAt: Date;
  updatedAt: Date;
}

const slotSchema = new Schema<IWeeklyAvailabilitySlot>(
  {
    dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
    startTime: { type: String, required: true, trim: true },
    endTime: { type: String, required: true, trim: true },
    recurring: { type: Boolean, default: true },
  },
  { _id: true }
);

const mentorAvailabilitySchema = new Schema<IMentorAvailability>(
  {
    mentor: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    timezone: { type: String, default: 'UTC', trim: true },
    sessionDurationMinutes: { type: Number, default: 60, min: 15, max: 180 },
    bufferMinutes: { type: Number, default: 15, min: 0, max: 60 },
    slots: { type: [slotSchema], default: [] },
    unavailableDates: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const MentorAvailability = mongoose.model<IMentorAvailability>(
  'MentorAvailability',
  mentorAvailabilitySchema
);

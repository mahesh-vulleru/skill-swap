import mongoose, { Document, Schema } from 'mongoose';

export interface IPlatformSetting extends Document {
  key: string;
  value: unknown;
  description?: string;
  updatedBy?: mongoose.Types.ObjectId;
  updatedAt: Date;
}

export const DEFAULT_PLATFORM_SETTINGS: Array<{
  key: string;
  value: string | number | boolean;
  description: string;
}> = [
  {
    key: 'welcomeCredits',
    value: 30,
    description: 'Initial learning credits granted upon user registration',
  },
  {
    key: 'sessionMentorCredits',
    value: 10,
    description: 'Credits awarded to mentor per verified completed session',
  },
  {
    key: 'reviewBonusCredits',
    value: 2,
    description: 'Bonus credits awarded to reviewer after submitting feedback',
  },
  {
    key: 'maintenanceMode',
    value: false,
    description: 'Temporarily restrict non-admin write operations during maintenance',
  },
  {
    key: 'defaultMeetingMode',
    value: 'Google Meet',
    description: 'Default video conferencing provider for scheduled sessions',
  },
  {
    key: 'maxSessionDurationMinutes',
    value: 480,
    description: 'Maximum allowed duration in minutes for a single session booking',
  },
];

const PlatformSettingSchema = new Schema<IPlatformSetting>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    value: {
      type: Schema.Types.Mixed,
      required: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false }
);

export const PlatformSetting = mongoose.model<IPlatformSetting>(
  'PlatformSetting',
  PlatformSettingSchema
);

import mongoose, { Document, Schema } from 'mongoose';

export const MEETING_MODES = ['Google Meet', 'Zoom', 'SkillSwap Live Video'] as const;
export type MeetingMode = (typeof MEETING_MODES)[number];

export const SETTINGS_CONSTRAINTS = {
  welcomeCredits: { min: 0, max: 500 },
  sessionTeachingCredits: { min: 1, max: 200 },
  reviewBonusCredits: { min: 0, max: 50 },
  maintenanceMessage: { minLength: 5, maxLength: 300 },
} as const;

export const DEFAULT_PLATFORM_SETTINGS = {
  key: 'global',
  welcomeCredits: 30,
  sessionTeachingCredits: 10,
  reviewBonusCredits: 2,
  defaultMeetingMode: 'Google Meet' as MeetingMode,
  allowRegistration: true,
  allowExchanges: true,
  enableRealtimeNotifications: true,
  maintenanceMode: false,
  maintenanceMessage:
    'SkillSwap is currently undergoing scheduled maintenance. Please check back shortly.',
};

export interface IPlatformSettings extends Document {
  key: string;
  welcomeCredits: number;
  sessionTeachingCredits: number;
  reviewBonusCredits: number;
  defaultMeetingMode: MeetingMode;
  allowRegistration: boolean;
  allowExchanges: boolean;
  enableRealtimeNotifications: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PlatformSettingsSchema = new Schema<IPlatformSettings>(
  {
    key: {
      type: String,
      default: 'global',
      unique: true,
      immutable: true,
    },
    welcomeCredits: {
      type: Number,
      required: true,
      default: DEFAULT_PLATFORM_SETTINGS.welcomeCredits,
      min: SETTINGS_CONSTRAINTS.welcomeCredits.min,
      max: SETTINGS_CONSTRAINTS.welcomeCredits.max,
    },
    sessionTeachingCredits: {
      type: Number,
      required: true,
      default: DEFAULT_PLATFORM_SETTINGS.sessionTeachingCredits,
      min: SETTINGS_CONSTRAINTS.sessionTeachingCredits.min,
      max: SETTINGS_CONSTRAINTS.sessionTeachingCredits.max,
    },
    reviewBonusCredits: {
      type: Number,
      required: true,
      default: DEFAULT_PLATFORM_SETTINGS.reviewBonusCredits,
      min: SETTINGS_CONSTRAINTS.reviewBonusCredits.min,
      max: SETTINGS_CONSTRAINTS.reviewBonusCredits.max,
    },
    defaultMeetingMode: {
      type: String,
      enum: MEETING_MODES,
      required: true,
      default: DEFAULT_PLATFORM_SETTINGS.defaultMeetingMode,
    },
    allowRegistration: {
      type: Boolean,
      required: true,
      default: DEFAULT_PLATFORM_SETTINGS.allowRegistration,
    },
    allowExchanges: {
      type: Boolean,
      required: true,
      default: DEFAULT_PLATFORM_SETTINGS.allowExchanges,
    },
    enableRealtimeNotifications: {
      type: Boolean,
      required: true,
      default: DEFAULT_PLATFORM_SETTINGS.enableRealtimeNotifications,
    },
    maintenanceMode: {
      type: Boolean,
      required: true,
      default: DEFAULT_PLATFORM_SETTINGS.maintenanceMode,
    },
    maintenanceMessage: {
      type: String,
      default: DEFAULT_PLATFORM_SETTINGS.maintenanceMessage,
      trim: true,
      maxlength: SETTINGS_CONSTRAINTS.maintenanceMessage.maxLength,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

export const PlatformSettings = mongoose.model<IPlatformSettings>(
  'PlatformSettings',
  PlatformSettingsSchema
);

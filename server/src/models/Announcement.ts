import mongoose, { Document, Schema } from 'mongoose';

export const ANNOUNCEMENT_TYPES = [
  'Feature Update',
  'Scheduled Maintenance',
  'Community Event',
  'Policy Notice',
] as const;
export type AnnouncementType = (typeof ANNOUNCEMENT_TYPES)[number];

export const ANNOUNCEMENT_AUDIENCES = ['All Users', 'Learners Only', 'Mentors Only'] as const;
export type AnnouncementAudience = (typeof ANNOUNCEMENT_AUDIENCES)[number];

export const ANNOUNCEMENT_STATUSES = ['Active', 'Scheduled', 'Archived'] as const;
export type AnnouncementStatus = (typeof ANNOUNCEMENT_STATUSES)[number];

export interface IAnnouncement extends Document {
  title: string;
  message: string;
  type: AnnouncementType;
  audience: AnnouncementAudience;
  channels: {
    topBanner: boolean;
    inAppNotification: boolean;
  };
  status: AnnouncementStatus;
  scheduledAt?: Date;
  publishedAt?: Date;
  views: number;
  clicks: number;
  isPinned: boolean;
  notificationsSent: boolean;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const AnnouncementSchema = new Schema<IAnnouncement>(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 160 },
    message: { type: String, required: true, trim: true, minlength: 8, maxlength: 2000 },
    type: { type: String, enum: ANNOUNCEMENT_TYPES, required: true },
    audience: { type: String, enum: ANNOUNCEMENT_AUDIENCES, required: true },
    channels: {
      topBanner: { type: Boolean, default: false },
      inAppNotification: { type: Boolean, default: false },
    },
    status: { type: String, enum: ANNOUNCEMENT_STATUSES, required: true, index: true },
    scheduledAt: { type: Date },
    publishedAt: { type: Date },
    views: { type: Number, default: 0, min: 0 },
    clicks: { type: Number, default: 0, min: 0 },
    isPinned: { type: Boolean, default: false, index: true },
    notificationsSent: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

AnnouncementSchema.index({ status: 1, isPinned: -1, publishedAt: -1 });

export const Announcement = mongoose.model<IAnnouncement>('Announcement', AnnouncementSchema);

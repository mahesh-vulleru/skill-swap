import mongoose, { Document, Schema } from 'mongoose';

export const MODERATION_STATUSES = ['pending', 'resolved', 'dismissed'] as const;
export type ModerationStatus = (typeof MODERATION_STATUSES)[number];

export interface IModerationReport extends Document {
  reporter: mongoose.Types.ObjectId;
  reportedUser: mongoose.Types.ObjectId;
  reason: string;
  status: ModerationStatus;
  resolutionNotes: string;
  createdAt: Date;
  updatedAt: Date;
}

const ModerationReportSchema = new Schema<IModerationReport>(
  {
    reporter: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reportedUser: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: MODERATION_STATUSES,
      default: 'pending',
      index: true,
    },
    resolutionNotes: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

export const ModerationReport = mongoose.model<IModerationReport>(
  'ModerationReport',
  ModerationReportSchema
);

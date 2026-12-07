import mongoose, { Document, Schema } from 'mongoose';

export const MODERATION_STATUSES = ['pending', 'resolved', 'dismissed'] as const;
export type ModerationReportStatus = (typeof MODERATION_STATUSES)[number];

export interface IModerationReport extends Document {
  reporter: mongoose.Types.ObjectId;
  reportedUser: mongoose.Types.ObjectId;
  reason: string;
  status: ModerationReportStatus;
  resolutionNotes: string;
  reviewedBy?: mongoose.Types.ObjectId;
  resolvedAt?: Date;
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
      maxlength: 1000,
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
      maxlength: 1000,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    resolvedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

export const ModerationReport = mongoose.model<IModerationReport>(
  'ModerationReport',
  ModerationReportSchema
);

import mongoose, { Document, Schema } from 'mongoose';

export type AuditTargetType =
  | 'user'
  | 'moderation_report'
  | 'report'
  | 'platform_setting'
  | 'session'
  | 'system';

export interface IAuditLog extends Document {
  actor: mongoose.Types.ObjectId;
  action: string;
  targetType: AuditTargetType;
  targetId: string;
  metadata: Record<string, any>;
  timestamp: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    actor: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    targetType: {
      type: String,
      enum: ['user', 'moderation_report', 'report', 'platform_setting', 'session', 'system'],
      required: true,
      index: true,
    },
    targetId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: false }
);

AuditLogSchema.index({ timestamp: -1 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);

import mongoose, { Document, Schema } from 'mongoose';

export type AuditCategory = 'settings' | 'user_management' | 'moderation' | 'security' | 'system';

export interface IAuditLog extends Document {
  action: string;
  category: AuditCategory;
  actor?: mongoose.Types.ObjectId | null;
  actorName: string;
  actorRole: string;
  targetType: string;
  targetId?: string;
  targetLabel: string;
  status: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: Date;
  updatedAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    action: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    category: {
      type: String,
      enum: ['settings', 'user_management', 'moderation', 'security', 'system'],
      required: true,
      default: 'system',
      index: true,
    },
    actor: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorName: {
      type: String,
      required: true,
      trim: true,
      default: 'System',
    },
    actorRole: {
      type: String,
      required: true,
      trim: true,
      default: 'system',
    },
    targetType: {
      type: String,
      required: true,
      trim: true,
    },
    targetId: {
      type: String,
      trim: true,
      default: '',
    },
    targetLabel: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      required: true,
      trim: true,
      default: 'SUCCESS',
    },
    details: {
      type: Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ category: 1, createdAt: -1 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);

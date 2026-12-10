import mongoose, { Document, Schema } from 'mongoose';

export const WEBHOOK_EVENTS = [
  'session.completed',
  'user.suspended',
  'credit.adjusted',
  'report.created',
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

export interface IOutboundWebhook extends Document {
  url: string;
  description: string;
  events: WebhookEvent[];
  active: boolean;
  secretCiphertext: string;
  secretIv: string;
  secretTag: string;
  successCount: number;
  failureCount: number;
  lastTriggeredAt?: Date;
  createdBy?: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const outboundWebhookSchema = new Schema<IOutboundWebhook>(
  {
    url: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true, maxlength: 200 },
    events: {
      type: [{ type: String, enum: WEBHOOK_EVENTS }],
      required: true,
      validate: [(value: WebhookEvent[]) => value.length > 0, 'At least one event is required.'],
    },
    active: { type: Boolean, default: true },
    secretCiphertext: { type: String, required: true, select: false },
    secretIv: { type: String, required: true, select: false },
    secretTag: { type: String, required: true, select: false },
    successCount: { type: Number, default: 0, min: 0 },
    failureCount: { type: Number, default: 0, min: 0 },
    lastTriggeredAt: Date,
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

outboundWebhookSchema.index({ url: 1 });
outboundWebhookSchema.index({ active: 1, createdAt: -1 });

export const OutboundWebhook = mongoose.model<IOutboundWebhook>(
  'OutboundWebhook',
  outboundWebhookSchema
);

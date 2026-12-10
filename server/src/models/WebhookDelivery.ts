import mongoose, { Document, Schema } from 'mongoose';
import { WEBHOOK_EVENTS, WebhookEvent } from './OutboundWebhook';

export interface IWebhookDelivery extends Document {
  webhookId: mongoose.Types.ObjectId;
  endpointUrl: string;
  event: WebhookEvent;
  statusCode?: number;
  statusText: string;
  durationMs: number;
  payload: Record<string, unknown>;
  attemptCount: number;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

const webhookDeliverySchema = new Schema<IWebhookDelivery>(
  {
    webhookId: { type: Schema.Types.ObjectId, ref: 'OutboundWebhook', required: true, index: true },
    endpointUrl: { type: String, required: true },
    event: { type: String, enum: WEBHOOK_EVENTS, required: true },
    statusCode: Number,
    statusText: { type: String, required: true },
    durationMs: { type: Number, required: true, min: 0 },
    payload: { type: Schema.Types.Mixed, required: true },
    attemptCount: { type: Number, required: true, min: 1 },
    error: { type: String, trim: true },
  },
  { timestamps: true }
);

webhookDeliverySchema.index({ webhookId: 1, createdAt: -1 });

export const WebhookDelivery = mongoose.model<IWebhookDelivery>(
  'WebhookDelivery',
  webhookDeliverySchema
);

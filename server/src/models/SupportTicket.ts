import mongoose, { Document, Schema } from 'mongoose';

export const SUPPORT_CATEGORIES = [
  'Credit Dispute',
  'Session Issue',
  'Account & Billing',
  'Bug Report',
] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export const SUPPORT_PRIORITIES = ['High', 'Medium', 'Low'] as const;
export type SupportPriority = (typeof SUPPORT_PRIORITIES)[number];

export const SUPPORT_STATUSES = ['Open', 'In Progress', 'Resolved'] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];

export interface SupportTicketMessage {
  _id?: mongoose.Types.ObjectId;
  sender: mongoose.Types.ObjectId;
  senderRole: 'user' | 'support';
  senderName: string;
  body: string;
  createdAt: Date;
}

export interface ISupportTicket extends Document {
  ticketNumber: string;
  subject: string;
  requester: mongoose.Types.ObjectId;
  category: SupportCategory;
  priority: SupportPriority;
  status: SupportStatus;
  assignedTo?: mongoose.Types.ObjectId;
  linkedReference?: {
    referenceId: string;
    type: 'Session' | 'Exchange' | 'Account';
    skill?: string;
    date?: string;
    creditsInvolved?: number;
  };
  messages: SupportTicketMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const SupportTicketSchema = new Schema<ISupportTicket>(
  {
    ticketNumber: { type: String, required: true, unique: true, index: true },
    subject: { type: String, required: true, trim: true, minlength: 3, maxlength: 160 },
    requester: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: { type: String, enum: SUPPORT_CATEGORIES, required: true, index: true },
    priority: { type: String, enum: SUPPORT_PRIORITIES, required: true, index: true },
    status: { type: String, enum: SUPPORT_STATUSES, required: true, index: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    linkedReference: {
      referenceId: { type: String, trim: true, maxlength: 120 },
      type: { type: String, enum: ['Session', 'Exchange', 'Account'] },
      skill: { type: String, trim: true, maxlength: 160 },
      date: { type: String, trim: true, maxlength: 120 },
      creditsInvolved: { type: Number, min: 0 },
    },
    messages: [
      {
        sender: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        senderRole: { type: String, enum: ['user', 'support'], required: true },
        senderName: { type: String, required: true, trim: true, maxlength: 120 },
        body: { type: String, required: true, trim: true, minlength: 1, maxlength: 4000 },
        createdAt: { type: Date, required: true, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

SupportTicketSchema.index({ requester: 1, updatedAt: -1 });
SupportTicketSchema.index({ assignedTo: 1, status: 1, updatedAt: -1 });

export const SupportTicket = mongoose.model<ISupportTicket>('SupportTicket', SupportTicketSchema);

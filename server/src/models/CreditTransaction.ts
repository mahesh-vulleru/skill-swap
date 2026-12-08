import mongoose, { Document, Schema } from 'mongoose';

export type CreditTransactionType = 'earned' | 'spent' | 'bonus' | 'refund';

export interface ICreditTransaction extends Document {
  user: mongoose.Types.ObjectId;
  amount: number;
  type: CreditTransactionType;
  description: string;
  referenceId?: string;
  idempotencyKey?: string;
  createdAt: Date;
}

const CreditTransactionSchema = new Schema<ICreditTransaction>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true },
    type: {
      type: String,
      enum: ['earned', 'spent', 'bonus', 'refund'],
      required: true,
    },
    description: { type: String, required: true },
    referenceId: { type: String },
    idempotencyKey: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Prevent duplicate ledger entries for the same referenced entity, type, and user
CreditTransactionSchema.index(
  { referenceId: 1, type: 1, user: 1 },
  {
    unique: true,
    partialFilterExpression: {
      referenceId: { $type: 'string' },
    },
  }
);

// Prevent duplicate operations sharing an explicit idempotency key
CreditTransactionSchema.index(
  { idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      idempotencyKey: { $type: 'string' },
    },
  }
);

CreditTransactionSchema.index({ user: 1, createdAt: -1 });
CreditTransactionSchema.index({ referenceId: 1 });

export const CreditTransaction = mongoose.model<ICreditTransaction>(
  'CreditTransaction',
  CreditTransactionSchema
);

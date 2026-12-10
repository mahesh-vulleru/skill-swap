import mongoose, { Document, Schema } from 'mongoose';

export interface IAuthSession extends Document {
  sessionId: string;
  user: mongoose.Types.ObjectId;
  tokenHash: string;
  securityVersion: number;
  deviceLabel: string;
  platformType: 'desktop' | 'laptop' | 'mobile';
  ipAddress: string;
  userAgent: string;
  lastActiveAt: Date;
  revokedAt?: Date;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const authSessionSchema = new Schema<IAuthSession>(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true },
    securityVersion: { type: Number, required: true, default: 0 },
    deviceLabel: { type: String, required: true, trim: true },
    platformType: { type: String, enum: ['desktop', 'laptop', 'mobile'], required: true },
    ipAddress: { type: String, default: '' },
    userAgent: { type: String, default: '' },
    lastActiveAt: { type: Date, required: true, default: Date.now },
    revokedAt: Date,
    expiresAt: { type: Date, required: true, index: true },
  },
  { timestamps: true }
);

authSessionSchema.index({ user: 1, revokedAt: 1, expiresAt: 1 });

export const AuthSession = mongoose.model<IAuthSession>('AuthSession', authSessionSchema);

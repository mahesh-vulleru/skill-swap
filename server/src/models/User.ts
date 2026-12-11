import mongoose, { Document, Schema } from 'mongoose';

export type UserRole = 'learner' | 'mentor' | 'learner_mentor' | 'admin';

export interface ISkillItem {
  name: string;
  category: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
  description?: string;
}

export interface IUser extends Document {
  name: string;
  email: string;
  password?: string;
  avatar: string;
  coverImage?: string;
  bio: string;
  location: string;
  timezone: string;
  adminDigestPreferences?: {
    highPriorityTickets: boolean;
    moderationFlags: boolean;
    systemWarnings: boolean;
  };
  twoFactorEnabled?: boolean;
  twoFactorSecretEncrypted?: string;
  twoFactorSecretIv?: string;
  twoFactorSecretTag?: string;
  pendingTwoFactorSecretEncrypted?: string;
  pendingTwoFactorSecretIv?: string;
  pendingTwoFactorSecretTag?: string;
  recoveryCodeHashes?: string[];
  securityVersion?: number;
  role: UserRole;
  credits: number;
  rating: number;
  reputationScore: number;
  reviewCount: number;
  sessionsCompleted: number;
  skillsOffered: ISkillItem[];
  skillsWanted: ISkillItem[];
  availability: string;
  status: 'active' | 'inactive';
  badges: string[];
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    avatar: {
      type: String,
      default: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
    },
    coverImage: {
      type: String,
      default: 'https://images.unsplash.com/photo-1557683316-973673baf926?auto=format&fit=crop&w=1200&q=80',
    },
    bio: { type: String, default: 'Passionate about learning and exchanging skills on SkillSwap!' },
    location: { type: String, default: 'San Francisco, CA' },
    timezone: { type: String, default: 'UTC' },
    adminDigestPreferences: {
      highPriorityTickets: { type: Boolean, default: true },
      moderationFlags: { type: Boolean, default: true },
      systemWarnings: { type: Boolean, default: true },
    },
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorSecretEncrypted: { type: String, select: false },
    twoFactorSecretIv: { type: String, select: false },
    twoFactorSecretTag: { type: String, select: false },
    pendingTwoFactorSecretEncrypted: { type: String, select: false },
    pendingTwoFactorSecretIv: { type: String, select: false },
    pendingTwoFactorSecretTag: { type: String, select: false },
    recoveryCodeHashes: { type: [String], default: [], select: false },
    securityVersion: { type: Number, default: 0 },
    role: {
      type: String,
      enum: ['learner', 'mentor', 'learner_mentor', 'admin'],
      default: 'learner_mentor',
      index: true,
    },
    credits: { type: Number, default: 30, min: 0 },
    rating: { type: Number, default: 4.9, min: 0, max: 5 },
    reputationScore: { type: Number, default: 120 },
    reviewCount: { type: Number, default: 0, min: 0 },
    sessionsCompleted: { type: Number, default: 0, min: 0 },
    skillsOffered: [
      {
        name: { type: String, required: true },
        category: { type: String, required: true },
        level: {
          type: String,
          enum: ['Beginner', 'Intermediate', 'Advanced', 'Expert'],
          default: 'Intermediate',
        },
        description: { type: String },
      },
    ],
    skillsWanted: [
      {
        name: { type: String, required: true },
        category: { type: String, required: true },
        level: {
          type: String,
          enum: ['Beginner', 'Intermediate', 'Advanced', 'Expert'],
          default: 'Beginner',
        },
        description: { type: String },
      },
    ],
    availability: { type: String, default: 'Weekdays after 6 PM, Weekends' },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
    badges: { type: [String], default: ['Top Mentor', 'Active Learner', 'Community Star'] },
  },
  { timestamps: true }
);

UserSchema.index({ 'skillsOffered.name': 1 });
UserSchema.index({ 'skillsWanted.name': 1 });
UserSchema.index({ rating: -1, reputationScore: -1 });

export const User = mongoose.model<IUser>('User', UserSchema);


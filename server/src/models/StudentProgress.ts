import mongoose, { Document, Schema } from 'mongoose';

export interface IStudentMilestone {
  _id?: mongoose.Types.ObjectId;
  title: string;
  skill?: string;
  completed: boolean;
  completedAt?: Date | null;
}

export interface IMentorNote {
  _id?: mongoose.Types.ObjectId;
  content: string;
  createdAt: Date;
}

export interface IStudentProgress extends Document {
  mentor: mongoose.Types.ObjectId;
  student: mongoose.Types.ObjectId;
  learningGoals: string[];
  milestones: IStudentMilestone[];
  notes: IMentorNote[];
  createdAt: Date;
  updatedAt: Date;
}

const milestoneSchema = new Schema<IStudentMilestone>(
  {
    title: { type: String, required: true, trim: true },
    skill: { type: String, trim: true, default: 'General' },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { _id: true }
);

const noteSchema = new Schema<IMentorNote>(
  {
    content: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const studentProgressSchema = new Schema<IStudentProgress>(
  {
    mentor: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    learningGoals: { type: [String], default: [] },
    milestones: { type: [milestoneSchema], default: [] },
    notes: { type: [noteSchema], default: [] },
  },
  { timestamps: true }
);

studentProgressSchema.index({ mentor: 1, student: 1 }, { unique: true });

export const StudentProgress = mongoose.model<IStudentProgress>('StudentProgress', studentProgressSchema);

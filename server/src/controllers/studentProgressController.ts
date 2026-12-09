import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/authMiddleware';
import { StudentProgress } from '../models/StudentProgress';
import {
  getMentorStudentsProgress,
  getStudentProgressDetail,
} from '../services/studentProgressService';

const isValidId = (id: unknown): id is string =>
  typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);

export const listMentorStudentsProgress = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const mentorId = req.user?._id?.toString();
    if (!mentorId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const students = await getMentorStudentsProgress(mentorId);
    res.status(200).json({ success: true, count: students.length, students });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching student progress.',
    });
  }
};

export const getMentorStudentProgressById = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const mentorId = req.user?._id?.toString();
    if (!mentorId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const { studentId } = req.params;
    if (!isValidId(studentId)) {
      res.status(400).json({ success: false, message: 'Invalid student ID.' });
      return;
    }

    const detail = await getStudentProgressDetail(mentorId, studentId);
    if (!detail) {
      res.status(404).json({ success: false, message: 'Student progress record not found for this mentor.' });
      return;
    }

    res.status(200).json({ success: true, student: detail });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching student progress detail.',
    });
  }
};

export const updateStudentGoals = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const mentorId = req.user?._id?.toString();
    if (!mentorId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    const { studentId } = req.params;
    if (!isValidId(studentId)) {
      res.status(400).json({ success: false, message: 'Invalid student ID.' });
      return;
    }

    const goals = Array.isArray(req.body?.learningGoals)
      ? req.body.learningGoals.map((g: unknown) => String(g).trim()).filter(Boolean)
      : null;

    if (!goals) {
      res.status(400).json({ success: false, message: 'learningGoals must be an array of strings.' });
      return;
    }

    const doc = await StudentProgress.findOneAndUpdate(
      { mentor: mentorId, student: studentId },
      { $set: { learningGoals: goals } },
      { upsert: true, new: true }
    );

    res.status(200).json({ success: true, learningGoals: doc.learningGoals });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating learning goals.' });
  }
};

export const addStudentMilestone = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const mentorId = req.user?._id?.toString();
    if (!mentorId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    const { studentId } = req.params;
    if (!isValidId(studentId)) {
      res.status(400).json({ success: false, message: 'Invalid student ID.' });
      return;
    }

    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const skill = typeof req.body?.skill === 'string' ? req.body.skill.trim() : 'General';
    if (title.length < 2) {
      res.status(400).json({ success: false, message: 'Milestone title must be at least 2 characters.' });
      return;
    }

    const doc = await StudentProgress.findOneAndUpdate(
      { mentor: mentorId, student: studentId },
      { $push: { milestones: { title, skill, completed: false, completedAt: null } } },
      { upsert: true, new: true }
    );

    res.status(201).json({ success: true, milestones: doc.milestones });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error adding milestone.' });
  }
};

export const toggleStudentMilestone = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const mentorId = req.user?._id?.toString();
    if (!mentorId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    const { studentId, milestoneId } = req.params;
    if (!isValidId(studentId) || !isValidId(milestoneId)) {
      res.status(400).json({ success: false, message: 'Invalid student or milestone ID.' });
      return;
    }

    const completed = Boolean(req.body?.completed);
    const doc = await StudentProgress.findOne({ mentor: mentorId, student: studentId });
    if (!doc) {
      res.status(404).json({ success: false, message: 'Progress record not found.' });
      return;
    }

    const milestone = doc.milestones.find((m) => String(m._id) === milestoneId);
    if (!milestone) {
      res.status(404).json({ success: false, message: 'Milestone not found.' });
      return;
    }

    milestone.completed = completed;
    milestone.completedAt = completed ? new Date() : null;
    await doc.save();

    res.status(200).json({ success: true, milestones: doc.milestones });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating milestone.' });
  }
};

export const addMentorNote = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const mentorId = req.user?._id?.toString();
    if (!mentorId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    const { studentId } = req.params;
    if (!isValidId(studentId)) {
      res.status(400).json({ success: false, message: 'Invalid student ID.' });
      return;
    }

    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (content.length < 2) {
      res.status(400).json({ success: false, message: 'Note content must be at least 2 characters.' });
      return;
    }

    const doc = await StudentProgress.findOneAndUpdate(
      { mentor: mentorId, student: studentId },
      { $push: { notes: { content, createdAt: new Date() } } },
      { upsert: true, new: true }
    );

    res.status(201).json({ success: true, notes: doc.notes });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error adding mentor note.' });
  }
};

import mongoose from 'mongoose';
import { ExchangeRequest } from '../models/ExchangeRequest';
import { Session } from '../models/Session';
import { StudentProgress } from '../models/StudentProgress';
import { User } from '../models/User';

export interface SkillProgressItem {
  skill: string;
  progress: number;
  completedLessons: number;
  pendingLessons: number;
}

export interface StudentProgressSummary {
  studentId: string;
  name: string;
  email: string;
  avatar?: string;
  enrolledSkills: string[];
  learningGoals: string[];
  overallProgress: number;
  completedLessons: number;
  pendingLessons: number;
  totalSessions: number;
  milestonesCompleted: number;
  milestonesTotal: number;
  lastActivity: string | null;
  status: 'Active' | 'Completed' | 'New';
  skillBreakdown: SkillProgressItem[];
}

export const computeOverallProgress = (
  completedSessions: number,
  totalSessions: number,
  completedMilestones: number,
  totalMilestones: number
): number => {
  const totalUnits = totalSessions + totalMilestones;
  if (totalUnits <= 0) return 0;
  return Math.min(100, Math.round(((completedSessions + completedMilestones) / totalUnits) * 100));
};

export const getMentorStudentsProgress = async (
  mentorId: string
): Promise<StudentProgressSummary[]> => {
  const mentorObjId = new mongoose.Types.ObjectId(mentorId);

  const [sessions, exchanges, progressDocs] = await Promise.all([
    Session.find({ mentor: mentorObjId }).sort({ createdAt: -1 }).lean(),
    ExchangeRequest.find({
      $or: [{ sender: mentorObjId }, { receiver: mentorObjId }],
      status: { $in: ['accepted', 'completed'] },
    }).lean(),
    StudentProgress.find({ mentor: mentorObjId }).lean(),
  ]);

  const studentIds = new Set<string>();
  for (const s of sessions) {
    if (s.learner) studentIds.add(String(s.learner));
  }
  for (const ex of exchanges) {
    const sender = String(ex.sender);
    const receiver = String(ex.receiver);
    if (sender !== mentorId) studentIds.add(sender);
    if (receiver !== mentorId) studentIds.add(receiver);
  }

  if (studentIds.size === 0) return [];

  const students = await User.find({ _id: { $in: Array.from(studentIds) } })
    .select('name email avatar skillsWanted')
    .lean();

  const progressMap = new Map<string, any>();
  for (const doc of progressDocs) {
    progressMap.set(String(doc.student), doc);
  }

  return students.map((st: any) => {
    const sid = String(st._id);
    const stSessions = sessions.filter((s: any) => String(s.learner) === sid);
    const stExchanges = exchanges.filter(
      (e: any) => String(e.sender) === sid || String(e.receiver) === sid
    );
    const progDoc = progressMap.get(sid);

    const skillSet = new Set<string>();
    const skillStats = new Map<string, { completed: number; pending: number }>();

    for (const s of stSessions) {
      const sk = s.skill || s.topic || 'General';
      skillSet.add(sk);
      const entry = skillStats.get(sk) || { completed: 0, pending: 0 };
      if (s.status === 'completed') entry.completed += 1;
      else if (s.status === 'upcoming' || s.status === 'ongoing') entry.pending += 1;
      skillStats.set(sk, entry);
    }

    for (const ex of stExchanges) {
      const sk = ex.skillWanted || ex.skillOffered;
      if (sk) skillSet.add(sk);
    }

    const milestones = Array.isArray(progDoc?.milestones) ? progDoc.milestones : [];
    const milestonesCompleted = milestones.filter((m: any) => m.completed).length;
    const completedLessons = stSessions.filter((s: any) => s.status === 'completed').length;
    const pendingLessons = stSessions.filter(
      (s: any) => s.status === 'upcoming' || s.status === 'ongoing'
    ).length;

    const overallProgress = computeOverallProgress(
      completedLessons,
      stSessions.length,
      milestonesCompleted,
      milestones.length
    );

    const status: 'Active' | 'Completed' | 'New' =
      overallProgress === 100 && (stSessions.length > 0 || milestones.length > 0)
        ? 'Completed'
        : stSessions.length === 0 && milestones.length === 0
          ? 'New'
          : 'Active';

    const lastSessionDate = stSessions[0]?.createdAt ? new Date(stSessions[0].createdAt).toISOString() : null;
    const lastProgDate = progDoc?.updatedAt ? new Date(progDoc.updatedAt).toISOString() : null;
    const lastActivity =
      lastSessionDate && lastProgDate
        ? lastSessionDate > lastProgDate
          ? lastSessionDate
          : lastProgDate
        : lastSessionDate || lastProgDate;

    const skillBreakdown: SkillProgressItem[] = Array.from(skillSet).map((skill) => {
      const stat = skillStats.get(skill) || { completed: 0, pending: 0 };
      const tot = stat.completed + stat.pending;
      return {
        skill,
        completedLessons: stat.completed,
        pendingLessons: stat.pending,
        progress: tot > 0 ? Math.round((stat.completed / tot) * 100) : 0,
      };
    });

    const defaultGoals = Array.isArray(st.skillsWanted)
      ? st.skillsWanted.map((w: any) => `Master ${w.name}`).slice(0, 3)
      : [];

    return {
      studentId: sid,
      name: st.name,
      email: st.email,
      avatar: st.avatar,
      enrolledSkills: Array.from(skillSet),
      learningGoals:
        Array.isArray(progDoc?.learningGoals) && progDoc.learningGoals.length > 0
          ? progDoc.learningGoals
          : defaultGoals,
      overallProgress,
      completedLessons,
      pendingLessons,
      totalSessions: stSessions.length,
      milestonesCompleted,
      milestonesTotal: milestones.length,
      lastActivity,
      status,
      skillBreakdown,
    };
  });
};

export const getStudentProgressDetail = async (mentorId: string, studentId: string) => {
  const summaries = await getMentorStudentsProgress(mentorId);
  const summary = summaries.find((s) => s.studentId === studentId);
  if (!summary) return null;

  const mentorObjId = new mongoose.Types.ObjectId(mentorId);
  const studentObjId = new mongoose.Types.ObjectId(studentId);

  const [sessions, progDoc] = await Promise.all([
    Session.find({ mentor: mentorObjId, learner: studentObjId }).sort({ date: -1 }).lean(),
    StudentProgress.findOne({ mentor: mentorObjId, student: studentObjId }).lean(),
  ]);

  const milestones = Array.isArray(progDoc?.milestones) ? progDoc.milestones : [];
  const notes = Array.isArray(progDoc?.notes) ? progDoc.notes : [];

  const completedTopics = sessions
    .filter((s: any) => s.status === 'completed')
    .map((s: any) => ({ id: String(s._id), topic: s.topic, skill: s.skill, date: s.date }));

  const pendingTopics = sessions
    .filter((s: any) => s.status === 'upcoming' || s.status === 'ongoing')
    .map((s: any) => ({ id: String(s._id), topic: s.topic, skill: s.skill, date: s.date }));

  // Build 4-week activity summary from real session dates
  const weeklyMap = new Map<string, number>();
  for (const s of sessions) {
    if (s.status !== 'completed') continue;
    const d = s.date ? String(s.date).slice(0, 7) : 'Recent';
    weeklyMap.set(d, (weeklyMap.get(d) || 0) + 1);
  }
  const weeklyProgress = Array.from(weeklyMap.entries()).map(([period, completed]) => ({
    period,
    completed,
  }));

  return {
    ...summary,
    milestones,
    notes,
    completedTopics,
    pendingTopics,
    sessionHistory: sessions.map((s: any) => ({
      _id: String(s._id),
      skill: s.skill,
      topic: s.topic,
      date: s.date,
      time: s.time,
      status: s.status,
    })),
    weeklyProgress,
  };
};

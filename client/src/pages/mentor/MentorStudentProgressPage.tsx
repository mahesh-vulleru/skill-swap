import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  CheckCircle2,
  Clock,
  Award,
  Search,
  RefreshCw,
  AlertCircle,
  Plus,
  FileText,
  Target,
  BarChart3,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Header } from '../../components/layout/Header';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Avatar } from '../../components/common/Avatar';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Textarea } from '../../components/common/Textarea';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { SkeletonRow } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';

interface SkillProgressItem {
  skill: string;
  progress: number;
  completedLessons: number;
  pendingLessons: number;
}

interface StudentProgressSummary {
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

interface StudentProgressDetail extends StudentProgressSummary {
  milestones: Array<{ _id: string; title: string; skill?: string; completed: boolean; completedAt?: string | null }>;
  notes: Array<{ _id: string; content: string; createdAt: string }>;
  completedTopics: Array<{ id: string; topic: string; skill: string; date: string }>;
  pendingTopics: Array<{ id: string; topic: string; skill: string; date: string }>;
  sessionHistory: Array<{ _id: string; skill: string; topic: string; date: string; time: string; status: string }>;
  weeklyProgress: Array<{ period: string; completed: number }>;
}

export const MentorStudentProgressPage: React.FC = () => {
  const toast = useToast();
  const [students, setStudents] = useState<StudentProgressSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Completed' | 'New'>('All');

  const [selectedStudent, setSelectedStudent] = useState<StudentProgressDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [goalsInput, setGoalsInput] = useState('');
  const [saving, setSaving] = useState(false);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/mentor/students/progress');
      if (res.data?.success && Array.isArray(res.data.students)) {
        setStudents(res.data.students);
      } else {
        setError(res.data?.message || 'Unable to load student progress.');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Unable to load student progress.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const openStudentDetail = async (studentId: string) => {
    setDetailLoading(true);
    try {
      const res = await api.get(`/mentor/students/${studentId}/progress`);
      if (res.data?.success && res.data.student) {
        setSelectedStudent(res.data.student);
        setGoalsInput((res.data.student.learningGoals || []).join(', '));
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to load student details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || newMilestoneTitle.trim().length < 2) return;
    setSaving(true);
    try {
      const res = await api.post(`/mentor/students/${selectedStudent.studentId}/milestones`, {
        title: newMilestoneTitle.trim(),
        skill: selectedStudent.enrolledSkills[0] || 'General',
      });
      if (res.data?.success) {
        setSelectedStudent({ ...selectedStudent, milestones: res.data.milestones });
        setNewMilestoneTitle('');
        toast.success('Milestone added.');
        void loadStudents();
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to add milestone.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMilestone = async (milestoneId: string, completed: boolean) => {
    if (!selectedStudent) return;
    try {
      const res = await api.patch(
        `/mentor/students/${selectedStudent.studentId}/milestones/${milestoneId}`,
        { completed }
      );
      if (res.data?.success) {
        setSelectedStudent({ ...selectedStudent, milestones: res.data.milestones });
        void loadStudents();
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update milestone.');
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || newNoteContent.trim().length < 2) return;
    setSaving(true);
    try {
      const res = await api.post(`/mentor/students/${selectedStudent.studentId}/notes`, {
        content: newNoteContent.trim(),
      });
      if (res.data?.success) {
        setSelectedStudent({ ...selectedStudent, notes: res.data.notes });
        setNewNoteContent('');
        toast.success('Mentor note saved.');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to save note.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateGoals = async () => {
    if (!selectedStudent) return;
    const learningGoals = goalsInput
      .split(',')
      .map((g) => g.trim())
      .filter(Boolean);
    setSaving(true);
    try {
      const res = await api.put(`/mentor/students/${selectedStudent.studentId}/goals`, {
        learningGoals,
      });
      if (res.data?.success) {
        setSelectedStudent({ ...selectedStudent, learningGoals: res.data.learningGoals });
        toast.success('Learning goals updated.');
        void loadStudents();
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update goals.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    return students.filter((st) => {
      const matchesStatus = statusFilter === 'All' || st.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        st.name.toLowerCase().includes(q) ||
        st.enrolledSkills.some((sk) => sk.toLowerCase().includes(q));
      return matchesStatus && matchesSearch;
    });
  }, [students, search, statusFilter]);

  const avgProgress = useMemo(() => {
    if (students.length === 0) return 0;
    return Math.round(students.reduce((s, st) => s + st.overallProgress, 0) / students.length);
  }, [students]);

  const totalMilestonesDone = useMemo(
    () => students.reduce((s, st) => s + st.milestonesCompleted, 0),
    [students]
  );

  const totalSessions = useMemo(
    () => students.reduce((s, st) => s + st.totalSessions, 0),
    [students]
  );

  return (
    <div className="min-h-screen bg-[#FAF6EF] flex flex-col">
      <Header
        title="Student Progress Tracker"
        subtitle="Monitor mentee milestones, lesson completion, learning goals, and mentoring notes"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        <Breadcrumbs
          items={[
            { label: 'Mentor Hub', href: '/mentor/dashboard' },
            { label: 'Student Progress' },
          ]}
        />

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-5 bg-white">
            <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
              <span>Tracked Students</span>
              <Users className="w-4 h-4 text-orange-600" />
            </div>
            <p className="text-2xl font-extrabold text-stone-900 mt-1">{students.length}</p>
          </Card>
          <Card className="p-5 bg-white">
            <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
              <span>Average Progress</span>
              <BarChart3 className="w-4 h-4 text-orange-600" />
            </div>
            <p className="text-2xl font-extrabold text-stone-900 mt-1">{avgProgress}%</p>
          </Card>
          <Card className="p-5 bg-white">
            <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
              <span>Milestones Completed</span>
              <Award className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">{totalMilestonesDone}</p>
          </Card>
          <Card className="p-5 bg-white">
            <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
              <span>Total Sessions</span>
              <Clock className="w-4 h-4 text-forest-700" />
            </div>
            <p className="text-2xl font-extrabold text-stone-900 mt-1">{totalSessions}</p>
          </Card>
        </div>

        {/* Search & Filter */}
        <div className="p-4 bg-white rounded-2xl border border-stone-200/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student or skill..."
              className="w-full pl-10 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            {(['All', 'Active', 'Completed', 'New'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  statusFilter === tab ? 'bg-orange-500 text-white' : 'bg-stone-100 text-stone-600'
                }`}
              >
                {tab}
              </button>
            ))}
            <Button
              size="sm"
              variant="outline"
              onClick={() => void loadStudents()}
              disabled={loading}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Refresh
            </Button>
          </div>
        </div>

        {error && (
          <Card className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
            <span className="flex items-center gap-2"><AlertCircle className="w-4 h-4" /> {error}</span>
            <Button size="sm" variant="outline" onClick={() => void loadStudents()}>Retry</Button>
          </Card>
        )}

        {/* Students Grid */}
        <Card className="p-6 bg-white">
          {loading ? (
            <div className="space-y-3"><SkeletonRow /><SkeletonRow /><SkeletonRow /></div>
          ) : filtered.length === 0 ? (
            <p className="text-xs text-stone-500 py-10 text-center">
              No students matched. Accept an exchange request or schedule a mentoring session to track student progress.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map((st) => (
                <div key={st.studentId} className="p-4 rounded-xl border border-stone-200/80 bg-[#FAF6EF]/50 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={st.avatar} name={st.name} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-stone-900 truncate">{st.name}</p>
                        <p className="text-[11px] text-stone-500 truncate">
                          {st.enrolledSkills.join(', ') || 'No enrolled skills yet'}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={st.status === 'Completed' ? 'forest' : st.status === 'Active' ? 'amber' : 'stone'}
                      size="sm"
                    >
                      {st.status}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 rounded-full bg-stone-200 overflow-hidden">
                      <div className="h-full bg-orange-500 rounded-full" style={{ width: `${st.overallProgress}%` }} />
                    </div>
                    <span className="text-xs font-bold text-stone-800 tabular-nums">{st.overallProgress}%</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] text-stone-600">
                    <span>Completed: <strong>{st.completedLessons}</strong></span>
                    <span>Pending: <strong>{st.pendingLessons}</strong></span>
                    <span>Sessions: <strong>{st.totalSessions}</strong></span>
                  </div>

                  <div className="pt-2 border-t border-stone-200/60 flex items-center justify-between">
                    <span className="text-[10px] text-stone-400">
                      {st.lastActivity ? `Last active: ${new Date(st.lastActivity).toLocaleDateString()}` : 'No activity yet'}
                    </span>
                    <Button size="sm" variant="primary" onClick={() => void openStudentDetail(st.studentId)}>
                      View Details
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Student Progress Detail Modal */}
      <Modal
        isOpen={Boolean(selectedStudent) || detailLoading}
        onClose={() => setSelectedStudent(null)}
        title={selectedStudent ? `${selectedStudent.name} — Progress Details` : 'Loading Student Progress...'}
      >
        {detailLoading || !selectedStudent ? (
          <div className="space-y-3 py-4"><SkeletonRow /><SkeletonRow /></div>
        ) : (
          <div className="space-y-5 max-h-[75vh] overflow-y-auto pr-1 text-xs">
            {/* Skill Breakdown */}
            <div>
              <h4 className="font-bold text-stone-900 mb-2">Skill Progress</h4>
              <div className="space-y-2">
                {selectedStudent.skillBreakdown.map((sk) => (
                  <div key={sk.skill} className="p-2.5 rounded-lg bg-[#FAF6EF] border border-stone-200/70">
                    <div className="flex justify-between font-semibold mb-1">
                      <span>{sk.skill}</span>
                      <span>{sk.progress}% ({sk.completedLessons}/{sk.completedLessons + sk.pendingLessons})</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-stone-200 overflow-hidden">
                      <div className="h-full bg-orange-500 rounded-full" style={{ width: `${sk.progress}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Weekly Progress Chart */}
            {selectedStudent.weeklyProgress.length > 0 && (
              <div>
                <h4 className="font-bold text-stone-900 mb-2">Session Completion Trend</h4>
                <div className="h-36 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={selectedStudent.weeklyProgress}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="period" fontSize={10} />
                      <YAxis allowDecimals={false} fontSize={10} />
                      <Tooltip />
                      <Bar dataKey="completed" fill="#F97316" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Learning Goals */}
            <div>
              <h4 className="font-bold text-stone-900 mb-2 flex items-center gap-1.5">
                <Target className="w-4 h-4 text-orange-600" /> Learning Goals (comma-separated)
              </h4>
              <div className="flex gap-2">
                <Input value={goalsInput} onChange={(e) => setGoalsInput(e.target.value)} />
                <Button size="sm" variant="primary" isLoading={saving} onClick={handleUpdateGoals}>
                  Save
                </Button>
              </div>
            </div>

            {/* Milestones */}
            <div>
              <h4 className="font-bold text-stone-900 mb-2">Milestones</h4>
              <form onSubmit={handleAddMilestone} className="flex gap-2 mb-2">
                <Input
                  placeholder="Add milestone..."
                  value={newMilestoneTitle}
                  onChange={(e) => setNewMilestoneTitle(e.target.value)}
                />
                <Button type="submit" size="sm" variant="primary" isLoading={saving} leftIcon={<Plus className="w-3.5 h-3.5" />}>
                  Add
                </Button>
              </form>
              <div className="space-y-1.5">
                {selectedStudent.milestones.map((m) => (
                  <label key={m._id} className="flex items-center gap-2 p-2 rounded-lg bg-stone-50 border border-stone-100 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={m.completed}
                      onChange={(e) => void handleToggleMilestone(m._id, e.target.checked)}
                    />
                    <span className={m.completed ? 'line-through text-stone-400' : 'text-stone-800 font-medium'}>
                      {m.title}
                    </span>
                    {m.completed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 ml-auto" />}
                  </label>
                ))}
              </div>
            </div>

            {/* Mentor-only Notes */}
            <div>
              <h4 className="font-bold text-stone-900 mb-2 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-orange-600" /> Mentor Notes (Private to Mentor)
              </h4>
              <form onSubmit={handleAddNote} className="space-y-2 mb-2">
                <Textarea
                  placeholder="Add mentoring note..."
                  value={newNoteContent}
                  onChange={(e) => setNewNoteContent(e.target.value)}
                  rows={2}
                />
                <Button type="submit" size="sm" variant="outline" isLoading={saving}>
                  Save Note
                </Button>
              </form>
              <div className="space-y-1.5">
                {selectedStudent.notes.map((n) => (
                  <div key={n._id} className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200/70">
                    <p className="text-stone-800">{n.content}</p>
                    <p className="text-[10px] text-stone-400 mt-0.5">{new Date(n.createdAt).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

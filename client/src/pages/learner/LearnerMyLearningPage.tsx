import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  PlayCircle,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  GraduationCap,
} from 'lucide-react';
import { Header } from '../../components/layout/Header';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { SkeletonRow } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';

type LearningStatus = 'In Progress' | 'Completed' | 'Not Started';

interface LearningItem {
  id: string;
  skillName: string;
  category: string;
  mentorName: string;
  mentorId?: string;
  progress: number;
  status: LearningStatus;
  sessionsCompleted: number;
  upcomingSessionDate?: string;
}

interface CompletedSessionItem {
  _id: string;
  skill: string;
  topic: string;
  date: string;
  time: string;
  mentor?: { name?: string };
}

export const LearnerMyLearningPage: React.FC = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<LearningItem[]>([]);
  const [history, setHistory] = useState<CompletedSessionItem[]>([]);
  const [filter, setFilter] = useState<'All' | LearningStatus>('All');
  const [selectedItem, setSelectedItem] = useState<LearningItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLearning = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [exRes, sessRes] = await Promise.all([
        api.get('/exchanges'),
        api.get('/sessions'),
      ]);

      const exchanges = Array.isArray(exRes?.data?.exchanges) ? exRes.data.exchanges : [];
      const sessions = Array.isArray(sessRes?.data?.sessions) ? sessRes.data.sessions : [];

      const map = new Map<string, LearningItem>();

      for (const ex of exchanges) {
        if (ex.status === 'accepted' || ex.status === 'completed') {
          const name = ex.skillWanted || ex.skillOffered || 'Skill Exchange';
          const isCompleted = ex.status === 'completed';
          map.set(name, {
            id: ex._id,
            skillName: name,
            category: 'Exchange',
            mentorName: ex.receiver?.name || ex.sender?.name || 'Mentor',
            mentorId: ex.receiver?._id || ex.sender?._id,
            progress: isCompleted ? 100 : 50,
            status: isCompleted ? 'Completed' : 'In Progress',
            sessionsCompleted: isCompleted ? 1 : 0,
          });
        }
      }

      const completedList: CompletedSessionItem[] = [];
      for (const s of sessions) {
        const key = s.skill || s.topic;
        if (!key) continue;
        const isCompleted = s.status === 'completed';
        if (isCompleted) {
          completedList.push(s);
        }
        const existing = map.get(key);
        if (!existing) {
          map.set(key, {
            id: s._id,
            skillName: key,
            category: 'Mentoring',
            mentorName: s.mentor?.name || 'Mentor',
            mentorId: s.mentor?._id,
            progress: isCompleted ? 100 : 40,
            status: isCompleted ? 'Completed' : 'In Progress',
            sessionsCompleted: isCompleted ? 1 : 0,
            upcomingSessionDate: !isCompleted ? `${s.date} ${s.time}` : undefined,
          });
        } else {
          if (isCompleted) {
            existing.sessionsCompleted += 1;
            existing.progress = 100;
            existing.status = 'Completed';
          } else if (!existing.upcomingSessionDate) {
            existing.upcomingSessionDate = `${s.date} ${s.time}`;
          }
        }
      }

      for (const want of user?.skillsWanted || []) {
        if (want?.name && !map.has(want.name)) {
          map.set(want.name, {
            id: `want-${want.name}`,
            skillName: want.name,
            category: want.category || 'General',
            mentorName: 'Not assigned yet',
            progress: 0,
            status: 'Not Started',
            sessionsCompleted: 0,
          });
        }
      }

      setItems(Array.from(map.values()));
      setHistory(completedList.slice(0, 8));
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Unable to load your learning progress.');
    } finally {
      setLoading(false);
    }
  }, [user?.skillsWanted]);

  useEffect(() => {
    void loadLearning();
  }, [loadLearning]);

  const filteredItems = useMemo(
    () => (filter === 'All' ? items : items.filter((i) => i.status === filter)),
    [items, filter]
  );

  const overallProgress = useMemo(() => {
    if (items.length === 0) return 0;
    return Math.round(items.reduce((sum, i) => sum + i.progress, 0) / items.length);
  }, [items]);

  const completedCount = items.filter((i) => i.status === 'Completed').length;
  const inProgressCount = items.filter((i) => i.status === 'In Progress').length;
  const notStartedCount = items.filter((i) => i.status === 'Not Started').length;

  return (
    <div className="min-h-screen bg-[#FAF6EF] flex flex-col">
      <Header
        title="My Learning"
        subtitle="Track enrolled skills, active mentoring progress, and completed learning history"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        <Breadcrumbs
          items={[
            { label: 'Learner Hub', href: '/learner/dashboard' },
            { label: 'My Learning' },
          ]}
        />

        {/* Overall Progress Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-5 bg-white">
            <p className="text-xs font-semibold text-stone-500">Overall Progress</p>
            <p className="text-2xl font-extrabold text-stone-900 mt-1">{overallProgress}%</p>
            <div className="mt-2.5 h-2 rounded-full bg-stone-100 overflow-hidden">
              <div className="h-full bg-orange-500 rounded-full" style={{ width: `${overallProgress}%` }} />
            </div>
          </Card>
          <Card className="p-5 bg-white">
            <p className="text-xs font-semibold text-stone-500">In Progress</p>
            <p className="text-2xl font-extrabold text-amber-700 mt-1">{inProgressCount}</p>
            <p className="text-[11px] text-stone-400 mt-1">Active skills & sessions</p>
          </Card>
          <Card className="p-5 bg-white">
            <p className="text-xs font-semibold text-stone-500">Completed</p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">{completedCount}</p>
            <p className="text-[11px] text-stone-400 mt-1">Finished learning paths</p>
          </Card>
          <Card className="p-5 bg-white">
            <p className="text-xs font-semibold text-stone-500">Not Started</p>
            <p className="text-2xl font-extrabold text-stone-700 mt-1">{notStartedCount}</p>
            <p className="text-[11px] text-stone-400 mt-1">Saved wanted skills</p>
          </Card>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-white border border-stone-200/80">
            {(['All', 'In Progress', 'Completed', 'Not Started'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filter === tab
                    ? 'bg-orange-500 text-white'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadLearning()}
            disabled={loading}
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
          >
            Refresh
          </Button>
        </div>

        {error && (
          <Card className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4" /> {error}
            </span>
            <Button size="sm" variant="outline" onClick={() => void loadLearning()}>
              Retry
            </Button>
          </Card>
        )}

        {/* Enrolled Skills List */}
        <Card className="p-6 bg-white">
          <h3 className="text-base font-bold text-stone-900 mb-4 flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-orange-600" /> Enrolled & Tracked Skills
          </h3>

          {loading ? (
            <div className="space-y-3"><SkeletonRow /><SkeletonRow /><SkeletonRow /></div>
          ) : filteredItems.length === 0 ? (
            <div className="py-10 text-center">
              <BookOpen className="w-8 h-8 text-stone-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-stone-700">No skills in this category</p>
              <p className="text-xs text-stone-500 mt-1 mb-4">
                Explore skills and request an exchange to start learning.
              </p>
              <Link to="/explore-skills">
                <Button size="sm" variant="primary" rightIcon={<ArrowRight className="w-4 h-4" />}>
                  Explore Skills
                </Button>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-stone-200/80 bg-[#FAF6EF]/50 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-stone-900">{item.skillName}</p>
                      <p className="text-xs text-stone-500 mt-0.5">
                        {item.category} • Mentor: {item.mentorName}
                      </p>
                    </div>
                    <Badge
                      variant={
                        item.status === 'Completed'
                          ? 'forest'
                          : item.status === 'In Progress'
                            ? 'amber'
                            : 'stone'
                      }
                      size="sm"
                    >
                      {item.status}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 rounded-full bg-stone-200 overflow-hidden">
                      <div
                        className="h-full bg-orange-500 rounded-full"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold text-stone-700 tabular-nums">{item.progress}%</span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-stone-200/60">
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="text-xs font-semibold text-stone-700 hover:text-orange-600"
                    >
                      Skill Details
                    </button>
                    <Link
                      to={item.status === 'Not Started' ? '/explore-skills' : '/schedule-session'}
                      className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline"
                    >
                      <PlayCircle className="w-3.5 h-3.5" />
                      {item.status === 'Completed' ? 'Review / Rebook' : 'Continue Learning'}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Learning History */}
        <Card className="p-6 bg-white">
          <h3 className="text-base font-bold text-stone-900 mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-orange-600" /> Completed Learning History
          </h3>
          {history.length === 0 ? (
            <p className="text-xs text-stone-500 py-4 text-center">No completed sessions yet.</p>
          ) : (
            <div className="space-y-2.5">
              {history.map((h) => (
                <div
                  key={h._id}
                  className="p-3 rounded-xl border border-stone-100 bg-[#FAF6EF]/40 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <p className="font-bold text-stone-900">{h.skill} — {h.topic}</p>
                      <p className="text-stone-500">Mentor: {h.mentor?.name || 'Mentor'}</p>
                    </div>
                  </div>
                  <span className="text-stone-400">{h.date}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={selectedItem?.skillName || 'Skill Details'}
      >
        {selectedItem && (
          <div className="space-y-3 text-xs text-stone-700">
            <p><strong>Category:</strong> {selectedItem.category}</p>
            <p><strong>Mentor:</strong> {selectedItem.mentorName}</p>
            <p><strong>Status:</strong> {selectedItem.status}</p>
            <p><strong>Progress:</strong> {selectedItem.progress}%</p>
            <p><strong>Completed Sessions:</strong> {selectedItem.sessionsCompleted}</p>
            {selectedItem.upcomingSessionDate && (
              <p><strong>Next Session:</strong> {selectedItem.upcomingSessionDate}</p>
            )}
            <div className="pt-3 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setSelectedItem(null)}>Close</Button>
              <Link to="/schedule-session">
                <Button variant="primary">Schedule Session</Button>
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

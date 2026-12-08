import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Plus, RefreshCw, Target } from 'lucide-react';
import { Card } from '../../../components/common/Card';
import { Button } from '../../../components/common/Button';
import { Badge } from '../../../components/common/Badge';
import { SkeletonRow } from '../../../components/common/Skeleton';
import { EmptyState } from '../../../components/common/EmptyState';
import { useAuth } from '../../../context/AuthContext';
import { api } from '../../../services/api';
import { ISession } from '../../../types';

interface GoalProgressItem {
  name: string;
  category: string;
  level: string;
  completedCount: number;
  upcomingCount: number;
  progress: number;
}

export const LearningGoalsProgressCard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [sessions, setSessions] = useState<ISession[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/sessions');
      if (res.data?.success) {
        setSessions(Array.isArray(res.data.sessions) ? res.data.sessions : []);
      } else {
        setError(res.data?.message || 'Unable to load session progress.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load session progress.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const goalsWithProgress: GoalProgressItem[] = useMemo(() => {
    const wanted = user?.skillsWanted || [];
    return wanted.map((skill) => {
      const targetKey = skill.name.trim().toLowerCase();
      const matching = sessions.filter((s) =>
        (s.skill || '').trim().toLowerCase().includes(targetKey) ||
        targetKey.includes((s.skill || '').trim().toLowerCase())
      );

      const completedCount = matching.filter((s) => s.status === 'completed').length;
      const upcomingCount = matching.filter(
        (s) => s.status === 'upcoming' || s.status === 'ongoing'
      ).length;

      // Real session-derived milestone progress (each completed = 25%, scheduled = 10%, max 100%)
      const progress = Math.min(100, completedCount * 25 + upcomingCount * 10);

      return {
        name: skill.name,
        category: skill.category,
        level: skill.level,
        completedCount,
        upcomingCount,
        progress,
      };
    });
  }, [user?.skillsWanted, sessions]);

  const overallProgress = useMemo(() => {
    if (goalsWithProgress.length === 0) return 0;
    const sum = goalsWithProgress.reduce((acc, g) => acc + g.progress, 0);
    return Math.round(sum / goalsWithProgress.length);
  }, [goalsWithProgress]);

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-100">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <Target className="w-4 h-4 text-action" />
              My Learning Goals
            </h3>
            {goalsWithProgress.length > 0 && (
              <Badge variant="forest" size="sm">
                {overallProgress}% Overall
              </Badge>
            )}
          </div>
          <p className="text-xs text-stone-500">
            Track milestone progress across your target skills from completed and scheduled sessions
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/profile">
            <Button variant="outline" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />}>
              Add Goal
            </Button>
          </Link>
          <Link to="/profile">
            <Button variant="ghost" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
              View All
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-xs text-amber-800">
          <span>{error} Showing base goal list.</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={fetchSessions}
            leftIcon={<RefreshCw className="w-3 h-3" />}
          >
            Retry
          </Button>
        </div>
      )}

      <div className="mt-4 space-y-3">
        {loading ? (
          <SkeletonRow />
        ) : goalsWithProgress.length === 0 ? (
          <EmptyState
            title="No Learning Goals Added"
            description="Add skills you want to learn in your profile to track milestones and get matched with peer mentors."
            action={{
              label: 'Add Learning Goal',
              onClick: () => navigate('/profile'),
            }}
            className="py-6"
          />
        ) : (
          goalsWithProgress.map((goal, idx) => (
            <div
              key={`${goal.name}-${idx}`}
              className="p-4 rounded-xl bg-stone-50/80 border border-stone-200/80 hover:bg-white transition-colors space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-stone-900">{goal.name}</span>
                    <Badge variant="stone" size="sm">{goal.category}</Badge>
                    <Badge variant="orange" size="sm">{goal.level}</Badge>
                  </div>
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    {goal.completedCount} completed · {goal.upcomingCount} scheduled session(s)
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-extrabold text-forest-700">
                    {goal.progress}%
                  </span>
                  <Link to={`/matches?skill=${encodeURIComponent(goal.name)}`}>
                    <Button variant="secondary" size="sm">
                      Find Mentors
                    </Button>
                  </Link>
                </div>
              </div>

              <div
                className="w-full h-2 rounded-full bg-stone-200 overflow-hidden"
                role="progressbar"
                aria-valuenow={goal.progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${goal.name} progress`}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-forest-600 to-emerald-500 transition-all duration-300"
                  style={{ width: `${goal.progress}%` }}
                />
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
};

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, RefreshCw, Star, Video } from 'lucide-react';
import { Card } from '../../../components/common/Card';
import { Button } from '../../../components/common/Button';
import { Badge } from '../../../components/common/Badge';
import { Avatar } from '../../../components/common/Avatar';
import { SkeletonRow } from '../../../components/common/Skeleton';
import { EmptyState } from '../../../components/common/EmptyState';
import { api } from '../../../services/api';
import { ISession } from '../../../types';

type SessionTab = 'upcoming' | 'completed';

export const LearnerSessionsCard: React.FC = () => {
  const navigate = useNavigate();

  const [sessions, setSessions] = useState<ISession[]>([]);
  const [activeTab, setActiveTab] = useState<SessionTab>('upcoming');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/sessions');
      if (res.data?.success) {
        const list: ISession[] = Array.isArray(res.data.sessions)
          ? res.data.sessions
          : [];
        setSessions(list);
      } else {
        setError(res.data?.message || 'Unable to load sessions.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load sessions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const upcomingSessions = useMemo(
    () => sessions.filter((s) => s.status === 'upcoming' || s.status === 'ongoing'),
    [sessions]
  );

  const completedSessions = useMemo(
    () =>
      sessions
        .filter((s) => s.status === 'completed')
        .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [sessions]
  );

  const displayedSessions =
    activeTab === 'upcoming'
      ? upcomingSessions.slice(0, 4)
      : completedSessions.slice(0, 4);

  return (
    <Card>
      <div className="flex items-center justify-between pb-3 border-b border-stone-100">
        <h3 className="text-base font-bold text-stone-900">My Sessions & History</h3>
        <Link to="/my-sessions" className="text-xs font-bold text-forest-700 hover:underline">
          View All ({sessions.length})
        </Link>
      </div>

      {/* Upcoming / Completed Tabs */}
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('upcoming')}
          className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
            activeTab === 'upcoming'
              ? 'bg-forest-700 text-white shadow-xs'
              : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
          }`}
        >
          Upcoming ({upcomingSessions.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('completed')}
          className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
            activeTab === 'completed'
              ? 'bg-forest-700 text-white shadow-xs'
              : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
          }`}
        >
          Completed ({completedSessions.length})
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {loading ? (
          <SkeletonRow />
        ) : error ? (
          <div className="p-4 rounded-xl bg-rose-50/80 border border-rose-200 space-y-2.5">
            <div className="flex items-start gap-2 text-rose-800">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-bold">Could not load sessions</p>
                <p className="text-[11px] text-rose-700 mt-0.5">{error}</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchSessions}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Retry
            </Button>
          </div>
        ) : displayedSessions.length === 0 ? (
          <EmptyState
            title={
              activeTab === 'upcoming'
                ? 'No Upcoming Sessions'
                : 'No Completed Sessions Yet'
            }
            description={
              activeTab === 'upcoming'
                ? 'Book a 1-on-1 mentorship session with a peer to begin your learning sprint.'
                : 'Completed mentorship sessions will appear here for quick review.'
            }
            action={{
              label: activeTab === 'upcoming' ? 'Book Session' : 'Explore Mentors',
              onClick: () =>
                navigate(activeTab === 'upcoming' ? '/schedule' : '/matches'),
            }}
            className="py-6"
          />
        ) : (
          displayedSessions.map((session) => (
            <div
              key={session._id}
              className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/70 hover:bg-white transition-all flex flex-col gap-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-action bg-orange-50 px-2 py-0.5 rounded border border-orange-100">
                  {session.skill}
                </span>
                <Badge
                  variant={session.status === 'completed' ? 'forest' : 'emerald'}
                  size="sm"
                >
                  {session.status.toUpperCase()}
                </Badge>
              </div>

              <h4 className="text-xs font-bold text-stone-900 line-clamp-1">
                {session.topic}
              </h4>

              <div className="flex items-center gap-2 text-[11px] text-stone-500">
                <Avatar
                  src={session.mentor?.avatar}
                  name={session.mentor?.name || 'Mentor'}
                  size="xs"
                />
                <span>
                  Mentor: <strong>{session.mentor?.name}</strong>
                </span>
              </div>

              <div className="pt-2 border-t border-stone-200/60 flex items-center justify-between">
                <span className="text-[10px] text-stone-500 flex items-center gap-1">
                  {session.status === 'completed' && (
                    <CheckCircle2 className="w-3 h-3 text-forest-600" />
                  )}
                  {session.date} at {session.time}
                </span>
                {session.status === 'completed' ? (
                  <Link
                    to="/reviews"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-forest-700 hover:underline"
                  >
                    <Star className="w-3 h-3 text-amber-500" /> Rate Mentor
                  </Link>
                ) : (
                  <a
                    href={session.meetingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-white bg-forest-700 hover:bg-forest-800 px-2.5 py-1 rounded-lg transition-colors"
                  >
                    <Video className="w-3 h-3" /> Join Meet
                  </a>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
};

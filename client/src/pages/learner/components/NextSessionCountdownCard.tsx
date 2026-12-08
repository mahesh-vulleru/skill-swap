import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CalendarClock,
  RefreshCw,
  Timer,
  Video,
} from 'lucide-react';
import { Card } from '../../../components/common/Card';
import { Button } from '../../../components/common/Button';
import { Badge } from '../../../components/common/Badge';
import { Avatar } from '../../../components/common/Avatar';
import { SkeletonRow } from '../../../components/common/Skeleton';
import { EmptyState } from '../../../components/common/EmptyState';
import { api } from '../../../services/api';
import { ISession } from '../../../types';

const parseSessionStartMs = (session: ISession): number | null => {
  if (!session?.date || !session?.time) return null;
  const isoCandidate = `${session.date}T${session.time}:00`;
  const parsed = new Date(isoCandidate).getTime();
  return Number.isFinite(parsed) ? parsed : null;
};

const formatCountdown = (diffMs: number): string => {
  if (diffMs <= 0) return 'Starting now';

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  return `${minutes}m ${seconds}s`;
};

export const NextSessionCountdownCard: React.FC = () => {
  const navigate = useNavigate();

  const [nextSession, setNextSession] = useState<ISession | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const fetchNextSession = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/sessions');
      if (res.data?.success) {
        const allSessions: ISession[] = res.data.sessions || [];
        const active = allSessions
          .filter((s) => s.status === 'upcoming' || s.status === 'ongoing')
          .sort((a, b) => {
            const ta = parseSessionStartMs(a) ?? Number.MAX_SAFE_INTEGER;
            const tb = parseSessionStartMs(b) ?? Number.MAX_SAFE_INTEGER;
            return ta - tb;
          });

        const ongoing = active.find((s) => s.status === 'ongoing');
        setNextSession(ongoing || active[0] || null);
      } else {
        setError(res.data?.message || 'Unable to load upcoming sessions.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load upcoming sessions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNextSession();
  }, [fetchNextSession]);

  useEffect(() => {
    if (!nextSession || nextSession.status === 'ongoing') return;
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [nextSession]);

  const countdownLabel = useMemo(() => {
    if (!nextSession) return '';
    if (nextSession.status === 'ongoing') return 'Live Now';
    const startMs = parseSessionStartMs(nextSession);
    if (startMs === null) return 'Scheduled';
    return formatCountdown(startMs - nowMs);
  }, [nextSession, nowMs]);

  return (
    <Card className="border-forest-200/80 bg-gradient-to-br from-white to-forest-50/40">
      <div className="flex items-center justify-between pb-3 border-b border-stone-100">
        <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
          <Timer className="w-4 h-4 text-action" /> Next Session Countdown
        </h3>
        {nextSession && (
          <Badge variant={nextSession.status === 'ongoing' ? 'orange' : 'emerald'} size="sm">
            {nextSession.status.toUpperCase()}
          </Badge>
        )}
      </div>

      {loading ? (
        <div className="mt-4">
          <SkeletonRow />
        </div>
      ) : error ? (
        <div className="mt-4 p-4 rounded-xl bg-rose-50/80 border border-rose-200 space-y-3">
          <div className="flex items-start gap-2 text-rose-800">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-xs font-bold">Could not load session timer</p>
              <p className="text-[11px] text-rose-700 mt-0.5">{error}</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchNextSession}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Retry
          </Button>
        </div>
      ) : !nextSession ? (
        <EmptyState
          title="No Upcoming Session"
          description="Schedule a 1-on-1 session with a matched mentor to start your countdown."
          action={{
            label: 'Schedule Session',
            onClick: () => navigate('/schedule'),
          }}
          className="mt-4 py-6"
        />
      ) : (
        <div className="mt-4 space-y-4">
          <div className="p-4 rounded-2xl bg-forest-800 text-white flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] uppercase tracking-wider font-bold text-emerald-200">
                Starts In
              </p>
              <div className="text-xl sm:text-2xl font-extrabold font-mono tracking-tight mt-0.5">
                {countdownLabel}
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-forest-700 border border-forest-600 flex items-center justify-center text-action">
              <CalendarClock className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-action bg-orange-50 px-2.5 py-0.5 rounded border border-orange-100">
                {nextSession.skill}
              </span>
              <span className="text-[11px] text-stone-500 font-medium">
                {nextSession.date} • {nextSession.time}
              </span>
            </div>

            <h4 className="text-sm font-bold text-stone-900 line-clamp-2">{nextSession.topic}</h4>

            <div className="flex items-center gap-2 text-xs text-stone-600 pt-1">
              <Avatar
                src={nextSession.mentor?.avatar}
                name={nextSession.mentor?.name || 'Mentor'}
                size="xs"
              />
              <span>
                Mentor: <strong className="text-stone-900">{nextSession.mentor?.name || 'Instructor'}</strong>
              </span>
            </div>
          </div>

          {nextSession.meetingLink ? (
            <a
              href={nextSession.meetingLink}
              target="_blank"
              rel="noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 text-xs font-bold text-white bg-action hover:bg-action-hover px-4 py-2.5 rounded-xl shadow-sm transition-colors"
            >
              <Video className="w-4 h-4" /> Join Meeting ({nextSession.mode})
            </a>
          ) : (
            <Button variant="outline" size="sm" disabled className="w-full">
              Meeting Link Unavailable
            </Button>
          )}
        </div>
      )}
    </Card>
  );
};

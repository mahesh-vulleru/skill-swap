import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Video,
  CheckCircle2,
  XCircle,
  MessageSquare,
  Star,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { Header } from '../../components/layout/Header';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Avatar } from '../../components/common/Avatar';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { SkeletonRow } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';
import { ISession } from '../../types';

export const LearnerSessionDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const toast = useToast();

  const [session, setSession] = useState<ISession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const loadSession = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/sessions');
      if (res.data?.success && Array.isArray(res.data.sessions)) {
        const found = (res.data.sessions as ISession[]).find((s) => s._id === id);
        if (!found) {
          setError('Session not found.');
        } else {
          setSession(found);
        }
      } else {
        setError('Unable to load session details.');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Unable to load session details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  const handleStatusChange = async (status: 'completed' | 'cancelled') => {
    if (!session) return;
    setUpdating(true);
    try {
      const res = await api.put(`/sessions/${session._id}/status`, { status });
      if (res.data?.success) {
        toast.success(`Session marked as ${status}.`, 'Session Updated');
        setSession({ ...session, status });
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update session.');
    } finally {
      setUpdating(false);
    }
  };

  const partner = session?.mentor?._id === user?._id ? session?.learner : session?.mentor;

  return (
    <div className="min-h-screen bg-[#FAF6EF] flex flex-col">
      <Header
        title="Session Details"
        subtitle="Review mentoring session schedule, meeting link, and status"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto w-full space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Breadcrumbs
            items={[
              { label: 'My Sessions', href: '/my-sessions' },
              { label: session?.skill || 'Details' },
            ]}
          />
          <Link to="/my-sessions">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}>
              Back to Sessions
            </Button>
          </Link>
        </div>

        {loading ? (
          <Card className="p-6 bg-white space-y-3"><SkeletonRow /><SkeletonRow /></Card>
        ) : error || !session ? (
          <Card className="p-6 bg-white text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
            <p className="text-sm font-bold text-stone-900">{error || 'Session not found.'}</p>
            <Button size="sm" variant="outline" onClick={() => void loadSession()} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
              Retry
            </Button>
          </Card>
        ) : (
          <Card className="p-6 bg-white space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-100">
              <div>
                <Badge variant="amber" size="sm">{session.skill}</Badge>
                <h2 className="text-lg font-extrabold text-stone-900 mt-2">{session.topic}</h2>
              </div>
              <Badge
                variant={
                  session.status === 'completed'
                    ? 'forest'
                    : session.status === 'upcoming' || session.status === 'ongoing'
                      ? 'emerald'
                      : 'rose'
                }
                size="sm"
              >
                {session.status.toUpperCase()}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#FAF6EF] border border-stone-200/70 flex items-center gap-3">
                <Avatar src={partner?.avatar} name={partner?.name || 'Mentor'} size="md" />
                <div>
                  <p className="text-[11px] text-stone-500">Mentoring Partner</p>
                  <p className="text-sm font-bold text-stone-900">{partner?.name || 'Mentor'}</p>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#FAF6EF] border border-stone-200/70 space-y-1">
                <p className="flex items-center gap-1.5 font-semibold text-stone-800">
                  <Calendar className="w-4 h-4 text-orange-600" /> {session.date}
                </p>
                <p className="flex items-center gap-1.5 text-stone-600">
                  <Clock className="w-4 h-4 text-stone-400" /> {session.time} ({session.durationMinutes || 60} mins)
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {session.meetingLink && session.status !== 'cancelled' && (
                  <a
                    href={session.meetingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-700 hover:bg-forest-800 text-white text-xs font-semibold"
                  >
                    <Video className="w-4 h-4" /> Join Meeting
                  </a>
                )}
                {session.status === 'upcoming' && (
                  <>
                    <Button
                      size="sm"
                      variant="primary"
                      isLoading={updating}
                      leftIcon={<CheckCircle2 className="w-4 h-4" />}
                      onClick={() => void handleStatusChange('completed')}
                    >
                      Mark Completed
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={updating}
                      leftIcon={<XCircle className="w-4 h-4" />}
                      onClick={() => void handleStatusChange('cancelled')}
                    >
                      Cancel Session
                    </Button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                {session.status === 'completed' && (
                  <Link
                    to={`/reviews?${new URLSearchParams({
                      sessionId: session._id,
                      partnerId: partner?._id || '',
                      partnerName: partner?.name || '',
                      skill: session.skill || '',
                    }).toString()}`}
                  >
                    <Button size="sm" variant="primary" leftIcon={<Star className="w-4 h-4" />}>
                      Leave Review
                    </Button>
                  </Link>
                )}
                {partner?._id && (
                  <Link to={`/chat?partnerId=${partner._id}`}>
                    <Button size="sm" variant="outline" leftIcon={<MessageSquare className="w-4 h-4" />}>
                      Message
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};

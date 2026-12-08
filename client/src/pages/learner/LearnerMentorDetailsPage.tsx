import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Star,
  MapPin,
  Clock,
  Send,
  MessageSquare,
  Award,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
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
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';
import { IUser } from '../../types';

interface MentorReviewItem {
  _id: string;
  rating: number;
  comment: string;
  createdAt: string;
  reviewer?: { name?: string; avatar?: string };
}

export const LearnerMentorDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [mentor, setMentor] = useState<IUser | null>(null);
  const [reviews, setReviews] = useState<MentorReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [connectOpen, setConnectOpen] = useState(false);
  const [skillOffered, setSkillOffered] = useState(user?.skillsOffered?.[0]?.name || '');
  const [skillWanted, setSkillWanted] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadMentor = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [userRes, revRes] = await Promise.all([
        api.get(`/users/${id}`),
        api.get(`/reviews/user/${id}`).catch(() => null),
      ]);

      if (!userRes.data?.success || !userRes.data?.user) {
        setError('Mentor profile not found.');
        return;
      }

      const loaded = userRes.data.user as IUser;
      setMentor(loaded);
      setSkillWanted(loaded.skillsOffered?.[0]?.name || '');
      if (revRes?.data?.success && Array.isArray(revRes.data.reviews)) {
        setReviews(revRes.data.reviews);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Unable to load mentor profile.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadMentor();
  }, [loadMentor]);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mentor) return;
    setSubmitting(true);
    try {
      const res = await api.post('/exchanges', {
        receiverId: mentor._id,
        skillOffered: skillOffered.trim() || 'Peer Collaboration',
        skillWanted: skillWanted.trim() || mentor.skillsOffered?.[0]?.name || 'Mentorship',
        message: message.trim() || `Hi ${mentor.name}, I would love to connect and learn from you!`,
      });
      if (res.data?.success) {
        toast.success('Connection request sent!', 'Request Sent');
        setConnectOpen(false);
        navigate('/exchange-requests');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to send request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF6EF] flex flex-col">
      <Header
        title={mentor?.name || 'Mentor Profile'}
        subtitle="Inspect mentor skills, availability, peer reviews, and connect"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Breadcrumbs
            items={[
              { label: 'Find Partners', href: '/matches' },
              { label: mentor?.name || 'Mentor Profile' },
            ]}
          />
          <Link to="/matches">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}>
              Back to Mentors
            </Button>
          </Link>
        </div>

        {loading ? (
          <Card className="p-6 bg-white space-y-3"><SkeletonRow /><SkeletonRow /><SkeletonRow /></Card>
        ) : error || !mentor ? (
          <Card className="p-6 bg-white text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
            <p className="text-sm font-bold text-stone-900">{error || 'Mentor not found.'}</p>
            <Button size="sm" variant="outline" onClick={() => void loadMentor()} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
              Retry
            </Button>
          </Card>
        ) : (
          <>
            <Card className="p-6 bg-white">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <Avatar src={mentor.avatar} name={mentor.name} size="lg" />
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-extrabold text-stone-900">{mentor.name}</h2>
                      <Badge variant="forest" size="sm">{mentor.role}</Badge>
                    </div>
                    <p className="text-xs text-stone-500 mt-1 flex flex-wrap items-center gap-3">
                      <span className="flex items-center gap-1 text-amber-600 font-semibold">
                        <Star className="w-3.5 h-3.5 fill-amber-400" /> {mentor.rating || 5.0}
                      </span>
                      <span className="flex items-center gap-1">
                        <Award className="w-3.5 h-3.5 text-stone-400" /> {mentor.reputationScore || 100} pts
                      </span>
                      {mentor.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-stone-400" /> {mentor.location}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-stone-400" /> {mentor.availability || 'Flexible'}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Send className="w-3.5 h-3.5" />}
                    onClick={() => setConnectOpen(true)}
                  >
                    Connect with Mentor
                  </Button>
                  <Link to={`/chat?partnerId=${mentor._id}`}>
                    <Button variant="outline" size="sm" leftIcon={<MessageSquare className="w-3.5 h-3.5" />}>
                      Message
                    </Button>
                  </Link>
                </div>
              </div>

              {mentor.bio && (
                <p className="text-sm text-stone-600 mt-4 pt-4 border-t border-stone-100 leading-relaxed">
                  {mentor.bio}
                </p>
              )}
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="p-6 bg-white">
                <h3 className="text-base font-bold text-stone-900 mb-3">Skills Offered</h3>
                {!mentor.skillsOffered || mentor.skillsOffered.length === 0 ? (
                  <p className="text-xs text-stone-500">No skills listed yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {mentor.skillsOffered.map((sk, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-[#FAF6EF]/60 border border-stone-200/70 flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold text-stone-900">{sk.name}</p>
                          <p className="text-[11px] text-stone-500">{sk.category}</p>
                        </div>
                        <Badge variant="amber" size="sm">{sk.level}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-6 bg-white">
                <h3 className="text-base font-bold text-stone-900 mb-3">Reviews & Testimonials ({reviews.length})</h3>
                {reviews.length === 0 ? (
                  <p className="text-xs text-stone-500">No peer reviews submitted yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {reviews.slice(0, 5).map((rev) => (
                      <div key={rev._id} className="p-3 rounded-xl bg-[#FAF6EF]/50 border border-stone-100 text-xs">
                        <div className="flex items-center justify-between font-bold text-stone-900">
                          <span>{rev.reviewer?.name || 'Learner'}</span>
                          <span className="text-amber-600">{rev.rating} ★</span>
                        </div>
                        <p className="text-stone-600 mt-1">{rev.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </>
        )}
      </div>

      <Modal
        isOpen={connectOpen}
        onClose={() => setConnectOpen(false)}
        title={`Connect with ${mentor?.name || 'Mentor'}`}
      >
        <form onSubmit={handleConnect} className="space-y-4">
          <Input
            label="Skill You Want to Learn"
            value={skillWanted}
            onChange={(e) => setSkillWanted(e.target.value)}
            required
          />
          <Input
            label="Skill You Can Offer"
            value={skillOffered}
            onChange={(e) => setSkillOffered(e.target.value)}
            required
          />
          <Textarea
            label="Message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
          />
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setConnectOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" isLoading={submitting}>Send Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

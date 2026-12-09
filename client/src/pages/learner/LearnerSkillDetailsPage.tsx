import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Star,
  Users,
  Clock,
  Send,
  AlertCircle,
  RefreshCw,
  Calendar,
} from 'lucide-react';
import { Header } from '../../components/layout/Header';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Avatar } from '../../components/common/Avatar';
import { Modal } from '../../components/common/Modal';
import { Textarea } from '../../components/common/Textarea';
import { Input } from '../../components/common/Input';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { SkeletonRow } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';
import { ISkill, IUser } from '../../types';

export const LearnerSkillDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [skill, setSkill] = useState<ISkill | null>(null);
  const [mentors, setMentors] = useState<IUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedMentor, setSelectedMentor] = useState<IUser | null>(null);
  const [skillOffered, setSkillOffered] = useState(user?.skillsOffered?.[0]?.name || '');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadSkillDetails = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const skillRes = await api.get(`/skills/${id}`);
      if (!skillRes.data?.success || !skillRes.data?.skill) {
        setError('Skill not found.');
        return;
      }
      const loadedSkill = skillRes.data.skill as ISkill;
      setSkill(loadedSkill);

      const usersRes = await api.get('/users', {
        params: { search: loadedSkill.title },
      }).catch(() => null);
      if (usersRes?.data?.success && Array.isArray(usersRes.data.users)) {
        const filtered = (usersRes.data.users as IUser[]).filter(
          (u) => u._id !== user?._id && (u.role === 'mentor' || u.role === 'learner_mentor')
        );
        setMentors(filtered.slice(0, 6));
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Unable to load skill details.');
    } finally {
      setLoading(false);
    }
  }, [id, user?._id]);

  useEffect(() => {
    void loadSkillDetails();
  }, [loadSkillDetails]);

  const handleRequestExchange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMentor || !skill) return;
    setSubmitting(true);
    try {
      const res = await api.post('/exchanges', {
        receiverId: selectedMentor._id,
        skillOffered: skillOffered.trim() || 'Peer Collaboration',
        skillWanted: skill.title,
        message: message.trim() || `Hi ${selectedMentor.name}, I would love to learn ${skill.title} with you!`,
      });
      if (res.data?.success) {
        toast.success('Exchange request sent to mentor!', 'Request Sent');
        setSelectedMentor(null);
        setMessage('');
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
        title={skill?.title || 'Skill Details'}
        subtitle="Inspect curriculum, difficulty level, mentor availability, and request a learning session"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Breadcrumbs
            items={[
              { label: 'Explore Skills', href: '/explore-skills' },
              { label: skill?.title || 'Skill Details' },
            ]}
          />
          <Link to="/explore-skills">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}>
              Back to Skills
            </Button>
          </Link>
        </div>

        {loading ? (
          <Card className="p-6 bg-white space-y-3"><SkeletonRow /><SkeletonRow /><SkeletonRow /></Card>
        ) : error || !skill ? (
          <Card className="p-6 bg-white text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
            <p className="text-sm font-bold text-stone-900">{error || 'Skill not found.'}</p>
            <Button size="sm" variant="outline" onClick={() => void loadSkillDetails()} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
              Retry
            </Button>
          </Card>
        ) : (
          <>
            <Card className="p-6 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2">
                  <Badge variant="forest" size="sm">{skill.category}</Badge>
                  <Badge variant="amber" size="sm">{skill.level}</Badge>
                </div>
                <div className="flex items-center gap-4 text-xs text-stone-600 font-semibold">
                  <span className="flex items-center gap-1"><Users className="w-4 h-4 text-stone-400" /> {skill.learnerCount} learners</span>
                  <span className="flex items-center gap-1 text-amber-600"><Star className="w-4 h-4 fill-amber-400" /> {skill.rating}</span>
                </div>
              </div>

              <h2 className="text-xl font-extrabold text-stone-900">{skill.title}</h2>
              <p className="text-sm text-stone-600 mt-2 leading-relaxed">{skill.description}</p>

              {Array.isArray(skill.tags) && skill.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4">
                  {skill.tags.map((tag) => (
                    <span key={tag} className="px-2.5 py-1 rounded-full bg-[#FAF6EF] border border-stone-200 text-xs text-stone-700 font-medium">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-6 bg-white">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-stone-900">Available Mentors for {skill.title}</h3>
                  <p className="text-xs text-stone-500">Connect with a mentor to request an exchange or book a session</p>
                </div>
                <Link to={`/matches?skill=${encodeURIComponent(skill.title)}`}>
                  <Button size="sm" variant="outline">View All Matches</Button>
                </Link>
              </div>

              {mentors.length === 0 ? (
                <p className="text-xs text-stone-500 py-6 text-center">
                  No direct mentors matched yet. Use &ldquo;View All Matches&rdquo; to browse all mentors.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {mentors.map((mentor) => (
                    <div key={mentor._id} className="p-4 rounded-xl border border-stone-200/80 bg-[#FAF6EF]/50 flex flex-col justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Avatar src={mentor.avatar} name={mentor.name} size="md" />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-stone-900 truncate">{mentor.name}</p>
                          <p className="text-xs text-stone-500 flex items-center gap-2">
                            <span className="text-amber-600 font-semibold">{mentor.rating || 5.0} ★</span>
                            <span>•</span>
                            <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {mentor.availability || 'Flexible'}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-stone-200/60">
                        <Button
                          size="sm"
                          variant="primary"
                          className="flex-1"
                          leftIcon={<Send className="w-3.5 h-3.5" />}
                          onClick={() => setSelectedMentor(mentor)}
                        >
                          Request Exchange
                        </Button>
                        <Link to="/schedule-session">
                          <Button size="sm" variant="outline" leftIcon={<Calendar className="w-3.5 h-3.5" />}>
                            Book
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </>
        )}
      </div>

      <Modal
        isOpen={Boolean(selectedMentor)}
        onClose={() => setSelectedMentor(null)}
        title={`Request Exchange with ${selectedMentor?.name || 'Mentor'}`}
      >
        <form onSubmit={handleRequestExchange} className="space-y-4">
          <Input
            label="Skill You Can Offer"
            value={skillOffered}
            onChange={(e) => setSkillOffered(e.target.value)}
            placeholder="e.g. Python, UI Design, Public Speaking"
            required
          />
          <Textarea
            label="Message to Mentor"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={`Introduce yourself and share what you want to learn in ${skill?.title || 'this skill'}...`}
            rows={3}
          />
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setSelectedMentor(null)}>Cancel</Button>
            <Button type="submit" variant="primary" isLoading={submitting}>Send Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

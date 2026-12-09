import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Heart, RefreshCw, Star } from 'lucide-react';
import { Card } from '../../../components/common/Card';
import { Button } from '../../../components/common/Button';
import { Avatar } from '../../../components/common/Avatar';
import { SkeletonRow } from '../../../components/common/Skeleton';
import { EmptyState } from '../../../components/common/EmptyState';
import { useAuth } from '../../../context/AuthContext';
import { api } from '../../../services/api';
import { IUser } from '../../../types';

type MentorViewTab = 'saved' | 'suggested';

const getStorageKey = (userId?: string) =>
  `skillswap_saved_mentors_${userId || 'guest'}`;

export const SavedMentorsCard: React.FC = () => {
  const { user } = useAuth();
  const storageKey = getStorageKey(user?._id);

  const [mentors, setMentors] = useState<IUser[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(getStorageKey(user?._id));
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [activeTab, setActiveTab] = useState<MentorViewTab>('saved');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setSavedIds(Array.isArray(parsed) ? parsed : []);
    } catch {
      setSavedIds([]);
    }
  }, [storageKey]);

  const fetchMentors = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/users/recommended');
      if (res.data?.success) {
        const list: IUser[] = Array.isArray(res.data.users) ? res.data.users : [];
        setMentors(list);
      } else {
        setError(res.data?.message || 'Unable to load mentors.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load mentors.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMentors();
  }, [fetchMentors]);

  const toggleSaveMentor = (mentorId: string) => {
    setSavedIds((prev) => {
      const exists = prev.includes(mentorId);
      const next = exists ? prev.filter((id) => id !== mentorId) : [...prev, mentorId];
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  };

  const savedMentors = useMemo(
    () => mentors.filter((m) => savedIds.includes(m._id)),
    [mentors, savedIds]
  );

  const displayedMentors =
    activeTab === 'saved' ? savedMentors.slice(0, 4) : mentors.slice(0, 4);

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-100">
        <div>
          <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
            Saved Mentors ({savedMentors.length})
          </h3>
          <p className="text-xs text-stone-500">
            Bookmark favorite mentors for quick session scheduling
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('saved')}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
              activeTab === 'saved'
                ? 'bg-forest-700 text-white shadow-xs'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            Saved ({savedMentors.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('suggested')}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
              activeTab === 'suggested'
                ? 'bg-forest-700 text-white shadow-xs'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            Browse ({mentors.length})
          </button>
        </div>
      </div>

      <div className="mt-4">
        {loading ? (
          <SkeletonRow />
        ) : error ? (
          <div className="p-4 rounded-xl bg-rose-50/80 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2 text-rose-800">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-bold">Could not load mentors</p>
                <p className="text-[11px] text-rose-700 mt-0.5">{error}</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchMentors}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Retry
            </Button>
          </div>
        ) : displayedMentors.length === 0 ? (
          <EmptyState
            title="No Saved Mentors Yet"
            description="Switch to Browse and click the heart icon on any mentor to save them here."
            action={{
              label: 'Browse Mentors',
              onClick: () => setActiveTab('suggested'),
            }}
            className="py-6"
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {displayedMentors.map((mentor) => {
              const isSaved = savedIds.includes(mentor._id);
              const primarySkill = mentor.skillsOffered?.[0]?.name || 'Peer Mentorship';
              return (
                <div
                  key={mentor._id}
                  className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/80 hover:bg-white transition-all flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar src={mentor.avatar} name={mentor.name} size="sm" />
                    <div className="min-w-0">
                      <Link
                        to={`/profile/${mentor._id}`}
                        className="text-xs font-bold text-stone-900 hover:text-forest-700 truncate block"
                      >
                        {mentor.name}
                      </Link>
                      <p className="text-[11px] text-stone-500 truncate">{primarySkill}</p>
                      <span className="text-[10px] font-bold text-amber-600 inline-flex items-center gap-1">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        {mentor.rating ?? 4.9}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleSaveMentor(mentor._id)}
                      aria-label={isSaved ? `Remove ${mentor.name} from saved` : `Save ${mentor.name}`}
                      className="p-1.5 rounded-lg border border-stone-200 bg-white hover:border-rose-300 transition-colors"
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${
                          isSaved ? 'text-rose-500 fill-rose-500' : 'text-stone-400'
                        }`}
                      />
                    </button>
                    <Link to={`/schedule?partnerId=${mentor._id}`}>
                      <Button variant="primary" size="sm">
                        Book
                      </Button>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
};

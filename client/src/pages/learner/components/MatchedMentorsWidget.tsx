import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  RefreshCw,
  Sparkles,
  Star,
} from 'lucide-react';
import { Card } from '../../../components/common/Card';
import { Button } from '../../../components/common/Button';
import { Badge } from '../../../components/common/Badge';
import { Avatar } from '../../../components/common/Avatar';
import { SkeletonCard } from '../../../components/common/Skeleton';
import { EmptyState } from '../../../components/common/EmptyState';
import { api } from '../../../services/api';
import { IMatchResult } from '../../../types';

interface ScoreBreakdown {
  reciprocal: number;
  category: number;
  reputation: number;
  availability: number;
}

interface MatchWithBreakdown extends IMatchResult {
  scoreBreakdown?: ScoreBreakdown;
}

export const MatchedMentorsWidget: React.FC = () => {
  const navigate = useNavigate();

  const [matches, setMatches] = useState<MatchWithBreakdown[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMatches = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/matches');
      if (res.data?.success) {
        const list: MatchWithBreakdown[] = res.data.matches || [];
        setTotalCount(list.length);
        setMatches(list.slice(0, 4));
      } else {
        setError(res.data?.message || 'Unable to load matched mentors.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load matched mentors.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMatches();
  }, [fetchMatches]);

  return (
    <Card>
      <div className="flex items-center justify-between pb-4 border-b border-stone-100 gap-3">
        <div>
          <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-action" /> Top Matched Mentors
          </h3>
          <p className="text-xs text-stone-500">
            Instructors ranked by skill fit, category relevance, reputation, and availability
          </p>
        </div>
        <Link to="/matches">
          <Button variant="ghost" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
            View All ({totalCount})
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <div className="mt-4 p-5 rounded-xl bg-rose-50/80 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-rose-800">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-xs font-bold">Could not load matched mentors</p>
              <p className="text-[11px] text-rose-700 mt-0.5">{error}</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchMatches}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            className="self-end sm:self-auto"
          >
            Retry
          </Button>
        </div>
      ) : matches.length === 0 ? (
        <EmptyState
          title="No Matching Mentors Found"
          description="Add more skills you want to learn in your profile to discover compatible mentors."
          action={{
            label: 'Update Learning Goals',
            onClick: () => navigate('/profile'),
          }}
          className="mt-4"
        />
      ) : (
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {matches.map((match, idx) => {
            const mentorId = match.user?._id || '';
            const mentorName = match.user?.name || 'Mentor';

            return (
              <div
                key={mentorId || idx}
                className="p-4 rounded-2xl bg-stone-50 border border-stone-200/80 hover:bg-white hover:border-forest-600 transition-all flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar src={match.user?.avatar} name={mentorName} size="sm" />
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-stone-900 truncate">
                          {mentorName}
                        </h4>
                        <p className="text-[10px] text-stone-500 truncate">
                          {match.user?.location || 'Remote'}
                        </p>
                      </div>
                    </div>
                    <Badge variant={match.matchPercentage >= 85 ? 'orange' : 'forest'} size="sm">
                      {match.matchPercentage}% Match
                    </Badge>
                  </div>

                  <div className="text-[11px] text-stone-600 space-y-1">
                    <div className="truncate">
                      <strong className="text-forest-700">Teaches:</strong> {match.matchedOfferSkill}
                    </div>
                    {match.matchType && (
                      <div className="text-[10px] font-semibold text-stone-500">
                        Category: <span className="text-stone-700">{match.matchType}</span>
                      </div>
                    )}
                  </div>

                  {match.scoreBreakdown && (
                    <div
                      className="mt-3 flex flex-wrap gap-1.5"
                      aria-label="Match score breakdown"
                    >
                      <span
                        title={`Direct reciprocal skill fit: ${match.scoreBreakdown.reciprocal}/50`}
                        className="px-2 py-0.5 rounded-md bg-forest-50 border border-forest-100 text-[10px] font-semibold text-forest-800 cursor-help"
                      >
                        Fit {Math.round(match.scoreBreakdown.reciprocal)}/50
                      </span>
                      <span
                        title={`Category relevance: ${match.scoreBreakdown.category}/25`}
                        className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-100 text-[10px] font-semibold text-sky-800 cursor-help"
                      >
                        Cat {Math.round(match.scoreBreakdown.category)}/25
                      </span>
                      <span
                        title={`Mentor reputation: ${match.scoreBreakdown.reputation}/15`}
                        className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-100 text-[10px] font-semibold text-amber-800 cursor-help"
                      >
                        Rep {Math.round(match.scoreBreakdown.reputation)}/15
                      </span>
                      <span
                        title={`Schedule availability overlap: ${match.scoreBreakdown.availability}/10`}
                        className="px-2 py-0.5 rounded-md bg-orange-50 border border-orange-100 text-[10px] font-semibold text-orange-800 cursor-help"
                      >
                        Avail {Math.round(match.scoreBreakdown.availability)}/10
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-stone-200/60 flex items-center justify-between">
                  <span className="text-[10px] text-stone-500 flex items-center gap-1 font-bold">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />{' '}
                    {match.user?.rating ?? 4.9}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Link to={`/chat/${mentorId}`}>
                      <Button variant="outline" size="sm">
                        Chat
                      </Button>
                    </Link>
                    <Link
                      to={`/schedule?partnerId=${encodeURIComponent(mentorId)}&skill=${encodeURIComponent(match.matchedOfferSkill)}`}
                    >
                      <Button variant="primary" size="sm">
                        Book
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
};

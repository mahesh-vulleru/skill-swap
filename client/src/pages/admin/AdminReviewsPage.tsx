import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Filter,
  Flag,
  MessageSquareQuote,
  MoreHorizontal,
  Search,
  ShieldCheck,
  Star,
  TrendingUp,
  X,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Pagination } from '../../components/common/Pagination';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';

type ReviewStatus = 'Published' | 'Flagged' | 'Hidden';
type SkillCategory = 'Technology' | 'Languages' | 'Creative Arts' | 'Business' | 'Lifestyle';
type RatingFilter = 'All Ratings' | '5 Stars' | '4 Stars' | '3 Stars & Below' | 'Flagged Only';

interface SessionReview {
  id: string;
  sessionId: string;
  sessionDate: string;
  mentorName: string;
  mentorVerified: boolean;
  learnerName: string;
  category: SkillCategory;
  skillTopic: string;
  rating: number;
  snippet: string;
  fullText: string;
  status: ReviewStatus;
  sessionDuration: string;
  exchangeContext: string;
  creditsExchanged: number;
  mentorResponse?: string;
  flagReason?: string;
}

const RATING_FILTERS: RatingFilter[] = [
  'All Ratings',
  '5 Stars',
  '4 Stars',
  '3 Stars & Below',
  'Flagged Only',
];

const CATEGORY_FILTERS: Array<'All Categories' | SkillCategory> = [
  'All Categories',
  'Technology',
  'Languages',
  'Creative Arts',
  'Business',
  'Lifestyle',
];

const STATUS_STYLE_MAP: Record<
  ReviewStatus,
  { badge: string; icon: React.ComponentType<{ className?: string }> }
> = {
  Published: {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
  },
  Flagged: {
    badge: 'bg-amber-50 text-[#B45309] border-amber-200',
    icon: Flag,
  },
  Hidden: {
    badge: 'bg-slate-100 text-slate-600 border-slate-300',
    icon: EyeOff,
  },
};

const CATEGORY_STYLE_MAP: Record<SkillCategory, string> = {
  Technology: 'bg-slate-100 text-slate-700 border-slate-200',
  Languages: 'bg-teal-50 text-teal-700 border-teal-200',
  'Creative Arts': 'bg-violet-50 text-violet-700 border-violet-200',
  Business: 'bg-amber-50 text-[#B45309] border-amber-200',
  Lifestyle: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const PAGE_SIZE = 8;

export const calculateReviewMetrics = (reviews: SessionReview[]) => {
  const visible = reviews.filter((review) => review.status !== 'Hidden');
  const average =
    visible.length === 0
      ? 0
      : visible.reduce((sum, review) => sum + review.rating, 0) / visible.length;
  const fiveStarRate =
    visible.length === 0
      ? 0
      : (visible.filter((review) => review.rating === 5).length / visible.length) * 100;
  return {
    averageRating: Number(average.toFixed(2)),
    totalReviews: visible.length,
    fiveStarRate: Number(fiveStarRate.toFixed(1)),
    flaggedReviews: reviews.filter((review) => review.status === 'Flagged').length,
  };
};

const StarRow: React.FC<{ rating: number; size?: 'sm' | 'md' }> = ({ rating, size = 'sm' }) => {
  const iconClass = size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((starIndex) => {
        const filled = starIndex <= rating;
        return (
          <Star
            key={starIndex}
            className={`${iconClass} ${
              filled ? 'fill-[#D9822B] text-[#D9822B]' : 'fill-slate-100 text-slate-300'
            }`}
          />
        );
      })}
    </div>
  );
};

export const AdminReviewsPage: React.FC = () => {
  const toast = useToast();

  const [reviews, setReviews] = useState<SessionReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>('All Ratings');
  const [categoryFilter, setCategoryFilter] = useState<'All Categories' | SkillCategory>(
    'All Categories'
  );
  const [currentPage, setCurrentPage] = useState(1);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await api.get('/reviews/admin');
      if (!response.data?.success) {
        throw new Error(response.data?.message || 'Unable to load session reviews.');
      }
      setReviews(response.data.reviews || []);
    } catch (error: any) {
      setLoadError(
        error?.response?.data?.message || error?.message || 'Unable to load session reviews.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchReviews();
  }, [fetchReviews]);

  const selectedReview = useMemo(
    () => reviews.find((rev) => rev.id === selectedReviewId) ?? null,
    [reviews, selectedReviewId]
  );

  // Close actions menu or slide-over drawer on Escape
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuId(null);
        setSelectedReviewId(null);
      }
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setOpenMenuId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const metrics = useMemo(() => calculateReviewMetrics(reviews), [reviews]);
  const flaggedCount = metrics.flaggedReviews;

  const filteredReviews = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return reviews.filter((rev) => {
      if (ratingFilter === '5 Stars' && rev.rating !== 5) return false;
      if (ratingFilter === '4 Stars' && rev.rating !== 4) return false;
      if (ratingFilter === '3 Stars & Below' && rev.rating > 3) return false;
      if (ratingFilter === 'Flagged Only' && rev.status !== 'Flagged') return false;

      if (categoryFilter !== 'All Categories' && rev.category !== categoryFilter) {
        return false;
      }

      if (!query) return true;
      return (
        rev.mentorName.toLowerCase().includes(query) ||
        rev.learnerName.toLowerCase().includes(query) ||
        rev.skillTopic.toLowerCase().includes(query) ||
        rev.fullText.toLowerCase().includes(query) ||
        rev.sessionId.toLowerCase().includes(query)
      );
    });
  }, [reviews, searchQuery, ratingFilter, categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredReviews.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedReviews = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredReviews.slice(start, start + PAGE_SIZE);
  }, [filteredReviews, safePage]);

  const handleToggleVisibility = async (review: SessionReview) => {
    const nextStatus: ReviewStatus = review.status === 'Hidden' ? 'Published' : 'Hidden';
    try {
      const response = await api.patch(`/reviews/admin/${review.id}`, { status: nextStatus });
      if (!response.data?.success) throw new Error(response.data?.message);
      await fetchReviews();
      setOpenMenuId(null);
      toast.info(
        nextStatus === 'Hidden'
          ? `Review on session ${review.sessionId} is now hidden from public profiles.`
          : `Review on session ${review.sessionId} has been restored to Published.`,
        nextStatus === 'Hidden' ? 'Review Hidden' : 'Review Unhidden'
      );
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || 'Unable to update review.');
    }
  };

  const handleDismissFlag = async (review: SessionReview) => {
    if (review.status !== 'Flagged') {
      toast.info(`Review ${review.sessionId} has no active flag to dismiss.`);
      setOpenMenuId(null);
      return;
    }
    try {
      const response = await api.patch(`/reviews/admin/${review.id}`, {
        status: 'Published',
      });
      if (!response.data?.success) throw new Error(response.data?.message);
      await fetchReviews();
      setOpenMenuId(null);
      toast.success(
        `Flag dismissed for session ${review.sessionId}. Review remains Published.`,
        'Flag Dismissed'
      );
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || 'Unable to dismiss flag.');
    }
  };

  const handleFlagReview = async (review: SessionReview) => {
    try {
      const response = await api.patch(`/reviews/admin/${review.id}`, {
        status: 'Flagged',
        flagReason: review.flagReason ?? 'Manually flagged by administrator for quality review.',
      });
      if (!response.data?.success) throw new Error(response.data?.message);
      await fetchReviews();
      setOpenMenuId(null);
      toast.warning(
        `Session ${review.sessionId} review moved to Flagged queue.`,
        'Review Flagged'
      );
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || 'Unable to flag review.');
    }
  };

  const kpiCards = [
    {
      label: 'Platform Avg Rating',
      value: `${metrics.averageRating.toFixed(2)} / 5.0`,
      delta: 'Live platform average',
      icon: Star,
      accentBg: 'bg-[#FEF3C7]',
      accentText: 'text-[#D9822B]',
      deltaClass: 'text-emerald-600 bg-emerald-50 border-emerald-200',
    },
    {
      label: 'Total Session Reviews',
      value: metrics.totalReviews.toLocaleString('en-US'),
      delta: 'Verified reviews',
      icon: MessageSquareQuote,
      accentBg: 'bg-[#FEF3C7]',
      accentText: 'text-[#D9822B]',
      deltaClass: 'text-emerald-600 bg-emerald-50 border-emerald-200',
    },
    {
      label: '5-Star Completion Rate',
      value: `${metrics.fiveStarRate.toFixed(1)}%`,
      delta: 'Five-star reviews',
      icon: Award,
      accentBg: 'bg-emerald-50',
      accentText: 'text-emerald-600',
      deltaClass: 'text-emerald-600 bg-emerald-50 border-emerald-200',
    },
    {
      label: 'Flagged / Disputed Reviews',
      value: String(flaggedCount),
      delta: flaggedCount > 0 ? 'Needs Triage' : 'All Clear',
      icon: AlertTriangle,
      accentBg: flaggedCount > 0 ? 'bg-amber-50' : 'bg-emerald-50',
      accentText: flaggedCount > 0 ? 'text-[#D9822B]' : 'text-emerald-600',
      deltaClass:
        flaggedCount > 0
          ? 'text-[#B45309] bg-amber-50 border-amber-200'
          : 'text-emerald-700 bg-emerald-50 border-emerald-200',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <AdminHeader
        title="Reviews & Quality Insights"
        subtitle="Monitor session ratings, learner feedback, top-rated mentors, and flagged review disputes"
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Page Header */}
        <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D9822B] ring-1 ring-amber-200/70">
              <Star className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
                Reviews &amp; Quality Insights
              </h1>
              <p className="text-sm text-slate-500">
                Monitor session ratings, learner feedback, top-rated mentors, and flagged review disputes
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 self-start rounded-full border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-semibold text-slate-600 shadow-xs sm:self-auto">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
            <span>Top Quality Benchmark: 94.2% Positive Sentiment</span>
          </div>
        </section>

        {/* 4 Compact Quality KPI Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs"
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.accentBg} ${card.accentText}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xl font-bold tracking-tight text-[#0F172A]">
                      {card.value}
                    </p>
                    <p className="text-xs font-medium text-slate-500">{card.label}</p>
                  </div>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${card.deltaClass}`}
                >
                  {card.delta}
                </span>
              </div>
            );
          })}
        </section>

        {/* Filter & Search Toolbar */}
        {loadError && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
            {loadError}
          </div>
        )}
        <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-xl">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search by mentor, learner, skill, or review comment..."
                aria-label="Search session reviews"
                className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#D9822B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
              />
            </div>

            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Filter className="h-3.5 w-3.5 text-[#D9822B]" />
                <span>Category:</span>
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value as 'All Categories' | SkillCategory);
                  setCurrentPage(1);
                }}
                aria-label="Filter reviews by category"
                className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-medium text-[#0F172A] focus:border-[#D9822B] focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
              >
                {CATEGORY_FILTERS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Star Rating Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            {RATING_FILTERS.map((pill) => {
              const active = ratingFilter === pill;
              return (
                <button
                  key={pill}
                  type="button"
                  onClick={() => {
                    setRatingFilter(pill);
                    setCurrentPage(1);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#D9822B] text-white shadow-xs'
                      : 'border border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
                  }`}
                >
                  {pill}
                </button>
              );
            })}
            <span className="ml-auto text-xs text-slate-500">
              Showing {filteredReviews.length} of {reviews.length} reviews
            </span>
          </div>
        </section>

        {/* Reviews & Feedback Table */}
        <section
          ref={menuContainerRef}
          className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs"
        >
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Session ID &amp; Date
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Mentor
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Learner
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Skill Topic
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Star Rating
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Review Snippet
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-xs text-slate-400">
                      Loading session reviews...
                    </td>
                  </tr>
                ) : paginatedReviews.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                          <MessageSquareQuote className="h-5 w-5" />
                        </div>
                        <p className="text-sm font-semibold text-[#0F172A]">
                          No session reviews match your filters
                        </p>
                        <p className="text-xs text-slate-500">
                          Adjust the search keyword, rating pill, or skill category dropdown.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedReviews.map((review) => {
                    const statusStyle = STATUS_STYLE_MAP[review.status];
                    const StatusIcon = statusStyle.icon;
                    const menuOpen = openMenuId === review.id;

                    return (
                      <tr
                        key={review.id}
                        className="transition-colors hover:bg-slate-50/80"
                      >
                        {/* Session ID & Date */}
                        <td className="whitespace-nowrap px-5 py-4">
                          <p className="font-semibold text-[#0F172A]">{review.sessionId}</p>
                          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                            <Calendar className="h-3 w-3 text-slate-400" />
                            {review.sessionDate}
                          </p>
                        </td>

                        {/* Mentor */}
                        <td className="whitespace-nowrap px-5 py-4">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-semibold text-[#0F172A]">
                              {review.mentorName}
                            </span>
                            {review.mentorVerified && (
                              <span
                                title="Verified Mentor"
                                className="inline-flex items-center text-emerald-600"
                              >
                                <BadgeCheck className="h-4 w-4" />
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Learner */}
                        <td className="whitespace-nowrap px-5 py-4 text-xs font-medium text-slate-700">
                          {review.learnerName}
                        </td>

                        {/* Skill Topic */}
                        <td className="px-5 py-4">
                          <div className="space-y-1">
                            <p className="max-w-[210px] truncate text-xs font-semibold text-[#0F172A]">
                              {review.skillTopic}
                            </p>
                            <span
                              className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                CATEGORY_STYLE_MAP[review.category]
                              }`}
                            >
                              {review.category}
                            </span>
                          </div>
                        </td>

                        {/* Star Rating */}
                        <td className="whitespace-nowrap px-5 py-4">
                          <div className="flex items-center gap-2">
                            <StarRow rating={review.rating} />
                            <span className="text-xs font-bold text-[#0F172A]">
                              {review.rating.toFixed(1)}
                            </span>
                          </div>
                        </td>

                        {/* Review Snippet */}
                        <td className="px-5 py-4">
                          <p className="max-w-[260px] truncate text-xs text-slate-600">
                            {review.snippet}
                          </p>
                        </td>

                        {/* Status */}
                        <td className="whitespace-nowrap px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyle.badge}`}
                          >
                            <StatusIcon className="h-3.5 w-3.5" />
                            {review.status}
                          </span>
                        </td>

                        {/* Actions Menu (...) */}
                        <td className="relative whitespace-nowrap px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenMenuId(menuOpen ? null : review.id)
                            }
                            aria-label={`Open actions for ${review.sessionId}`}
                            aria-expanded={menuOpen}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-slate-600 transition-colors hover:border-[#D9822B] hover:text-[#D9822B]"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>

                          {menuOpen && (
                            <div
                              role="menu"
                              className="absolute right-5 top-12 z-30 w-48 rounded-xl border border-[#E2E8F0] bg-white p-1.5 text-left shadow-lg"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setSelectedReviewId(review.id);
                                  setOpenMenuId(null);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#FEF3C7]/60 hover:text-[#B45309]"
                              >
                                <Eye className="h-3.5 w-3.5 text-[#D9822B]" />
                                Inspect Full Review
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleToggleVisibility(review)}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                {review.status === 'Hidden' ? (
                                  <>
                                    <Eye className="h-3.5 w-3.5 text-emerald-600" />
                                    Unhide Review
                                  </>
                                ) : (
                                  <>
                                    <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                                    Hide Review
                                  </>
                                )}
                              </button>
                              {review.status === 'Flagged' && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => handleDismissFlag(review)}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                                >
                                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                                  Dismiss Flag
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-col gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              Page <span className="font-semibold text-[#0F172A]">{safePage}</span> of{' '}
              <span className="font-semibold text-[#0F172A]">{totalPages}</span>
            </p>
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          </div>
        </section>
      </main>

      {/* Slide-Over Review Detail Drawer */}
      {selectedReview && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/45 backdrop-blur-[1px]"
          onClick={() => setSelectedReviewId(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-detail-title"
        >
          <aside
            className="flex h-full w-full max-w-xl flex-col border-l border-[#E2E8F0] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="review-detail-title"
                    className="text-lg font-bold text-[#0F172A]"
                  >
                    Session {selectedReview.sessionId} Review
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      STATUS_STYLE_MAP[selectedReview.status].badge
                    }`}
                  >
                    {selectedReview.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {selectedReview.sessionDate} • {selectedReview.id} • {selectedReview.category}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReviewId(null)}
                aria-label="Close review detail drawer"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* Rating & Participants */}
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <StarRow rating={selectedReview.rating} size="md" />
                    <span className="text-base font-bold text-[#0F172A]">
                      {selectedReview.rating.toFixed(1)} / 5.0
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">
                    <Clock className="h-3.5 w-3.5 text-[#D9822B]" />
                    {selectedReview.sessionDuration}
                  </span>
                </div>

                <div className="grid gap-3 pt-1 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Mentor
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                      {selectedReview.mentorName}
                      {selectedReview.mentorVerified && (
                        <BadgeCheck className="h-4 w-4 text-emerald-600" />
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Learner
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#0F172A]">
                      {selectedReview.learnerName}
                    </p>
                  </div>
                </div>
              </div>

              {/* Skill Exchange Context */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Skill Exchange Context
                </h3>
                <p className="text-sm font-semibold text-[#0F172A]">
                  {selectedReview.skillTopic}
                </p>
                <p className="text-xs text-slate-500">
                  {selectedReview.exchangeContext} • {selectedReview.creditsExchanged} Credits
                </p>
              </div>

              {/* Full Review Text */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Learner Review Feedback
                </h3>
                <p className="mt-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm leading-relaxed text-slate-700">
                  {selectedReview.fullText}
                </p>
              </div>

              {/* Flag Alert Banner (if flagged) */}
              {selectedReview.flagReason && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#B45309]">
                    <Flag className="h-3.5 w-3.5 text-[#D9822B]" />
                    Dispute / Flag Context
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-amber-900">
                    {selectedReview.flagReason}
                  </p>
                </div>
              )}

              {/* Mentor Response */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Mentor Response
                </h3>
                {selectedReview.mentorResponse ? (
                  <p className="mt-2 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4 text-sm leading-relaxed text-slate-700">
                    {selectedReview.mentorResponse}
                  </p>
                ) : (
                  <p className="mt-2 rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-4 text-xs text-slate-500">
                    The mentor has not posted a reply to this session review.
                  </p>
                )}
              </div>
            </div>

            {/* Drawer Moderation Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleVisibility(selectedReview)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#D9822B] hover:text-[#D9822B]"
                >
                  {selectedReview.status === 'Hidden' ? (
                    <>
                      <Eye className="h-3.5 w-3.5 text-emerald-600" />
                      Unhide Review
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                      Hide Review
                    </>
                  )}
                </button>

                {selectedReview.status !== 'Flagged' && (
                  <button
                    type="button"
                    onClick={() => handleFlagReview(selectedReview)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-[#B45309] transition-colors hover:bg-[#D9822B] hover:text-white"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Flag Review
                  </button>
                )}
              </div>

              {selectedReview.status === 'Flagged' && (
                <button
                  type="button"
                  onClick={() => handleDismissFlag(selectedReview)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Dismiss Flag
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

export default AdminReviewsPage;

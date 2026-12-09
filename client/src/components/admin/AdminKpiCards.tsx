import React from 'react';
import {
  Users,
  GraduationCap,
  Award,
  BookOpen,
  CalendarCheck,
  Star,
  AlertCircle,
  RefreshCw,
  BarChart3,
} from 'lucide-react';

export interface AdminKpiStats {
  totalUsers: number;
  totalLearners: number;
  totalMentors: number;
  totalSkills: number;
  totalSessions: number;
  avgRating: number;
  /** Optional historical comparisons; rendered only when provided from real historical data. */
  historicalComparisons?: Partial<
    Record<
      'totalUsers' | 'totalLearners' | 'totalMentors' | 'totalSkills' | 'totalSessions' | 'avgRating',
      string
    >
  >;
}

export interface AdminKpiCardItem {
  id: string;
  label: string;
  value: number;
  formattedValue: string;
  subtitle: string;
  growth?: string;
  icon: React.ReactNode;
}

export interface AdminKpiCardsProps {
  /** Real database KPI metrics from /api/analytics/platform. */
  stats?: AdminKpiStats | null;
  /** Optional custom list of KPI cards overriding the default 6-card configuration. */
  items?: AdminKpiCardItem[];
  /** Renders matching 6-card loading skeletons while data is fetching. */
  loading?: boolean;
  /** Error message when API request fails. */
  error?: string | null;
  /** Optional retry/refresh callback for error, empty, or header refresh actions. */
  onRetry?: () => void;
  /** Additional container classes. */
  className?: string;
}

const formatCount = (val: number): string => {
  if (!Number.isFinite(val)) return '0';
  return Math.max(0, val).toLocaleString('en-US');
};

const formatRating = (val: number): string => {
  if (!Number.isFinite(val) || val <= 0) return '0.00';
  return val.toFixed(2);
};

export const buildAdminKpiItems = (stats: AdminKpiStats): AdminKpiCardItem[] => {
  const hist = stats.historicalComparisons;
  return [
    {
      id: 'total-users',
      label: 'Total Users',
      value: stats.totalUsers,
      formattedValue: formatCount(stats.totalUsers),
      subtitle: 'Registered platform accounts',
      growth: hist?.totalUsers,
      icon: <Users className="w-5 h-5" />,
    },
    {
      id: 'total-learners',
      label: 'Total Learners',
      value: stats.totalLearners,
      formattedValue: formatCount(stats.totalLearners),
      subtitle: 'Active & dual-role learners',
      growth: hist?.totalLearners,
      icon: <GraduationCap className="w-5 h-5" />,
    },
    {
      id: 'total-mentors',
      label: 'Total Mentors',
      value: stats.totalMentors,
      formattedValue: formatCount(stats.totalMentors),
      subtitle: 'Verified & dual-role mentors',
      growth: hist?.totalMentors,
      icon: <Award className="w-5 h-5" />,
    },
    {
      id: 'total-skills',
      label: 'Total Skills',
      value: stats.totalSkills,
      formattedValue: formatCount(stats.totalSkills),
      subtitle: 'Cataloged learning skills',
      growth: hist?.totalSkills,
      icon: <BookOpen className="w-5 h-5" />,
    },
    {
      id: 'total-sessions',
      label: 'Total Sessions',
      value: stats.totalSessions,
      formattedValue: formatCount(stats.totalSessions),
      subtitle: 'Scheduled & completed sessions',
      growth: hist?.totalSessions,
      icon: <CalendarCheck className="w-5 h-5" />,
    },
    {
      id: 'average-ratings',
      label: 'Average Ratings',
      value: stats.avgRating,
      formattedValue: formatRating(stats.avgRating),
      subtitle: stats.avgRating > 0 ? 'Mean verified peer review score' : 'No peer reviews submitted yet',
      growth: hist?.avgRating,
      icon: <Star className="w-5 h-5" />,
    },
  ];
};

export const hasAnyKpiMetrics = (stats?: AdminKpiStats | null): boolean => {
  if (!stats) return false;
  return (
    stats.totalUsers > 0 ||
    stats.totalLearners > 0 ||
    stats.totalMentors > 0 ||
    stats.totalSkills > 0 ||
    stats.totalSessions > 0 ||
    stats.avgRating > 0
  );
};

export const AdminKpiCards: React.FC<AdminKpiCardsProps> = ({
  stats,
  items,
  loading = false,
  error = null,
  onRetry,
  className = '',
}) => {
  if (loading) {
    return (
      <section
        aria-label="Loading summary KPI cards"
        className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 ${className}`}
      >
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <div
            key={idx}
            className="bg-white border border-stone-200/80 rounded-2xl p-5 shadow-sm animate-pulse"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#1B3D36]/10" />
              <div className="w-16 h-5 rounded-full bg-stone-100" />
            </div>
            <div className="mt-4 space-y-2">
              <div className="h-7 w-24 rounded-lg bg-stone-200/80" />
              <div className="h-3.5 w-32 rounded bg-stone-100" />
              <div className="h-3 w-40 rounded bg-stone-100/80" />
            </div>
          </div>
        ))}
      </section>
    );
  }

  if (error) {
    return (
      <section
        aria-label="KPI metrics error state"
        className={`bg-white border border-rose-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${className}`}
      >
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 shrink-0">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-stone-900">Unable to load live platform KPIs</h3>
            <p className="text-xs text-stone-600 mt-1">{error}</p>
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#1B3D36] text-white hover:bg-[#142e29] transition-colors shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        )}
      </section>
    );
  }

  const cards = items ?? (stats && hasAnyKpiMetrics(stats) ? buildAdminKpiItems(stats) : []);

  if (cards.length === 0) {
    return (
      <section
        aria-label="Empty KPI metrics state"
        className={`bg-white border border-stone-200/80 rounded-2xl p-8 shadow-sm text-center ${className}`}
      >
        <div className="w-12 h-12 rounded-2xl bg-[#1B3D36]/10 text-[#1B3D36] flex items-center justify-center mx-auto">
          <BarChart3 className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-bold text-stone-900 mt-3">No platform metrics recorded yet</h3>
        <p className="text-xs text-stone-500 mt-1 max-w-md mx-auto">
          Live KPI counts will appear automatically as users, skills, sessions, and peer reviews are persisted.
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#1B3D36] text-white hover:bg-[#142e29] transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Metrics
          </button>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label="Admin dashboard summary KPIs"
      className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 ${className}`}
    >
      {cards.map((card) => {
        const hasGrowth = typeof card.growth === 'string' && card.growth.trim().length > 0;
        const isNegative = hasGrowth && card.growth!.trim().startsWith('-');
        return (
          <div
            key={card.id}
            className="group bg-white border border-stone-200/80 rounded-2xl p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 hover:border-[#1B3D36]/30 transition-all duration-200 flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#1B3D36]/10 text-[#1B3D36] group-hover:bg-[#1B3D36] group-hover:text-white transition-colors duration-200 flex items-center justify-center shrink-0">
                {card.icon}
              </div>

              {hasGrowth ? (
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                    isNegative
                      ? 'bg-rose-50 text-rose-600'
                      : 'bg-emerald-50 text-[#1B3D36]'
                  }`}
                >
                  {card.growth}
                </span>
              ) : (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#FAF6EF] text-[#1B3D36] border border-stone-200/70">
                  Live DB
                </span>
              )}
            </div>

            <div className="mt-4">
              <div
                key={card.formattedValue}
                className="text-2xl sm:text-[28px] font-extrabold text-[#1B3D36] tracking-tight tabular-nums leading-tight font-['Plus_Jakarta_Sans'] transition-all duration-300"
              >
                {card.formattedValue}
              </div>
              <p className="text-xs font-bold uppercase tracking-wider text-stone-700 mt-1.5">
                {card.label}
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5 truncate">
                {card.subtitle}
              </p>
            </div>
          </div>
        );
      })}
    </section>
  );
};

import React from 'react';
import { User, ArrowLeftRight, CalendarCheck, Coins } from 'lucide-react';

export interface AdminKpiStats {
  totalUsers?: number;
  totalUsersGrowth?: string;
  skillExchanges?: number;
  skillExchangesGrowth?: string;
  sessionsCompleted?: number;
  sessionsCompletedGrowth?: string;
  creditsInCirculation?: number;
  creditsInCirculationGrowth?: string;
}

export interface AdminKpiCardItem {
  id: string;
  label: string;
  value: number | string;
  growth: string;
  icon: React.ReactNode;
}

export interface AdminKpiCardsProps {
  /** Dynamic KPI values from API; defaults to SkillSwap baseline KPIs when omitted. */
  stats?: AdminKpiStats;
  /** Optional custom list of 4 KPI cards overriding the default configuration. */
  items?: AdminKpiCardItem[];
  /** Renders matching 4-column loading skeleton cards while data is fetching. */
  loading?: boolean;
  /** Additional container classes. */
  className?: string;
}

const DEFAULT_KPI_VALUES: Required<AdminKpiStats> = {
  totalUsers: 4892,
  totalUsersGrowth: '+12.6%',
  skillExchanges: 7421,
  skillExchangesGrowth: '+18.4%',
  sessionsCompleted: 1257,
  sessionsCompletedGrowth: '+16.9%',
  creditsInCirculation: 126340,
  creditsInCirculationGrowth: '+14.2%',
};

const formatMetricValue = (val: number | string): string => {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val.toLocaleString('en-US');
  }
  return String(val);
};

const formatGrowthBadge = (growth: string): { text: string; isNegative: boolean } => {
  const trimmed = growth.trim();
  const isNegative = trimmed.startsWith('-');
  const arrow = trimmed.startsWith('↑') || trimmed.startsWith('↓') ? '' : isNegative ? '↓ ' : '↑ ';
  return {
    text: `${arrow}${trimmed}`,
    isNegative,
  };
};

export const AdminKpiCards: React.FC<AdminKpiCardsProps> = ({
  stats,
  items,
  loading = false,
  className = '',
}) => {
  if (loading) {
    return (
      <div
        aria-label="Loading summary KPI cards"
        className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 ${className}`}
      >
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 shadow-sm animate-pulse"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-100/70" />
              <div className="w-16 h-6 rounded-full bg-slate-100" />
            </div>
            <div className="mt-4 space-y-2">
              <div className="h-7 w-24 rounded-lg bg-slate-200/80" />
              <div className="h-3.5 w-32 rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const cards: AdminKpiCardItem[] = items ?? [
    {
      id: 'total-users',
      label: 'Total Users',
      value: stats?.totalUsers ?? DEFAULT_KPI_VALUES.totalUsers,
      growth: stats?.totalUsersGrowth ?? DEFAULT_KPI_VALUES.totalUsersGrowth,
      icon: <User className="w-5 h-5" />,
    },
    {
      id: 'skill-exchanges',
      label: 'Skill Exchanges',
      value: stats?.skillExchanges ?? DEFAULT_KPI_VALUES.skillExchanges,
      growth: stats?.skillExchangesGrowth ?? DEFAULT_KPI_VALUES.skillExchangesGrowth,
      icon: <ArrowLeftRight className="w-5 h-5" />,
    },
    {
      id: 'sessions-completed',
      label: 'Sessions Completed',
      value: stats?.sessionsCompleted ?? DEFAULT_KPI_VALUES.sessionsCompleted,
      growth: stats?.sessionsCompletedGrowth ?? DEFAULT_KPI_VALUES.sessionsCompletedGrowth,
      icon: <CalendarCheck className="w-5 h-5" />,
    },
    {
      id: 'credits-in-circulation',
      label: 'Credits in Circulation',
      value: stats?.creditsInCirculation ?? DEFAULT_KPI_VALUES.creditsInCirculation,
      growth:
        stats?.creditsInCirculationGrowth ?? DEFAULT_KPI_VALUES.creditsInCirculationGrowth,
      icon: <Coins className="w-5 h-5" />,
    },
  ];

  return (
    <section
      aria-label="Admin dashboard summary KPIs"
      className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 ${className}`}
    >
      {cards.map((card) => {
        const badge = formatGrowthBadge(card.growth);
        return (
          <div
            key={card.id}
            className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow duration-150 flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#FEF3C7] text-[#D9822B] flex items-center justify-center shrink-0">
                {card.icon}
              </div>

              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                  badge.isNegative
                    ? 'bg-rose-50 text-rose-600'
                    : 'bg-[#16A34A]/10 text-[#16A34A]'
                }`}
              >
                {badge.text}
              </span>
            </div>

            <div className="mt-4">
              <div className="text-2xl sm:text-[26px] font-extrabold text-[#0F172A] tracking-tight tabular-nums leading-tight font-['Plus_Jakarta_Sans']">
                {formatMetricValue(card.value)}
              </div>
              <p className="text-xs font-medium text-slate-500 mt-1 truncate">
                {card.label}
              </p>
            </div>
          </div>
        );
      })}
    </section>
  );
};

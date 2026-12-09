import React from 'react';
import { Link } from 'react-router-dom';
import { Users, GraduationCap, User, ShieldCheck } from 'lucide-react';

export interface UserRoleCounts {
  learners?: number;
  learnersGrowth?: string;
  mentors?: number;
  mentorsGrowth?: string;
  admins?: number;
  adminsGrowth?: string;
}

export interface UserRoleBreakdownItem {
  id: string;
  label: string;
  count: number;
  growth: string;
  icon: React.ReactNode;
}

export interface UserManagementSummaryCardProps {
  /** Dynamic role counts & growth percentages from API; defaults to SkillSwap baseline counts. */
  counts?: UserRoleCounts;
  /** Optional custom role rows overriding the default 3-role configuration. */
  roles?: UserRoleBreakdownItem[];
  /** Destination route for the "View Users →" action link (defaults to "/admin/users"). */
  viewUsersPath?: string;
  /** Loading skeleton state. */
  loading?: boolean;
  /** Optional wrapper classes. */
  className?: string;
}

const DEFAULT_COUNTS: Required<UserRoleCounts> = {
  learners: 2941,
  learnersGrowth: '+13.1%',
  mentors: 1658,
  mentorsGrowth: '+11.9%',
  admins: 24,
  adminsGrowth: '0.0%',
};

const formatGrowth = (
  raw: string
): { label: string; toneClass: string } => {
  const trimmed = raw.trim();
  const numeric = parseFloat(trimmed.replace(/[↑↓—\s%]/g, ''));

  if (trimmed.startsWith('—') || numeric === 0) {
    const label = trimmed.startsWith('—') ? trimmed : `— ${trimmed}`;
    return {
      label,
      toneClass: 'bg-slate-100 text-slate-500',
    };
  }

  if (trimmed.startsWith('-') || trimmed.startsWith('↓') || numeric < 0) {
    const label = trimmed.startsWith('↓') ? trimmed : `↓ ${trimmed}`;
    return {
      label,
      toneClass: 'bg-rose-50 text-rose-600',
    };
  }

  const label = trimmed.startsWith('↑') ? trimmed : `↑ ${trimmed}`;
  return {
    label,
    toneClass: 'bg-[#DCFCE7] text-[#16A34A]',
  };
};

export const UserManagementSummaryCard: React.FC<UserManagementSummaryCardProps> = ({
  counts,
  roles,
  viewUsersPath = '/admin/users',
  loading = false,
  className = '',
}) => {
  if (loading) {
    return (
      <section
        aria-label="Loading user management summary"
        className={`bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6 ${className}`}
      >
        <div className="flex items-center justify-between gap-3 mb-5 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100/70" />
            <div className="h-5 w-36 rounded bg-slate-200/80" />
          </div>
          <div className="h-4 w-20 rounded bg-amber-100/70" />
        </div>
        <div className="divide-y divide-[#E2E8F0] animate-pulse">
          {[0, 1, 2].map((i) => (
            <div key={i} className="py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-100" />
                <div className="h-4 w-24 rounded bg-slate-100" />
              </div>
              <div className="flex items-center gap-3">
                <div className="h-4 w-12 rounded bg-slate-200/80" />
                <div className="h-5 w-16 rounded-full bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  const items: UserRoleBreakdownItem[] = roles ?? [
    {
      id: 'learners',
      label: 'Learners',
      count: counts?.learners ?? DEFAULT_COUNTS.learners,
      growth: counts?.learnersGrowth ?? DEFAULT_COUNTS.learnersGrowth,
      icon: <GraduationCap className="w-4 h-4" />,
    },
    {
      id: 'mentors',
      label: 'Mentors',
      count: counts?.mentors ?? DEFAULT_COUNTS.mentors,
      growth: counts?.mentorsGrowth ?? DEFAULT_COUNTS.mentorsGrowth,
      icon: <User className="w-4 h-4" />,
    },
    {
      id: 'admins',
      label: 'Admins',
      count: counts?.admins ?? DEFAULT_COUNTS.admins,
      growth: counts?.adminsGrowth ?? DEFAULT_COUNTS.adminsGrowth,
      icon: <ShieldCheck className="w-4 h-4" />,
    },
  ];

  return (
    <section
      aria-label="User Management"
      className={`bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6 flex flex-col justify-between ${className}`}
    >
      {/* Card Header */}
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#D9822B] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-[#0F172A] leading-tight truncate font-['Plus_Jakarta_Sans']">
              User Management
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              Active community members by role
            </p>
          </div>
        </div>

        <Link
          to={viewUsersPath}
          className="text-xs sm:text-sm font-semibold text-[#D9822B] hover:text-[#B8691D] transition-colors whitespace-nowrap shrink-0"
        >
          View Users →
        </Link>
      </div>

      {/* Role Breakdown List */}
      <ul className="divide-y divide-[#E2E8F0]" aria-label="Role breakdown list">
        {items.map((item) => {
          const badge = formatGrowth(item.growth);
          return (
            <li
              key={item.id}
              className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-slate-600 flex items-center justify-center shrink-0">
                  {item.icon}
                </div>
                <span className="text-xs sm:text-sm font-semibold text-[#0F172A] truncate">
                  {item.label}
                </span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="text-sm sm:text-base font-extrabold text-[#0F172A] tabular-nums font-['Plus_Jakarta_Sans']">
                  {item.count.toLocaleString('en-US')}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${badge.toneClass}`}
                >
                  {badge.label}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

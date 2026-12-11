import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Settings,
  UserPlus,
  ArrowLeftRight,
  Calendar,
  Coins,
  ShieldCheck,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';

export type PlatformToggleKey =
  | 'userRegistration'
  | 'skillExchangeRequests'
  | 'sessionScheduling'
  | 'creditRewards'
  | 'autoContentModeration';

export interface PlatformQuickToggleItem {
  id: PlatformToggleKey | string;
  label: string;
  enabled: boolean;
  icon: React.ReactNode;
}

export interface PlatformSettingsQuickCardProps {
  /** Optional custom toggle rows overriding the default 5 SkillSwap feature toggles. */
  toggles?: PlatformQuickToggleItem[];
  /** Optional async callback invoked when a toggle switch changes. */
  onToggle?: (id: string, nextValue: boolean) => Promise<void> | void;
  /** Route for the "View All" action link (defaults to "/admin/settings"). */
  viewAllPath?: string;
  /** Loading skeleton state. */
  loading?: boolean;
  /** Optional wrapper classes. */
  className?: string;
}

export const DEFAULT_PLATFORM_TOGGLES: PlatformQuickToggleItem[] = [
  {
    id: 'userRegistration',
    label: 'User Registration',
    enabled: true,
    icon: <UserPlus className="w-4 h-4" />,
  },
  {
    id: 'skillExchangeRequests',
    label: 'Skill Exchange Requests',
    enabled: true,
    icon: <ArrowLeftRight className="w-4 h-4" />,
  },
  {
    id: 'sessionScheduling',
    label: 'Session Scheduling',
    enabled: true,
    icon: <Calendar className="w-4 h-4" />,
  },
  {
    id: 'creditRewards',
    label: 'Credit Rewards',
    enabled: true,
    icon: <Coins className="w-4 h-4" />,
  },
  {
    id: 'autoContentModeration',
    label: 'Content Moderation (Auto)',
    enabled: true,
    icon: <ShieldCheck className="w-4 h-4" />,
  },
];

export const PlatformSettingsQuickCard: React.FC<PlatformSettingsQuickCardProps> = ({
  toggles: initialToggles = DEFAULT_PLATFORM_TOGGLES,
  onToggle,
  viewAllPath = '/admin/settings',
  loading = false,
  className = '',
}) => {
  const [items, setItems] = useState<PlatformQuickToggleItem[]>(initialToggles);
  const [savingMap, setSavingMap] = useState<Record<string, boolean>>({});
  const toast = useToast();

  const handleSwitch = async (target: PlatformQuickToggleItem) => {
    if (savingMap[target.id]) return;

    const previousValue = target.enabled;
    const nextValue = !previousValue;

    // Optimistically update visual state and lock switch while saving
    setItems((prev) =>
      prev.map((item) =>
        item.id === target.id ? { ...item, enabled: nextValue } : item
      )
    );
    setSavingMap((prev) => ({ ...prev, [target.id]: true }));

    try {
      if (onToggle) {
        await onToggle(target.id, nextValue);
      } else {
        await new Promise((resolve) => setTimeout(resolve, 120));
      }
      toast.success(
        `${target.label} updated (${nextValue ? 'Enabled' : 'Disabled'})`,
        `${target.label} updated`
      );
    } catch (err: any) {
      // Roll back optimistic state on error
      setItems((prev) =>
        prev.map((item) =>
          item.id === target.id ? { ...item, enabled: previousValue } : item
        )
      );
      toast.error(
        err?.message || `Failed to update ${target.label}.`,
        'Update Failed'
      );
    } finally {
      setSavingMap((prev) => ({ ...prev, [target.id]: false }));
    }
  };

  if (loading) {
    return (
      <section
        aria-label="Loading platform settings"
        className={`bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6 ${className}`}
      >
        <div className="flex items-center justify-between gap-3 mb-5 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100/70" />
            <div className="h-5 w-36 rounded bg-slate-200/80" />
          </div>
          <div className="h-4 w-14 rounded bg-amber-100/70" />
        </div>
        <div className="divide-y divide-[#E2E8F0] animate-pulse">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-100" />
                <div className="h-4 w-40 rounded bg-slate-100" />
              </div>
              <div className="w-11 h-6 rounded-full bg-amber-100/70" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Platform Settings"
      className={`bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6 flex flex-col justify-between ${className}`}
    >
      {/* Card Header */}
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#D9822B] flex items-center justify-center shrink-0">
            <Settings className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-[#0F172A] leading-tight truncate font-['Plus_Jakarta_Sans']">
              Platform Settings
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              Quick feature controls &amp; safeguards
            </p>
          </div>
        </div>

        <Link
          to={viewAllPath}
          className="text-xs sm:text-sm font-semibold text-[#D9822B] hover:text-[#B8691D] transition-colors whitespace-nowrap shrink-0"
        >
          View All
        </Link>
      </div>

      {/* Feature Toggle Rows */}
      <ul className="divide-y divide-[#E2E8F0]" aria-label="Platform feature toggles">
        {items.map((item) => {
          const isSaving = Boolean(savingMap[item.id]);
          return (
            <li
              key={item.id}
              className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-slate-600 flex items-center justify-center shrink-0">
                  {item.icon}
                </div>
                <span className="text-xs sm:text-sm font-semibold text-[#0F172A] truncate">
                  {item.label}
                </span>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={item.enabled}
                aria-label={`Toggle ${item.label}`}
                disabled={isSaving}
                onClick={() => void handleSwitch(item)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#D9822B]/30 focus:ring-offset-1 ${
                  item.enabled ? 'bg-[#D9822B]' : 'bg-slate-200'
                } ${isSaving ? 'opacity-60 cursor-wait' : 'cursor-pointer'}`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-[18px] w-[18px] rounded-full bg-white shadow-sm transform transition-transform duration-200 ease-in-out ${
                    item.enabled ? 'translate-x-[22px]' : 'translate-x-[3px]'
                  }`}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

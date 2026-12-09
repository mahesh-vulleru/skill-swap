import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Clock, UserCheck, Globe, Hash } from 'lucide-react';
import { Modal } from '../common/Modal';

export type AuditActionType = 'UPDATE' | 'MODERATE' | 'SUSPEND' | 'CREATE';

export interface RecentAuditLogItem {
  id: string;
  timestamp: string;
  admin: string;
  action: AuditActionType;
  target: string;
  details: string;
  metadata?: Record<string, unknown>;
}

export interface RecentAuditLogsCardProps {
  /** Optional list of audit log rows overriding the default 5 SkillSwap entries. */
  logs?: RecentAuditLogItem[];
  /** Destination route for the "View All Logs →" link (defaults to "/admin/audit-logs"). */
  viewAllLogsPath?: string;
  /** Optional custom click handler; if omitted, opens the built-in metadata modal. */
  onRowClick?: (log: RecentAuditLogItem) => void;
  /** Loading skeleton state. */
  loading?: boolean;
  /** Optional wrapper classes. */
  className?: string;
}

export const DEFAULT_RECENT_AUDIT_LOGS: RecentAuditLogItem[] = [
  {
    id: 'audit-101',
    timestamp: 'Dec 7, 2026, 10:24 AM',
    admin: 'admin@skillswap.com',
    action: 'UPDATE',
    target: 'Platform Settings',
    details: 'Updated credit reward to 50 credits.',
    metadata: {
      event: 'PLATFORM_SETTINGS_UPDATED',
      category: 'settings',
      ipAddress: '192.168.1.24',
      changes: { sessionTeachingCredits: { previous: 10, next: 50 } },
    },
  },
  {
    id: 'audit-102',
    timestamp: 'Dec 7, 2026, 09:51 AM',
    admin: 'admin@skillswap.com',
    action: 'MODERATE',
    target: 'User (user_3921)',
    details: 'Issued a content warning',
    metadata: {
      event: 'USER_WARNING_ISSUED',
      category: 'moderation',
      ipAddress: '192.168.1.24',
      reportId: 'rep_3921',
      severity: 'warning',
    },
  },
  {
    id: 'audit-103',
    timestamp: 'Dec 6, 2026, 06:37 PM',
    admin: 'admin@skillswap.com',
    action: 'SUSPEND',
    target: 'User (user_4287)',
    details: 'Suspended account for 3 days',
    metadata: {
      event: 'USER_ACCOUNT_SUSPENDED',
      category: 'moderation',
      ipAddress: '192.168.1.18',
      durationDays: 3,
      reason: 'Inappropriate messaging behavior',
    },
  },
  {
    id: 'audit-104',
    timestamp: 'Dec 6, 2026, 04:12 PM',
    admin: 'admin@skillswap.com',
    action: 'CREATE',
    target: 'System',
    details: 'Created platform announcement',
    metadata: {
      event: 'SYSTEM_ANNOUNCEMENT_CREATED',
      category: 'system',
      ipAddress: '192.168.1.18',
      audience: 'all_users',
    },
  },
  {
    id: 'audit-105',
    timestamp: 'Dec 6, 2026, 11:05 AM',
    admin: 'admin@skillswap.com',
    action: 'UPDATE',
    target: 'Skill Category',
    details: 'Added "Data Science" category',
    metadata: {
      event: 'SKILL_CATEGORY_UPDATED',
      category: 'settings',
      ipAddress: '192.168.1.11',
      addedSlug: 'data-science',
    },
  },
];

const ACTION_BADGE_MAP: Record<AuditActionType, string> = {
  UPDATE: 'bg-blue-50 text-blue-700 border border-blue-200/80',
  MODERATE: 'bg-[#FEF3C7] text-[#D9822B] border border-[#D9822B]/25',
  SUSPEND: 'bg-rose-50 text-rose-700 border border-rose-200/80',
  CREATE: 'bg-[#DCFCE7] text-[#16A34A] border border-[#16A34A]/25',
};

export const RecentAuditLogsCard: React.FC<RecentAuditLogsCardProps> = ({
  logs = DEFAULT_RECENT_AUDIT_LOGS,
  viewAllLogsPath = '/admin/audit-logs',
  onRowClick,
  loading = false,
  className = '',
}) => {
  const [selectedLog, setSelectedLog] = useState<RecentAuditLogItem | null>(null);

  const handleRowSelect = (log: RecentAuditLogItem) => {
    if (onRowClick) {
      onRowClick(log);
      return;
    }
    setSelectedLog(log);
  };

  if (loading) {
    return (
      <section
        aria-label="Loading recent audit logs"
        className={`bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6 ${className}`}
      >
        <div className="flex items-center justify-between gap-3 mb-5 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100/70" />
            <div className="h-5 w-40 rounded bg-slate-200/80" />
          </div>
          <div className="h-4 w-24 rounded bg-amber-100/70" />
        </div>
        <div className="space-y-3 animate-pulse">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-10 w-full rounded-lg bg-slate-100"
            />
          ))}
        </div>
      </section>
    );
  }

  return (
    <>
      <section
        aria-label="Recent Audit Logs"
        className={`bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6 ${className}`}
      >
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#D9822B] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-[#0F172A] leading-tight truncate font-['Plus_Jakarta_Sans']">
                Recent Audit Logs
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                Latest administrative &amp; moderation events across SkillSwap
              </p>
            </div>
          </div>

          <Link
            to={viewAllLogsPath}
            className="text-xs sm:text-sm font-semibold text-[#D9822B] hover:text-[#B8691D] transition-colors whitespace-nowrap shrink-0"
          >
            View All Logs →
          </Link>
        </div>

        {/* Responsive Table Wrapper */}
        <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
          <table className="w-full min-w-[700px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th scope="col" className="py-3 px-3.5 rounded-l-lg">
                  Timestamp
                </th>
                <th scope="col" className="py-3 px-3.5">
                  Admin
                </th>
                <th scope="col" className="py-3 px-3.5">
                  Action
                </th>
                <th scope="col" className="py-3 px-3.5">
                  Target
                </th>
                <th scope="col" className="py-3 px-3.5 rounded-r-lg">
                  Details
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {logs.map((entry) => (
                <tr
                  key={entry.id}
                  tabIndex={0}
                  onClick={() => handleRowSelect(entry)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleRowSelect(entry);
                    }
                  }}
                  className="hover:bg-[#F8FAFC] focus:bg-[#F8FAFC] focus:outline-none cursor-pointer transition-colors"
                >
                  <td className="py-3.5 px-3.5 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                    {entry.timestamp}
                  </td>
                  <td className="py-3.5 px-3.5 text-xs font-medium text-[#0F172A] whitespace-nowrap">
                    {entry.admin}
                  </td>
                  <td className="py-3.5 px-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide ${
                        ACTION_BADGE_MAP[entry.action]
                      }`}
                    >
                      {entry.action}
                    </span>
                  </td>
                  <td className="py-3.5 px-3.5 text-xs font-semibold text-[#0F172A] whitespace-nowrap">
                    {entry.target}
                  </td>
                  <td className="py-3.5 px-3.5 text-xs text-slate-600">
                    {entry.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Audit Log Metadata Inspection Modal */}
      <Modal
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Audit Log Metadata"
        maxWidth="md"
      >
        {selectedLog && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide ${
                  ACTION_BADGE_MAP[selectedLog.action]
                }`}
              >
                {selectedLog.action}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <Clock className="w-3.5 h-3.5" />
                {selectedLog.timestamp}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl border border-[#E2E8F0] bg-white">
                <span className="inline-flex items-center gap-1 text-slate-400 mb-1">
                  <UserCheck className="w-3.5 h-3.5" /> Actor
                </span>
                <p className="font-semibold text-[#0F172A]">{selectedLog.admin}</p>
              </div>
              <div className="p-3 rounded-xl border border-[#E2E8F0] bg-white">
                <span className="inline-flex items-center gap-1 text-slate-400 mb-1">
                  <Hash className="w-3.5 h-3.5" /> Target &amp; Log ID
                </span>
                <p className="font-semibold text-[#0F172A]">
                  {selectedLog.target}{' '}
                  <span className="text-slate-400 font-mono">({selectedLog.id})</span>
                </p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Summary
              </h4>
              <p className="text-xs sm:text-sm text-[#0F172A] p-3.5 rounded-xl border border-[#E2E8F0] bg-white">
                {selectedLog.details}
              </p>
            </div>

            {selectedLog.metadata && (
              <div>
                <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  <Globe className="w-3.5 h-3.5" /> Event Payload
                </h4>
                <pre className="text-[11px] font-mono bg-[#0F172A] text-slate-100 p-3.5 rounded-xl overflow-x-auto">
                  {JSON.stringify(selectedLog.metadata, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
};

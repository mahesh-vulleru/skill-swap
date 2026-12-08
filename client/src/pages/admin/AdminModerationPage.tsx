import React, { useState, useEffect, useCallback } from 'react';
import {
  Flag,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { EmptyState } from '../../components/common/EmptyState';
import { SkeletonRow } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';

type ModerationStatus = 'pending' | 'resolved' | 'dismissed';
type StatusFilter = 'all' | ModerationStatus;

interface IModerationUserRef {
  _id: string;
  name?: string;
  email?: string;
  role?: string;
  status?: string;
}

interface IModerationReport {
  _id: string;
  reporter: IModerationUserRef | string;
  reportedUser: IModerationUserRef | string;
  reason: string;
  status: ModerationStatus;
  resolutionNotes: string;
  createdAt: string;
  updatedAt: string;
}

const STATUS_BADGE_MAP: Record<
  ModerationStatus,
  { variant: 'amber' | 'emerald' | 'stone'; label: string }
> = {
  pending: { variant: 'amber', label: 'Pending' },
  resolved: { variant: 'emerald', label: 'Resolved' },
  dismissed: { variant: 'stone', label: 'Dismissed' },
};

const STATUS_FILTER_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All Statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'dismissed', label: 'Dismissed' },
];

const getUserDisplay = (userRef: IModerationUserRef | string | undefined) => {
  if (!userRef) return { name: 'Unknown', email: '' };
  if (typeof userRef === 'string') return { name: userRef, email: '' };
  return { name: userRef.name || 'Unknown', email: userRef.email || '' };
};

export const AdminModerationPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();

  const [reports, setReports] = useState<IModerationReport[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    if (authLoading) return;
    if (!user || user.role !== 'admin') {
      setError('Administrator privileges are required to access moderation reports.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{
        success: boolean;
        count: number;
        reports: IModerationReport[];
        message?: string;
      }>('/admin/moderation', {
        params: statusFilter === 'all' ? undefined : { status: statusFilter },
      });

      if (!res.data?.success) {
        throw new Error(res.data?.message || 'Failed to load moderation reports.');
      }

      const loaded = res.data.reports || [];
      setReports(loaded);
      setNotesById((prev) => {
        const next: Record<string, string> = { ...prev };
        for (const item of loaded) {
          if (next[item._id] === undefined) {
            next[item._id] = item.resolutionNotes || '';
          }
        }
        return next;
      });
    } catch (err: any) {
      const message = err?.message || 'Failed to load moderation reports.';
      setError(message);
      toastError(message);
    } finally {
      setLoading(false);
    }
  }, [authLoading, user, statusFilter, toastError]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleAction = async (report: IModerationReport, nextStatus: 'resolved' | 'dismissed') => {
    const trimmedNotes = (notesById[report._id] ?? report.resolutionNotes ?? '').trim();
    setUpdatingId(report._id);

    try {
      const res = await api.put<{
        success: boolean;
        message?: string;
        report: IModerationReport;
      }>(`/admin/moderation/${report._id}`, {
        status: nextStatus,
        resolutionNotes: trimmedNotes,
      });

      if (!res.data?.success) {
        throw new Error(res.data?.message || 'Failed to update moderation report.');
      }

      toastSuccess(res.data.message || `Report marked as ${nextStatus}.`);
      await loadReports();
    } catch (err: any) {
      toastError(err?.message || 'Failed to update moderation report.');
    } finally {
      setUpdatingId(null);
    }
  };

  const pendingCount = reports.filter((r) => r.status === 'pending').length;
  const resolvedCount = reports.filter((r) => r.status === 'resolved').length;
  const dismissedCount = reports.filter((r) => r.status === 'dismissed').length;

  return (
    <div className="min-h-screen bg-cream-100 flex flex-col font-sans">
      <AdminHeader
        title="Community Reports & Moderation"
        subtitle="Review user moderation reports and record inline resolution notes"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        <Breadcrumbs
          items={[
            { label: 'Administration', href: '/admin' },
            { label: 'Reports & Moderation' },
          ]}
        />

        {/* Operational Banner */}
        <div className="p-5 sm:p-6 rounded-2xl bg-purple-950 text-white border border-purple-800 shadow-elevated flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-xl bg-purple-900 border border-purple-700 text-purple-300 flex-shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold font-['Plus_Jakarta_Sans']">
                Moderation Queue Active
              </h2>
              <p className="text-xs text-purple-200 mt-1 max-w-2xl leading-relaxed">
                Filter submitted reports by status, add resolution notes inline, and resolve or dismiss cases directly from the queue.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-stretch sm:self-auto justify-end flex-shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadReports()}
              disabled={loading}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
              className="bg-purple-900/40 text-purple-200 border-purple-700 hover:bg-purple-900 hover:text-white"
            >
              Refresh
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => navigate('/admin/users')}
              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              User Management
            </Button>
          </div>
        </div>

        {/* Status Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {(
            [
              {
                status: 'pending' as const,
                label: 'Pending',
                count: pendingCount,
                iconBg: 'bg-amber-50 text-amber-700',
                icon: <Flag className="w-5 h-5" />,
              },
              {
                status: 'resolved' as const,
                label: 'Resolved',
                count: resolvedCount,
                iconBg: 'bg-emerald-50 text-emerald-700',
                icon: <CheckCircle2 className="w-5 h-5" />,
              },
              {
                status: 'dismissed' as const,
                label: 'Dismissed',
                count: dismissedCount,
                iconBg: 'bg-stone-100 text-stone-600',
                icon: <XCircle className="w-5 h-5" />,
              },
            ]
          ).map((card) => {
            const isSelected = statusFilter === card.status;
            return (
              <button
                key={card.status}
                type="button"
                onClick={() => setStatusFilter(isSelected ? 'all' : card.status)}
                className="text-left focus:outline-none rounded-2xl"
              >
                <Card
                  className={`p-4 sm:p-5 bg-white flex items-center gap-3.5 transition-all ${
                    isSelected ? 'ring-2 ring-purple-600 border-purple-300' : 'hover:border-stone-300'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl ${card.iconBg} flex items-center justify-center flex-shrink-0`}
                  >
                    {card.icon}
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wide">
                      {card.label}
                    </p>
                    <p className="text-xl font-extrabold text-stone-900 font-['Plus_Jakarta_Sans']">
                      {card.count}
                    </p>
                  </div>
                </Card>
              </button>
            );
          })}
        </div>

        {/* Filter Controls */}
        <div className="p-4 bg-white rounded-2xl border border-stone-200/80 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {STATUS_FILTER_OPTIONS.map((option) => {
              const active = statusFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setStatusFilter(option.value)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-purple-700 text-white'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-700 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            >
              {STATUS_FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            {statusFilter !== 'all' && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setStatusFilter('all')}
                leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              >
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Reports Table / Loading / Error / Empty States */}
        <Card className="p-4 sm:p-6 bg-white">
          {loading ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading moderation reports">
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
            </div>
          ) : error ? (
            <div
              role="alert"
              className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-rose-950">Unable to load moderation queue</h3>
                  <p className="text-xs text-rose-700 mt-1">{error}</p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadReports()}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Retry
              </Button>
            </div>
          ) : reports.length === 0 ? (
            <EmptyState
              title="No matching moderation reports"
              description={
                statusFilter !== 'all'
                  ? `There are no ${statusFilter} moderation reports right now.`
                  : 'There are currently no moderation reports in the queue.'
              }
              action={
                statusFilter !== 'all'
                  ? { label: 'Show All Reports', onClick: () => setStatusFilter('all') }
                  : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto -mx-4 sm:mx-0 px-4 sm:px-0">
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead>
                  <tr className="border-b border-stone-200/80 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    <th className="pb-3 pr-4">Reported User</th>
                    <th className="pb-3 pr-4">Reporter</th>
                    <th className="pb-3 pr-4">Reason</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3 pr-4">Submitted</th>
                    <th className="pb-3 text-right">Resolution & Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-xs">
                  {reports.map((report) => {
                    const reporter = getUserDisplay(report.reporter);
                    const reportedUser = getUserDisplay(report.reportedUser);
                    const statusMeta = STATUS_BADGE_MAP[report.status] || STATUS_BADGE_MAP.pending;
                    const isPending = report.status === 'pending';
                    const isUpdating = updatingId === report._id;

                    return (
                      <tr key={report._id} className="hover:bg-stone-50/70 align-top">
                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-stone-900">{reportedUser.name}</div>
                          {reportedUser.email && (
                            <div className="text-[11px] text-stone-400">{reportedUser.email}</div>
                          )}
                        </td>

                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-stone-900">{reporter.name}</div>
                          {reporter.email && (
                            <div className="text-[11px] text-stone-400">{reporter.email}</div>
                          )}
                        </td>

                        <td className="py-3.5 pr-4 max-w-xs">
                          <p className="font-medium text-stone-800 break-words">{report.reason}</p>
                        </td>

                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <Badge variant={statusMeta.variant} size="sm">
                            {statusMeta.label}
                          </Badge>
                        </td>

                        <td className="py-3.5 pr-4 text-stone-500 whitespace-nowrap">
                          {new Date(report.createdAt).toLocaleString()}
                        </td>

                        <td className="py-3.5 text-right min-w-[280px]">
                          {isPending ? (
                            <div className="flex flex-col items-end gap-2">
                              <input
                                type="text"
                                aria-label={`Resolution notes for report ${report._id}`}
                                placeholder="Add resolution notes..."
                                value={notesById[report._id] ?? ''}
                                disabled={isUpdating}
                                onChange={(e) =>
                                  setNotesById((prev) => ({
                                    ...prev,
                                    [report._id]: e.target.value,
                                  }))
                                }
                                className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600"
                              />
                              <div className="flex items-center gap-2">
                                <Button
                                  type="button"
                                  variant="forest"
                                  size="sm"
                                  disabled={isUpdating}
                                  isLoading={isUpdating}
                                  onClick={() => void handleAction(report, 'resolved')}
                                >
                                  Resolve
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={isUpdating}
                                  onClick={() => void handleAction(report, 'dismissed')}
                                >
                                  Dismiss
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="text-left sm:text-right text-[11px] text-stone-600">
                              {report.resolutionNotes ? (
                                <span className="inline-block bg-purple-50 text-purple-900 px-2.5 py-1 rounded-lg border border-purple-100">
                                  {report.resolutionNotes}
                                </span>
                              ) : (
                                <span className="text-stone-400 italic">No resolution notes</span>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

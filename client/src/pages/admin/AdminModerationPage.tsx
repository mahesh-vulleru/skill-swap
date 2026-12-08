import React, { useState, useEffect, useCallback } from 'react';
import {
  Flag,
  ShieldAlert,
  Clock,
  CheckCircle2,
  XCircle,
  Search,
  ArrowRight,
  Eye,
  MessageSquareWarning,
  UserX,
  CalendarX,
  AlertTriangle,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { Modal } from '../../components/common/Modal';
import { Select } from '../../components/common/Select';
import { Textarea } from '../../components/common/Textarea';
import { EmptyState } from '../../components/common/EmptyState';
import { SkeletonRow } from '../../components/common/Skeleton';
import { Pagination } from '../../components/common/Pagination';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  EMPTY_REPORT_COUNTS,
  NEXT_STATUS_OPTIONS,
  fetchAdminReports,
  getDefaultNextReportStatus,
  isTerminalReportStatus,
  updateAdminReport,
  validateAdminReportUpdate,
} from '../../services/moderationService';
import { IReport, IReportCounts, ReportStatus } from '../../types';

export const STATUS_BADGE_MAP: Record<
  ReportStatus,
  { variant: 'amber' | 'blue' | 'emerald' | 'stone'; label: string }
> = {
  pending: { variant: 'amber', label: 'Pending' },
  under_review: { variant: 'blue', label: 'Under Review' },
  resolved: { variant: 'emerald', label: 'Resolved' },
  dismissed: { variant: 'stone', label: 'Dismissed' },
};

export const TARGET_BADGE_MAP: Record<
  IReport['targetType'],
  { variant: 'purple' | 'orange' | 'blue'; label: string; icon: React.ReactNode }
> = {
  user: { variant: 'purple', label: 'User', icon: <UserX className="w-3 h-3" /> },
  session: { variant: 'blue', label: 'Session', icon: <CalendarX className="w-3 h-3" /> },
  message: { variant: 'orange', label: 'Message', icon: <MessageSquareWarning className="w-3 h-3" /> },
};

export const REASON_LABELS: Record<IReport['reason'], string> = {
  harassment: 'Harassment',
  spam: 'Spam',
  inappropriate_content: 'Inappropriate Content',
  no_show: 'Session No-Show',
  scam: 'Suspected Scam',
  safety_concern: 'Safety Concern',
  other: 'Other',
};

const getUserDisplay = (
  userRef: IReport['reporter'] | IReport['reportedUser'] | IReport['reviewedBy']
) => {
  if (!userRef) return { name: 'Unknown', email: '' };
  if (typeof userRef === 'string') return { name: userRef, email: '' };
  return { name: userRef.name || 'Unknown', email: userRef.email || '' };
};

export interface AdminModerationViewProps {
  reports: IReport[];
  counts: IReportCounts;
  loading: boolean;
  error: string | null;
  searchTerm: string;
  statusFilter: string;
  targetTypeFilter: string;
  reasonFilter: string;
  page: number;
  totalPages: number;
  selectedReport: IReport | null;
  nextStatus: ReportStatus;
  resolutionNotes: string;
  formError: string | null;
  saving: boolean;
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (value: string) => void;
  onTargetTypeFilterChange: (value: string) => void;
  onReasonFilterChange: (value: string) => void;
  onResetFilters: () => void;
  onPageChange: (page: number) => void;
  onRetry: () => void;
  onOpenReview: (report: IReport) => void;
  onCloseReview: () => void;
  onNextStatusChange: (status: ReportStatus) => void;
  onResolutionNotesChange: (notes: string) => void;
  onSubmitUpdate: (e: React.FormEvent) => void;
  onNavigateUsers: (search?: string) => void;
}

export const AdminModerationView: React.FC<AdminModerationViewProps> = ({
  reports,
  counts,
  loading,
  error,
  searchTerm,
  statusFilter,
  targetTypeFilter,
  reasonFilter,
  page,
  totalPages,
  selectedReport,
  nextStatus,
  resolutionNotes,
  formError,
  saving,
  onSearchChange,
  onStatusFilterChange,
  onTargetTypeFilterChange,
  onReasonFilterChange,
  onResetFilters,
  onPageChange,
  onRetry,
  onOpenReview,
  onCloseReview,
  onNextStatusChange,
  onResolutionNotesChange,
  onSubmitUpdate,
  onNavigateUsers,
}) => {
  const hasActiveFilters =
    searchTerm.trim().length > 0 ||
    statusFilter !== 'all' ||
    targetTypeFilter !== 'all' ||
    reasonFilter !== 'all';

  const isSelectedTerminal = selectedReport
    ? isTerminalReportStatus(selectedReport.status)
    : false;

  const summaryCards: Array<{
    status: ReportStatus;
    label: string;
    count: number;
    iconBg: string;
    icon: React.ReactNode;
  }> = [
    {
      status: 'pending',
      label: 'Pending',
      count: counts.pending,
      iconBg: 'bg-amber-50 text-amber-700',
      icon: <Flag className="w-5 h-5" />,
    },
    {
      status: 'under_review',
      label: 'Under Review',
      count: counts.under_review,
      iconBg: 'bg-sky-50 text-sky-700',
      icon: <Clock className="w-5 h-5" />,
    },
    {
      status: 'resolved',
      label: 'Resolved',
      count: counts.resolved,
      iconBg: 'bg-emerald-50 text-emerald-700',
      icon: <CheckCircle2 className="w-5 h-5" />,
    },
    {
      status: 'dismissed',
      label: 'Dismissed',
      count: counts.dismissed,
      iconBg: 'bg-stone-100 text-stone-600',
      icon: <XCircle className="w-5 h-5" />,
    },
  ];

  return (
    <div className="min-h-screen bg-cream-100 flex flex-col font-sans">
      <AdminHeader
        title="Community Reports & Moderation"
        subtitle="Review user, session, and message abuse reports with auditable resolution notes"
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
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold font-['Plus_Jakarta_Sans']">
                  Moderation Queue Active
                </h2>
                <Badge variant="purple" size="sm">
                  Privacy-Safe References
                </Badge>
              </div>
              <p className="text-xs text-purple-200 mt-1 max-w-2xl leading-relaxed">
                Reports reference target entities without duplicating private message contents. Review active reports, record resolution notes, and escalate account suspensions in User Management.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-stretch sm:self-auto justify-end flex-shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetry}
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
              onClick={() => onNavigateUsers()}
              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              User Management
            </Button>
          </div>
        </div>

        {/* Status Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {summaryCards.map((card) => {
            const isSelected = statusFilter === card.status;
            return (
              <button
                key={card.status}
                type="button"
                onClick={() => onStatusFilterChange(isSelected ? 'all' : card.status)}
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
        <div className="p-4 bg-white rounded-2xl border border-stone-200/80 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              aria-label="Search reports"
              placeholder="Search details, notes, or user..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 justify-end">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              className="px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-700 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="under_review">Under Review</option>
              <option value="resolved">Resolved</option>
              <option value="dismissed">Dismissed</option>
            </select>

            <select
              aria-label="Filter by target type"
              value={targetTypeFilter}
              onChange={(e) => onTargetTypeFilterChange(e.target.value)}
              className="px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-700 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            >
              <option value="all">All Entities</option>
              <option value="user">User</option>
              <option value="session">Session</option>
              <option value="message">Message</option>
            </select>

            <select
              aria-label="Filter by reason"
              value={reasonFilter}
              onChange={(e) => onReasonFilterChange(e.target.value)}
              className="px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-700 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            >
              <option value="all">All Reasons</option>
              <option value="harassment">Harassment</option>
              <option value="spam">Spam</option>
              <option value="inappropriate_content">Inappropriate Content</option>
              <option value="no_show">Session No-Show</option>
              <option value="scam">Suspected Scam</option>
              <option value="safety_concern">Safety Concern</option>
              <option value="other">Other</option>
            </select>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onResetFilters}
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
                onClick={onRetry}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Retry
              </Button>
            </div>
          ) : reports.length === 0 ? (
            <EmptyState
              title="No matching reports"
              description={
                hasActiveFilters
                  ? 'No moderation reports match your active filters. Try clearing one or more filters.'
                  : 'There are currently no community moderation reports in the queue.'
              }
              action={
                hasActiveFilters
                  ? { label: 'Reset Filters', onClick: onResetFilters }
                  : undefined
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto -mx-4 sm:mx-0 px-4 sm:px-0">
                <table className="w-full text-left border-collapse min-w-[780px]">
                  <thead>
                    <tr className="border-b border-stone-200/80 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                      <th className="pb-3 pr-4">Target</th>
                      <th className="pb-3 pr-4">Reporter</th>
                      <th className="pb-3 pr-4">Reason & Context</th>
                      <th className="pb-3 pr-4">Status</th>
                      <th className="pb-3 pr-4">Submitted</th>
                      <th className="pb-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-xs">
                    {reports.map((report) => {
                      const reporter = getUserDisplay(report.reporter);
                      const reportedUser = getUserDisplay(report.reportedUser);
                      const targetMeta = TARGET_BADGE_MAP[report.targetType];
                      const statusMeta = STATUS_BADGE_MAP[report.status];
                      const isTerminal = isTerminalReportStatus(report.status);

                      return (
                        <tr key={report._id} className="hover:bg-stone-50/70 align-top">
                          <td className="py-3.5 pr-4">
                            <Badge variant={targetMeta.variant} size="sm" icon={targetMeta.icon}>
                              {targetMeta.label}
                            </Badge>
                            <div className="mt-1.5 font-semibold text-stone-900">
                              {report.reportedUser
                                ? reportedUser.name
                                : `Ref #${report.targetId.slice(-6)}`}
                            </div>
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
                            <span className="font-bold text-stone-800">
                              {REASON_LABELS[report.reason] || report.reason}
                            </span>
                            {report.details ? (
                              <p className="text-stone-600 mt-1 line-clamp-2 break-words">
                                {report.details}
                              </p>
                            ) : (
                              <p className="text-stone-400 italic mt-1">
                                No additional details provided
                              </p>
                            )}
                            {report.resolutionNotes && (
                              <p className="text-[11px] text-purple-800 bg-purple-50 px-2 py-1 rounded-lg mt-1.5 border border-purple-100">
                                <strong>Resolution:</strong> {report.resolutionNotes}
                              </p>
                            )}
                          </td>

                          <td className="py-3.5 pr-4">
                            <Badge variant={statusMeta.variant} size="sm">
                              {statusMeta.label}
                            </Badge>
                          </td>

                          <td className="py-3.5 pr-4 text-stone-500 whitespace-nowrap">
                            {new Date(report.createdAt).toLocaleDateString()}
                          </td>

                          <td className="py-3.5 text-right">
                            <Button
                              type="button"
                              variant={isTerminal ? 'outline' : 'secondary'}
                              size="sm"
                              leftIcon={<Eye className="w-3.5 h-3.5" />}
                              onClick={() => onOpenReview(report)}
                            >
                              {isTerminal ? 'View' : 'Review'}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="pt-5 border-t border-stone-100 mt-4">
                  <Pagination
                    currentPage={page}
                    totalPages={totalPages}
                    onPageChange={onPageChange}
                  />
                </div>
              )}
            </>
          )}
        </Card>
      </div>

      {/* Review & Resolution Modal */}
      <Modal
        isOpen={Boolean(selectedReport)}
        onClose={onCloseReview}
        title="Moderation Report Review"
        maxWidth="lg"
      >
        {selectedReport && (
          <form onSubmit={onSubmitUpdate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-stone-50 border border-stone-200/80 text-xs">
              <div>
                <span className="text-stone-400 font-semibold uppercase block text-[10px]">
                  Reporter
                </span>
                <span className="font-bold text-stone-900">
                  {getUserDisplay(selectedReport.reporter).name}
                </span>
                {getUserDisplay(selectedReport.reporter).email && (
                  <span className="block text-[11px] text-stone-500">
                    {getUserDisplay(selectedReport.reporter).email}
                  </span>
                )}
              </div>
              <div>
                <span className="text-stone-400 font-semibold uppercase block text-[10px]">
                  Target ({selectedReport.targetType})
                </span>
                <span className="font-bold text-stone-900">
                  {selectedReport.reportedUser
                    ? getUserDisplay(selectedReport.reportedUser).name
                    : selectedReport.targetId}
                </span>
                <span className="block text-[11px] text-stone-400 font-mono">
                  ID: {selectedReport.targetId}
                </span>
              </div>
              <div>
                <span className="text-stone-400 font-semibold uppercase block text-[10px]">
                  Reason
                </span>
                <span className="font-bold text-stone-900">
                  {REASON_LABELS[selectedReport.reason]}
                </span>
              </div>
              <div>
                <span className="text-stone-400 font-semibold uppercase block text-[10px]">
                  Current Status
                </span>
                <Badge variant={STATUS_BADGE_MAP[selectedReport.status].variant} size="sm">
                  {STATUS_BADGE_MAP[selectedReport.status].label}
                </Badge>
              </div>
            </div>

            {selectedReport.reportedUser && (
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-purple-50 border border-purple-100 text-xs">
                <span className="text-purple-900">
                  Reported account:{' '}
                  <strong>{getUserDisplay(selectedReport.reportedUser).name}</strong>
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigateUsers(getUserDisplay(selectedReport.reportedUser).email)}
                  rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                >
                  Manage Account
                </Button>
              </div>
            )}

            <div className="text-xs">
              <span className="block font-semibold uppercase tracking-wider text-stone-500 mb-1">
                Reporter Details
              </span>
              <p className="p-3 rounded-xl bg-white border border-stone-200 text-stone-700 leading-relaxed">
                {selectedReport.details || 'No additional details provided by the reporter.'}
              </p>
            </div>

            {isSelectedTerminal ? (
              <div className="space-y-2 text-xs">
                <span className="block font-semibold uppercase tracking-wider text-stone-500">
                  Final Resolution Notes
                </span>
                <p className="p-3 rounded-xl bg-purple-50 border border-purple-200 text-purple-950">
                  {selectedReport.resolutionNotes || 'No resolution notes recorded.'}
                </p>
                {selectedReport.reviewedBy && (
                  <p className="text-[11px] text-stone-500">
                    Reviewed by {getUserDisplay(selectedReport.reviewedBy).name}
                    {selectedReport.resolvedAt
                      ? ` on ${new Date(selectedReport.resolvedAt).toLocaleString()}`
                      : ''}
                  </p>
                )}
              </div>
            ) : (
              <>
                <Select
                  label="Update Status"
                  value={nextStatus}
                  onChange={(e) => onNextStatusChange(e.target.value as ReportStatus)}
                  options={NEXT_STATUS_OPTIONS[selectedReport.status]}
                />

                <Textarea
                  label={
                    nextStatus === 'resolved' || nextStatus === 'dismissed'
                      ? 'Resolution Notes (Required)'
                      : 'Moderator Notes'
                  }
                  placeholder="Document findings, action taken, or justification..."
                  value={resolutionNotes}
                  onChange={(e) => onResolutionNotesChange(e.target.value)}
                  maxLength={1000}
                  showCount
                  rows={3}
                  required={nextStatus === 'resolved' || nextStatus === 'dismissed'}
                  error={formError || undefined}
                />
              </>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button type="button" variant="ghost" size="sm" onClick={onCloseReview}>
                Close
              </Button>
              {!isSelectedTerminal && (
                <Button type="submit" variant="forest" size="sm" isLoading={saving}>
                  Save Decision
                </Button>
              )}
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export const AdminModerationPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();

  const [reports, setReports] = useState<IReport[]>([]);
  const [counts, setCounts] = useState<IReportCounts>({ ...EMPTY_REPORT_COUNTS });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [targetTypeFilter, setTargetTypeFilter] = useState('all');
  const [reasonFilter, setReasonFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedReport, setSelectedReport] = useState<IReport | null>(null);
  const [nextStatus, setNextStatus] = useState<ReportStatus>('under_review');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
      const result = await fetchAdminReports({
        searchTerm,
        statusFilter,
        targetTypeFilter,
        reasonFilter,
        page,
      });
      setReports(result.reports);
      setCounts(result.countsByStatus);
      setTotalPages(result.totalPages);
    } catch (err: any) {
      const message = err.message || 'Failed to load moderation reports.';
      setError(message);
      toastError(message);
    } finally {
      setLoading(false);
    }
  }, [authLoading, user, searchTerm, statusFilter, targetTypeFilter, reasonFilter, page, toastError]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleSearchChange = (value: string) => {
    setPage(1);
    setSearchTerm(value);
  };

  const handleStatusFilterChange = (value: string) => {
    setPage(1);
    setStatusFilter(value);
  };

  const handleTargetTypeFilterChange = (value: string) => {
    setPage(1);
    setTargetTypeFilter(value);
  };

  const handleReasonFilterChange = (value: string) => {
    setPage(1);
    setReasonFilter(value);
  };

  const handleResetFilters = () => {
    setPage(1);
    setSearchTerm('');
    setStatusFilter('all');
    setTargetTypeFilter('all');
    setReasonFilter('all');
  };

  const handleOpenReview = (report: IReport) => {
    setSelectedReport(report);
    setNextStatus(getDefaultNextReportStatus(report.status));
    setResolutionNotes(report.resolutionNotes || '');
    setFormError(null);
  };

  const handleSubmitUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport) return;

    const validation = validateAdminReportUpdate(
      selectedReport.status,
      nextStatus,
      resolutionNotes
    );
    if (!validation.ok) {
      setFormError(validation.message);
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      const { message } = await updateAdminReport(
        selectedReport._id,
        selectedReport.status,
        nextStatus,
        resolutionNotes
      );
      toastSuccess(message);
      setSelectedReport(null);
      await loadReports();
    } catch (err: any) {
      const message = err.message || 'Failed to update report.';
      setFormError(message);
      toastError(message);
    } finally {
      setSaving(false);
    }
  };

  const handleNavigateUsers = (search?: string) => {
    if (search) {
      navigate(`/admin/users?search=${encodeURIComponent(search)}`);
    } else {
      navigate('/admin/users');
    }
  };

  return (
    <AdminModerationView
      reports={reports}
      counts={counts}
      loading={loading}
      error={error}
      searchTerm={searchTerm}
      statusFilter={statusFilter}
      targetTypeFilter={targetTypeFilter}
      reasonFilter={reasonFilter}
      page={page}
      totalPages={totalPages}
      selectedReport={selectedReport}
      nextStatus={nextStatus}
      resolutionNotes={resolutionNotes}
      formError={formError}
      saving={saving}
      onSearchChange={handleSearchChange}
      onStatusFilterChange={handleStatusFilterChange}
      onTargetTypeFilterChange={handleTargetTypeFilterChange}
      onReasonFilterChange={handleReasonFilterChange}
      onResetFilters={handleResetFilters}
      onPageChange={setPage}
      onRetry={loadReports}
      onOpenReview={handleOpenReview}
      onCloseReview={() => setSelectedReport(null)}
      onNextStatusChange={(status) => {
        setNextStatus(status);
        setFormError(null);
      }}
      onResolutionNotesChange={(notes) => {
        setResolutionNotes(notes);
        if (formError) setFormError(null);
      }}
      onSubmitUpdate={handleSubmitUpdate}
      onNavigateUsers={handleNavigateUsers}
    />
  );
};

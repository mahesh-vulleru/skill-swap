import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Flag,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  ArrowRight,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { Header } from '../../components/layout/Header';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { Textarea } from '../../components/common/Textarea';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { SkeletonRow } from '../../components/common/Skeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';

type ModerationStatus = 'pending' | 'resolved' | 'dismissed';

interface ModerationUserRef {
  _id: string;
  name?: string;
  email?: string;
  status?: string;
}

interface ModerationReportItem {
  _id: string;
  reporter: ModerationUserRef | string;
  reportedUser: ModerationUserRef | string;
  reason: string;
  status: ModerationStatus;
  resolutionNotes?: string;
  reviewedBy?: ModerationUserRef | string;
  resolvedAt?: string;
  createdAt: string;
}

export const AdminModerationPage: React.FC = () => {
  const navigate = useNavigate();
  const { success, error: toastError } = useToast();

  const [reports, setReports] = useState<ModerationReportItem[]>([]);
  const [counts, setCounts] = useState({ pending: 0, resolved: 0, dismissed: 0, total: 0 });
  const [statusFilter, setStatusFilter] = useState<'all' | ModerationStatus>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeReport, setActiveReport] = useState<ModerationReportItem | null>(null);
  const [targetAction, setTargetAction] = useState<'resolved' | 'dismissed'>('resolved');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchModerationQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = statusFilter === 'all' ? '' : `?status=${statusFilter}`;
      const res = await api.get(`/admin/moderation${query}`);
      if (res.data?.success) {
        setReports(res.data.reports || []);
        if (res.data.countsByStatus) {
          setCounts(res.data.countsByStatus);
        }
      } else {
        setError(res.data?.message || 'Failed to load moderation queue.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load moderation queue.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchModerationQueue();
  }, [fetchModerationQueue]);

  const openActionModal = (
    report: ModerationReportItem,
    action: 'resolved' | 'dismissed'
  ) => {
    setActiveReport(report);
    setTargetAction(action);
    setResolutionNotes('');
  };

  const handleSubmitResolution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReport) return;

    const cleanNotes = resolutionNotes.trim();
    if (!cleanNotes) {
      toastError('Please enter resolution notes before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.put(`/admin/moderation/${activeReport._id}`, {
        status: targetAction,
        resolutionNotes: cleanNotes,
      });

      if (res.data?.success) {
        success(`Moderation report marked as ${targetAction}.`);
        setActiveReport(null);
        setResolutionNotes('');
        await fetchModerationQueue();
      } else {
        toastError(res.data?.message || 'Unable to update moderation report.');
      }
    } catch (err: any) {
      toastError(err?.message || 'Failed to update moderation report.');
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadgeVariant = (status: ModerationStatus) => {
    if (status === 'resolved') return 'emerald';
    if (status === 'dismissed') return 'stone';
    return 'amber';
  };

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col font-sans">
      <Header
        title="Community Reports & Moderation"
        subtitle="Review community abuse flags, reported users, and dispute resolutions"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        <Breadcrumbs
          items={[
            { label: 'Administration', href: '/admin' },
            { label: 'Reports & Moderation' },
          ]}
        />

        {/* Summary KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Card className="p-5 space-y-2 bg-white">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <Flag className="w-5 h-5" />
              </div>
              <Badge variant="amber" size="sm">Needs Review</Badge>
            </div>
            <h4 className="text-xl font-extrabold text-stone-900">{counts.pending} Pending</h4>
            <p className="text-xs text-stone-500">Reports awaiting moderator action</p>
          </Card>

          <Card className="p-5 space-y-2 bg-white">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <Badge variant="emerald" size="sm">Closed</Badge>
            </div>
            <h4 className="text-xl font-extrabold text-stone-900">{counts.resolved} Resolved</h4>
            <p className="text-xs text-stone-500">Confirmed policy actions recorded</p>
          </Card>

          <Card className="p-5 space-y-2 bg-white flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <Badge variant="stone" size="sm">{counts.dismissed} Dismissed</Badge>
            </div>
            <div className="pt-2">
              <Button
                variant="forest"
                size="sm"
                onClick={() => navigate('/admin/users')}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                className="w-full"
              >
                Manage User Accounts
              </Button>
            </div>
          </Card>
        </div>

        {/* Moderation Queue */}
        <Card className="p-6 bg-white space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'pending', 'resolved', 'dismissed'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize transition-all ${
                    statusFilter === tab
                      ? 'bg-purple-700 text-white shadow-sm'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={fetchModerationQueue}
              isLoading={loading}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              className="self-end sm:self-auto"
            >
              Refresh
            </Button>
          </div>

          {loading ? (
            <div className="space-y-3">
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
            </div>
          ) : error ? (
            <div className="p-5 rounded-xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-rose-800">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-bold">Could not load moderation queue</p>
                  <p className="text-[11px] text-rose-700 mt-0.5">{error}</p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchModerationQueue}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Retry
              </Button>
            </div>
          ) : reports.length === 0 ? (
            <EmptyState
              title="No Moderation Reports"
              description={
                statusFilter === 'all'
                  ? 'No moderation reports have been submitted yet.'
                  : `There are currently no ${statusFilter} moderation reports.`
              }
            />
          ) : (
            <div className="space-y-3">
              {reports.map((report) => {
                const reporterObj =
                  report.reporter && typeof report.reporter === 'object' ? report.reporter : null;
                const reportedObj =
                  report.reportedUser && typeof report.reportedUser === 'object'
                    ? report.reportedUser
                    : null;
                const reviewerObj =
                  report.reviewedBy && typeof report.reviewedBy === 'object'
                    ? report.reviewedBy
                    : null;

                return (
                  <div
                    key={report._id}
                    className="p-4 rounded-xl bg-stone-50 border border-stone-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={getStatusBadgeVariant(report.status)} size="sm">
                          {report.status.toUpperCase()}
                        </Badge>
                        <span className="text-xs font-bold text-stone-900">
                          Reported: {reportedObj?.name || String(report.reportedUser)}
                        </span>
                        <span className="text-[11px] text-stone-400">
                          by {reporterObj?.name || String(report.reporter)}
                        </span>
                      </div>

                      <p className="text-xs text-stone-700">
                        <strong className="text-stone-900">Reason:</strong> {report.reason}
                      </p>

                      {report.resolutionNotes && (
                        <p className="text-[11px] text-forest-800 bg-forest-50 border border-forest-100 rounded-lg px-2.5 py-1.5">
                          <strong>Resolution Notes:</strong> {report.resolutionNotes}
                          {reviewerObj?.name ? ` — ${reviewerObj.name}` : ''}
                        </p>
                      )}

                      <p className="text-[10px] text-stone-400 font-mono">
                        Submitted: {new Date(report.createdAt).toLocaleString()}
                      </p>
                    </div>

                    {report.status === 'pending' && (
                      <div className="flex items-center gap-2 self-end sm:self-center flex-shrink-0">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openActionModal(report, 'dismissed')}
                          leftIcon={<XCircle className="w-3.5 h-3.5 text-stone-500" />}
                        >
                          Dismiss
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => openActionModal(report, 'resolved')}
                          leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                        >
                          Resolve
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <Modal
        isOpen={Boolean(activeReport)}
        onClose={() => !submitting && setActiveReport(null)}
        title={targetAction === 'resolved' ? 'Resolve Moderation Report' : 'Dismiss Moderation Report'}
      >
        <form onSubmit={handleSubmitResolution} className="space-y-4">
          <p className="text-xs text-stone-600">
            Provide clear audit notes explaining why this report is being{' '}
            <strong>{targetAction}</strong>. This action will be permanently recorded in the audit log.
          </p>
          <Textarea
            label="Resolution Notes"
            rows={4}
            required
            placeholder="Describe the investigation outcome or action taken..."
            value={resolutionNotes}
            onChange={(e) => setResolutionNotes(e.target.value)}
            maxLength={1000}
            showCount
          />
          <div className="pt-2 flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={submitting}
              onClick={() => setActiveReport(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={submitting}>
              Confirm {targetAction === 'resolved' ? 'Resolution' : 'Dismissal'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

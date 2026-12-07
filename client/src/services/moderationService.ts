import { api } from './api';
import { IReport, IReportCounts, ReportStatus } from '../types';

export interface ReportFilterParams {
  searchTerm?: string;
  statusFilter?: string;
  targetTypeFilter?: string;
  reasonFilter?: string;
  page?: number;
  limit?: number;
}

export interface AdminReportsResult {
  reports: IReport[];
  countsByStatus: IReportCounts;
  total: number;
  page: number;
  totalPages: number;
}

export const EMPTY_REPORT_COUNTS: IReportCounts = {
  pending: 0,
  under_review: 0,
  resolved: 0,
  dismissed: 0,
  total: 0,
};

export const NEXT_STATUS_OPTIONS: Record<
  ReportStatus,
  Array<{ value: ReportStatus; label: string }>
> = {
  pending: [
    { value: 'under_review', label: 'Under Review' },
    { value: 'resolved', label: 'Resolved' },
    { value: 'dismissed', label: 'Dismissed' },
  ],
  under_review: [
    { value: 'under_review', label: 'Keep Under Review' },
    { value: 'resolved', label: 'Resolved' },
    { value: 'dismissed', label: 'Dismissed' },
  ],
  resolved: [],
  dismissed: [],
};

export const isTerminalReportStatus = (status: ReportStatus): boolean =>
  status === 'resolved' || status === 'dismissed';

export const getDefaultNextReportStatus = (status: ReportStatus): ReportStatus => {
  if (status === 'pending') return 'under_review';
  if (status === 'under_review') return 'resolved';
  return status;
};

export const buildReportsQuery = (filters: ReportFilterParams = {}): string => {
  const query = new URLSearchParams();
  const trimmedSearch = filters.searchTerm?.trim();
  if (trimmedSearch) query.append('search', trimmedSearch);
  if (filters.statusFilter && filters.statusFilter !== 'all') {
    query.append('status', filters.statusFilter);
  }
  if (filters.targetTypeFilter && filters.targetTypeFilter !== 'all') {
    query.append('targetType', filters.targetTypeFilter);
  }
  if (filters.reasonFilter && filters.reasonFilter !== 'all') {
    query.append('reason', filters.reasonFilter);
  }
  if (filters.page && filters.page > 1) {
    query.append('page', String(filters.page));
  }
  if (filters.limit) {
    query.append('limit', String(filters.limit));
  }
  return query.toString();
};

export const validateAdminReportUpdate = (
  currentStatus: ReportStatus,
  nextStatus: ReportStatus,
  resolutionNotes: string
): { ok: true; trimmedNotes: string } | { ok: false; message: string } => {
  if (isTerminalReportStatus(currentStatus)) {
    return {
      ok: false,
      message: `Report is already ${currentStatus} and cannot be modified.`,
    };
  }

  const allowedNext = NEXT_STATUS_OPTIONS[currentStatus].map((opt) => opt.value);
  if (!allowedNext.includes(nextStatus)) {
    return {
      ok: false,
      message: `Invalid status transition from '${currentStatus}' to '${nextStatus}'.`,
    };
  }

  const trimmedNotes = resolutionNotes.trim();
  if (trimmedNotes.length > 1000) {
    return {
      ok: false,
      message: 'Resolution notes cannot exceed 1000 characters.',
    };
  }

  if ((nextStatus === 'resolved' || nextStatus === 'dismissed') && trimmedNotes.length === 0) {
    return {
      ok: false,
      message: 'Resolution notes are required when resolving or dismissing a report.',
    };
  }

  return { ok: true, trimmedNotes };
};

export const fetchAdminReports = async (
  filters: ReportFilterParams = {}
): Promise<AdminReportsResult> => {
  const queryString = buildReportsQuery(filters);
  const url = queryString ? `/admin/reports?${queryString}` : '/admin/reports';
  const res = await api.get(url);

  if (!res.data?.success) {
    throw new Error(res.data?.message || 'Failed to load moderation reports.');
  }

  return {
    reports: res.data.reports || [],
    countsByStatus: res.data.countsByStatus || { ...EMPTY_REPORT_COUNTS },
    total: res.data.total ?? (res.data.reports?.length || 0),
    page: res.data.page ?? 1,
    totalPages: res.data.totalPages ?? 1,
  };
};

export const updateAdminReport = async (
  reportId: string,
  currentStatus: ReportStatus,
  nextStatus: ReportStatus,
  resolutionNotes: string
): Promise<{ report: IReport; message: string }> => {
  const validation = validateAdminReportUpdate(currentStatus, nextStatus, resolutionNotes);
  if (!validation.ok) {
    throw new Error(validation.message);
  }

  const res = await api.put(`/admin/reports/${reportId}`, {
    status: nextStatus,
    resolutionNotes: validation.trimmedNotes,
  });

  if (!res.data?.success) {
    throw new Error(res.data?.message || 'Failed to update report.');
  }

  return {
    report: res.data.report,
    message: res.data.message || `Report marked as ${nextStatus.replace('_', ' ')}.`,
  };
};

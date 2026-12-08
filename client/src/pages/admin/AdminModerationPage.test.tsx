import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { AxiosHeaders, InternalAxiosRequestConfig } from 'axios';

// Minimal localStorage shim for AuthProvider in Node test environment
const memoryStorage = new Map<string, string>();
if (typeof (globalThis as any).localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (key: string) => memoryStorage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memoryStorage.set(key, String(value));
    },
    removeItem: (key: string) => {
      memoryStorage.delete(key);
    },
    clear: () => {
      memoryStorage.clear();
    },
  };
}

import { api } from '../../services/api';
import { AuthProvider } from '../../context/AuthContext';
import { ToastProvider } from '../../context/ToastContext';
import { SidebarProvider } from '../../context/SidebarContext';
import { AppRoutes, getRoleDashboard } from '../../routes/AppRoutes';
import {
  AdminModerationPage,
  AdminModerationView,
  AdminModerationViewProps,
} from './AdminModerationPage';
import {
  EMPTY_REPORT_COUNTS,
  buildReportsQuery,
  fetchAdminReports,
  updateAdminReport,
  validateAdminReportUpdate,
} from '../../services/moderationService';
import { IReport, IReportCounts } from '../../types';

const sampleReports: IReport[] = [
  {
    _id: 'rep-1',
    reporter: {
      _id: 'u-learner',
      name: 'Marcus Learner',
      email: 'marcus@skillswap.com',
      avatar: '',
      role: 'learner',
    },
    targetType: 'message',
    targetId: 'msg-999123',
    reportedUser: {
      _id: 'u-mentor',
      name: 'Elena Mentor',
      email: 'elena@skillswap.com',
      avatar: '',
      role: 'mentor',
      status: 'active',
    },
    reason: 'harassment',
    details: 'Hostile language during scheduling chat.',
    status: 'pending',
    resolutionNotes: '',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    _id: 'rep-2',
    reporter: {
      _id: 'u-mentor',
      name: 'Elena Mentor',
      email: 'elena@skillswap.com',
      avatar: '',
      role: 'mentor',
    },
    targetType: 'session',
    targetId: 'sess-888456',
    reportedUser: {
      _id: 'u-learner',
      name: 'Marcus Learner',
      email: 'marcus@skillswap.com',
      avatar: '',
      role: 'learner',
      status: 'active',
    },
    reason: 'no_show',
    details: 'Partner did not join the Google Meet call.',
    status: 'resolved',
    resolutionNotes: 'Issued attendance warning to learner.',
    reviewedBy: {
      _id: 'u-admin',
      name: 'SkillSwap Admin',
      email: 'admin@skillswap.com',
      role: 'admin',
    },
    resolvedAt: '2026-12-02T15:30:00.000Z',
    createdAt: '2026-12-01T12:00:00.000Z',
    updatedAt: '2026-12-02T15:30:00.000Z',
  },
];

const sampleCounts: IReportCounts = {
  pending: 1,
  under_review: 0,
  resolved: 1,
  dismissed: 0,
  total: 2,
};

const noop = () => {};

const makeViewProps = (
  overrides: Partial<AdminModerationViewProps> = {}
): AdminModerationViewProps => ({
  reports: sampleReports,
  counts: sampleCounts,
  loading: false,
  error: null,
  searchTerm: '',
  statusFilter: 'all',
  targetTypeFilter: 'all',
  reasonFilter: 'all',
  page: 1,
  totalPages: 1,
  selectedReport: null,
  nextStatus: 'under_review',
  resolutionNotes: '',
  formError: null,
  saving: false,
  onSearchChange: noop,
  onStatusFilterChange: noop,
  onTargetTypeFilterChange: noop,
  onReasonFilterChange: noop,
  onResetFilters: noop,
  onPageChange: noop,
  onRetry: noop,
  onOpenReview: noop,
  onCloseReview: noop,
  onNextStatusChange: noop,
  onResolutionNotesChange: noop,
  onSubmitUpdate: noop,
  onNavigateUsers: noop,
  ...overrides,
});

const renderWithProviders = (node: React.ReactElement, initialPath = '/admin/moderation') =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <ToastProvider>
          <SidebarProvider>{node}</SidebarProvider>
        </ToastProvider>
      </AuthProvider>
    </MemoryRouter>
  );

test('AdminModerationView renders report data, counts, loading, empty, and error states', () => {
  // 1. Populated data state + pagination
  const populatedHtml = renderWithProviders(
    <AdminModerationView {...makeViewProps({ totalPages: 3, page: 2 })} />
  );
  assert.ok(populatedHtml.includes('Marcus Learner'));
  assert.ok(populatedHtml.includes('Elena Mentor'));
  assert.ok(populatedHtml.includes('Hostile language during scheduling chat.'));
  assert.ok(populatedHtml.includes('Issued attendance warning to learner.'));
  assert.ok(populatedHtml.includes('Session No-Show'));
  assert.ok(populatedHtml.includes('Pending'));
  assert.ok(populatedHtml.includes('Resolved'));
  assert.ok(populatedHtml.includes('aria-label="Pagination Navigation"'));

  // 2. Loading state
  const loadingHtml = renderWithProviders(
    <AdminModerationView {...makeViewProps({ loading: true, reports: [] })} />
  );
  assert.ok(loadingHtml.includes('aria-label="Loading moderation reports"'));
  assert.equal(loadingHtml.includes('Hostile language during scheduling chat.'), false);

  // 3. Empty state (with and without active filters)
  const emptyFilteredHtml = renderWithProviders(
    <AdminModerationView
      {...makeViewProps({ reports: [], statusFilter: 'under_review' })}
    />
  );
  assert.ok(emptyFilteredHtml.includes('No matching reports'));
  assert.ok(emptyFilteredHtml.includes('Reset Filters'));

  // 4. Error state with retry
  const errorHtml = renderWithProviders(
    <AdminModerationView
      {...makeViewProps({
        reports: [],
        error: 'Access denied. This action requires admin role.',
      })}
    />
  );
  assert.ok(errorHtml.includes('Unable to load moderation queue'));
  assert.ok(errorHtml.includes('Access denied. This action requires admin role.'));
  assert.ok(errorHtml.includes('Retry'));
});

test('AdminModerationView renders report details modal for active and terminal reports', () => {
  // Active pending report modal
  const activeModalHtml = renderWithProviders(
    <AdminModerationView
      {...makeViewProps({
        selectedReport: sampleReports[0],
        nextStatus: 'resolved',
        resolutionNotes: '',
        formError: 'Resolution notes are required when resolving or dismissing a report.',
      })}
    />
  );
  assert.ok(activeModalHtml.includes('Moderation Report Review'));
  assert.ok(activeModalHtml.includes('ID: msg-999123'));
  assert.ok(activeModalHtml.includes('Resolution Notes (Required)'));
  assert.ok(activeModalHtml.includes('Save Decision'));
  assert.ok(
    activeModalHtml.includes('Resolution notes are required when resolving or dismissing a report.')
  );

  // Terminal resolved report modal (read-only)
  const terminalModalHtml = renderWithProviders(
    <AdminModerationView
      {...makeViewProps({
        selectedReport: sampleReports[1],
      })}
    />
  );
  assert.ok(terminalModalHtml.includes('Final Resolution Notes'));
  assert.ok(terminalModalHtml.includes('Issued attendance warning to learner.'));
  assert.ok(terminalModalHtml.includes('Reviewed by SkillSwap Admin'));
  assert.equal(terminalModalHtml.includes('Save Decision'), false);
});

test('moderationService builds filter queries, fetches filtered reports, and propagates API errors', async () => {
  assert.equal(
    buildReportsQuery({
      searchTerm: '  spam  ',
      statusFilter: 'pending',
      targetTypeFilter: 'message',
      reasonFilter: 'harassment',
      page: 2,
      limit: 20,
    }),
    'search=spam&status=pending&targetType=message&reason=harassment&page=2&limit=20'
  );

  assert.equal(
    buildReportsQuery({
      searchTerm: '',
      statusFilter: 'all',
      targetTypeFilter: 'all',
      reasonFilter: 'all',
      page: 1,
    }),
    ''
  );

  const originalAdapter = api.defaults.adapter;
  const capturedRequests: Array<{ method?: string; url?: string }> = [];

  try {
    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      capturedRequests.push({ method: config.method, url: config.url });
      return {
        data: {
          success: true,
          count: 1,
          total: 1,
          page: 1,
          totalPages: 1,
          countsByStatus: { ...EMPTY_REPORT_COUNTS, pending: 1, total: 1 },
          reports: [sampleReports[0]],
        },
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
      };
    };

    const result = await fetchAdminReports({
      searchTerm: 'hostile',
      statusFilter: 'pending',
      targetTypeFilter: 'message',
      reasonFilter: 'harassment',
    });

    assert.equal(capturedRequests.length, 1);
    assert.equal(capturedRequests[0].method, 'get');
    assert.equal(
      capturedRequests[0].url,
      '/admin/reports?search=hostile&status=pending&targetType=message&reason=harassment'
    );
    assert.equal(result.reports.length, 1);
    assert.equal(result.countsByStatus.pending, 1);

    // Server 403 error propagation through interceptor
    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const err: any = new Error('Request failed with status code 403');
      err.response = {
        status: 403,
        data: { success: false, message: 'Access denied. Admin role required.' },
      };
      err.config = config;
      throw err;
    };

    await assert.rejects(
      () => fetchAdminReports({ statusFilter: 'pending' }),
      /Access denied\. Admin role required\./
    );
  } finally {
    api.defaults.adapter = originalAdapter;
  }
});

test('moderationService validates status transitions and updates reports via PUT /admin/reports/:id', async () => {
  // Client-side validation mirrors backend contract
  const missingNotes = validateAdminReportUpdate('pending', 'resolved', '   ');
  assert.equal(missingNotes.ok, false);

  const invalidBackward = validateAdminReportUpdate('under_review', 'pending', 'notes');
  assert.equal(invalidBackward.ok, false);

  const terminalUpdate = validateAdminReportUpdate('resolved', 'dismissed', 'reopening');
  assert.equal(terminalUpdate.ok, false);

  const tooLong = validateAdminReportUpdate('pending', 'under_review', 'x'.repeat(1001));
  assert.equal(tooLong.ok, false);

  const originalAdapter = api.defaults.adapter;
  const capturedUpdates: Array<{ method?: string; url?: string; body?: any }> = [];

  try {
    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const parsedBody = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
      capturedUpdates.push({ method: config.method, url: config.url, body: parsedBody });
      return {
        data: {
          success: true,
          message: "Report updated to 'resolved'.",
          report: {
            ...sampleReports[0],
            status: parsedBody.status,
            resolutionNotes: parsedBody.resolutionNotes,
          },
        },
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
      };
    };

    const updated = await updateAdminReport(
      'rep-1',
      'pending',
      'resolved',
      '  Warned user and archived incident.  '
    );

    assert.equal(capturedUpdates.length, 1);
    assert.equal(capturedUpdates[0].method, 'put');
    assert.equal(capturedUpdates[0].url, '/admin/reports/rep-1');
    assert.deepEqual(capturedUpdates[0].body, {
      status: 'resolved',
      resolutionNotes: 'Warned user and archived incident.',
    });
    assert.equal(updated.report.status, 'resolved');
    assert.equal(updated.report.resolutionNotes, 'Warned user and archived incident.');
  } finally {
    api.defaults.adapter = originalAdapter;
  }
});

test('Admin-only routing redirects non-admin users and guards AdminModerationPage', () => {
  assert.equal(getRoleDashboard('admin'), '/admin');
  assert.equal(getRoleDashboard('mentor'), '/mentor/dashboard');
  assert.equal(getRoleDashboard('learner'), '/learner/dashboard');
  assert.equal(getRoleDashboard('learner_mentor'), '/learner/dashboard');

  // Unauthenticated visit to /admin/moderation does not render moderation console
  (globalThis as any).localStorage.removeItem('skillswap_token');
  const unauthRouteHtml = renderWithProviders(<AppRoutes />, '/admin/moderation');
  assert.equal(unauthRouteHtml.includes('Moderation Queue Active'), false);

  // Direct mount of AdminModerationPage without admin role renders access check
  const directHtml = renderWithProviders(<AdminModerationPage />, '/admin/moderation');
  assert.equal(directHtml.includes('Hostile language during scheduling chat.'), false);
});

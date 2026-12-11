import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldAlert,
  ArrowRight,
  Download,
  RefreshCw,
  Users,
  Settings,
  FileText,
  Activity,
  ChevronRight,
  Clock,
} from 'lucide-react';
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { AdminKpiCards } from '../../components/admin/AdminKpiCards';
import {
  AnalyticsTimeRange,
  PlatformAnalyticsCard,
} from '../../components/admin/PlatformAnalyticsCard';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { api } from '../../services/api';
import { fetchAuditLogsAdmin, IAuditLogEntry } from '../../services/auditService';
import { IAnalyticsData } from '../../types';
import { useToast } from '../../context/ToastContext';

interface DashboardReportPreview {
  _id: string;
  reason: string;
  targetType: string;
  status: string;
  createdAt: string;
  reporter?: { name?: string };
}

const escapeCsvCell = (value: string | number): string => {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const buildAdminReportCsv = (data: IAnalyticsData | null): string => {
  const totalUsers = data?.stats?.totalUsers ?? 0;
  const totalLearners = data?.stats?.totalLearners ?? 0;
  const totalMentors = data?.stats?.totalMentors ?? 0;
  const totalSkills = data?.stats?.totalSkills ?? 0;
  const totalSessions = data?.stats?.totalSessions ?? 0;
  const avgRating = data?.stats?.avgRating ?? 0;
  const categories = data?.categoryDistribution ?? [];

  const rows: Array<Array<string | number>> = [
    ['SkillSwap Admin Overview Report'],
    ['Generated At', new Date().toISOString()],
    [],
    ['KPI Stats'],
    ['Metric', 'Value', 'Details'],
    ['Total Users', totalUsers, 'Registered platform accounts'],
    ['Total Learners', totalLearners, 'Active & dual-role learners'],
    ['Total Mentors', totalMentors, 'Verified & dual-role mentors'],
    ['Total Skills', totalSkills, 'Cataloged learning skills'],
    ['Total Sessions', totalSessions, 'Scheduled & completed sessions'],
    ['Average Ratings', avgRating, 'Mean verified peer review score'],
    [],
    ['Skill Categories Breakdown'],
    ['Category', 'Skills Count', 'Share (%)'],
    ...categories.map((cat) => [cat.name, cat.skills, cat.share]),
  ];

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
};

export const AdminDashboardPage: React.FC = () => {
  const [data, setData] = useState<IAnalyticsData | null>(null);
  const [range, setRange] = useState<AnalyticsTimeRange>('30D');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recentLogs, setRecentLogs] = useState<IAuditLogEntry[]>([]);
  const [recentReports, setRecentReports] = useState<DashboardReportPreview[]>([]);
  const [reportCounts, setReportCounts] = useState({ pending: 0, underReview: 0, escalated: 0 });
  const toast = useToast();
  const requestSequence = useRef(0);

  const fetchDashboardData = useCallback(async (selectedRange: AnalyticsTimeRange) => {
    const requestId = ++requestSequence.current;
    setLoading(true);
    setError(null);
    try {
      const [analyticsRes, logsRes, reportsRes] = await Promise.all([
        api.get('/analytics/platform', { params: { range: selectedRange.toLowerCase() } }),
        fetchAuditLogsAdmin({ page: 1, limit: 5 }).catch(() => null),
        api.get('/admin/reports', { params: { limit: 20 } }).catch(() => null),
      ]);

      if (requestId !== requestSequence.current) return;

      if (analyticsRes.data?.success) {
        setData(analyticsRes.data);
      } else {
        setError(analyticsRes.data?.message || 'Unable to load platform analytics.');
      }

      if (logsRes?.logs) {
        setRecentLogs(logsRes.logs.slice(0, 5));
      }

      if (reportsRes?.data?.success && Array.isArray(reportsRes.data.reports)) {
        const list = reportsRes.data.reports as DashboardReportPreview[];
        setRecentReports(list.slice(0, 3));
        setReportCounts({
          pending: list.filter((r) => r.status === 'pending').length,
          underReview: list.filter((r) => r.status === 'under_review').length,
          escalated: list.filter((r) => r.status === 'resolved').length,
        });
      }
    } catch (err: any) {
      if (requestId === requestSequence.current) {
        setError(err?.response?.data?.message || err?.message || 'Unable to load platform analytics.');
      }
    } finally {
      if (requestId === requestSequence.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void fetchDashboardData(range);
  }, [fetchDashboardData, range]);

  const handleExportReport = () => {
    const csvContent = buildAdminReportCsv(data);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'skillswap-admin-report.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Admin report downloaded as skillswap-admin-report.csv.', 'Export Complete');
  };

  const quickActions = [
    { label: 'Manage Users', to: '/admin/users', icon: Users },
    { label: 'Review Moderation Queue', to: '/admin/moderation', icon: ShieldAlert },
    { label: 'Platform Settings', to: '/admin/settings', icon: Settings },
    { label: 'View Audit Logs', to: '/admin/audit-logs', icon: FileText },
    { label: 'System Health', to: '/admin/health', icon: Activity },
  ];

  return (
    <div className="min-h-screen bg-[#FAF6EF] flex flex-col">
      <AdminHeader />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6 sm:space-y-8">
        <Breadcrumbs
          items={[
            { label: 'Administration', href: '/admin' },
            { label: 'Overview' },
          ]}
        />

        {/* Admin Quick Banner */}
        <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-purple-950 text-white border border-purple-800 shadow-elevated flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 sm:gap-4">
            <div className="p-3 rounded-2xl bg-purple-900 border border-purple-700 text-purple-300 flex-shrink-0">
              <ShieldAlert className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold font-['Plus_Jakarta_Sans']">System Administration</h2>
                <Badge variant="purple" size="sm">Admin Privilege</Badge>
              </div>
              <p className="text-xs text-purple-200 mt-1 leading-relaxed">
                Oversee 100% of user exchanges, manage access permissions, and monitor real-time platform health.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 self-stretch sm:self-auto justify-end">
            <Link to="/admin/users">
              <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-4 h-4" />}>
                Manage Users
              </Button>
            </Link>
            <Link to="/admin/analytics">
              <Button variant="outline" size="sm" className="bg-purple-900/40 text-purple-200 border-purple-700 hover:bg-purple-900">
                Detailed Metrics
              </Button>
            </Link>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void fetchDashboardData(range)}
              disabled={loading}
              leftIcon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
              className="bg-purple-900/40 text-purple-200 border-purple-700 hover:bg-purple-900 hover:text-white hover:border-purple-500"
            >
              Refresh
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportReport}
              disabled={loading || !data}
              leftIcon={<Download className="w-4 h-4" />}
              className="bg-purple-900/40 text-purple-200 border-purple-700 hover:bg-purple-900 hover:text-white hover:border-purple-500"
            >
              Export Report
            </Button>
          </div>
        </div>

        {/* 6 Live KPI Cards */}
        <AdminKpiCards
          loading={loading}
          error={error}
          onRetry={() => void fetchDashboardData(range)}
          stats={
            data?.stats
              ? {
                  totalUsers: data.stats.totalUsers ?? 0,
                  totalLearners: data.stats.totalLearners ?? 0,
                  totalMentors: data.stats.totalMentors ?? 0,
                  totalSkills: data.stats.totalSkills ?? 0,
                  totalSessions: data.stats.totalSessions ?? 0,
                  avgRating: data.stats.avgRating ?? 0,
                }
              : null
          }
        />

        {/* Growth Chart + Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
          <PlatformAnalyticsCard
            growthSeries={data?.growthSeries}
            range={range}
            onRangeChange={(next) => setRange(next)}
            loading={loading}
            error={error}
            onRetry={() => void fetchDashboardData(range)}
            className="lg:col-span-2"
          />

          <Card className="p-5 sm:p-6 bg-white flex flex-col justify-between">
            <div>
              <h3 className="text-base font-bold text-[#1B3D36] font-['Plus_Jakarta_Sans']">
                Quick Actions
              </h3>
              <p className="text-xs text-stone-500 mt-0.5 mb-4">
                Jump directly to core administrative workflows
              </p>

              <div className="space-y-2.5">
                {quickActions.map((action) => {
                  const Icon = action.icon;
                  return (
                    <Link
                      key={action.to}
                      to={action.to}
                      className="flex items-center justify-between p-3 rounded-xl border border-stone-200/80 bg-[#FAF6EF]/60 hover:bg-[#1B3D36] hover:text-white hover:border-[#1B3D36] text-stone-800 transition-all group"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-semibold">
                        <Icon className="w-4 h-4 text-[#1B3D36] group-hover:text-white" />
                        {action.label}
                      </span>
                      <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-white" />
                    </Link>
                  );
                })}
              </div>
            </div>
          </Card>
        </div>

        {/* Moderation Center + Recent Audit Logs + Skill Categories */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
          {/* Moderation Center Overview */}
          <Card className="p-5 sm:p-6 bg-white">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-stone-900">Moderation Center</h3>
                <p className="text-xs text-stone-500">Live report queue summary</p>
              </div>
              <Link
                to="/admin/moderation"
                className="text-xs font-semibold text-[#1B3D36] hover:underline flex items-center gap-1"
              >
                Queue <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-2.5 mb-4">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/70 text-center">
                <div className="text-lg font-extrabold text-amber-800">{reportCounts.pending}</div>
                <div className="text-[10px] font-semibold text-amber-700">Pending</div>
              </div>
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200/70 text-center">
                <div className="text-lg font-extrabold text-rose-800">{reportCounts.underReview}</div>
                <div className="text-[10px] font-semibold text-rose-700">In Review</div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200/70 text-center">
                <div className="text-lg font-extrabold text-emerald-800">{reportCounts.escalated}</div>
                <div className="text-[10px] font-semibold text-emerald-700">Resolved</div>
              </div>
            </div>

            <div className="space-y-2">
              {recentReports.length === 0 ? (
                <p className="text-xs text-stone-400 py-4 text-center">No recent reports in queue.</p>
              ) : (
                recentReports.map((rep) => (
                  <div
                    key={rep._id}
                    className="p-2.5 rounded-xl border border-stone-100 bg-[#FAF6EF]/60 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-stone-900 truncate">{rep.reason}</p>
                      <p className="text-[10px] text-stone-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {rep.targetType} • {rep.status}
                      </p>
                    </div>
                    <Link
                      to="/admin/moderation"
                      className="px-2.5 py-1 rounded-lg bg-[#1B3D36] text-white text-[11px] font-semibold shrink-0"
                    >
                      Review
                    </Link>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Recent Audit Logs */}
          <Card className="p-5 sm:p-6 bg-white">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-stone-900">Recent Audit Logs</h3>
                <p className="text-xs text-stone-500">Latest persisted admin actions</p>
              </div>
              <Link
                to="/admin/audit-logs"
                className="text-xs font-semibold text-[#1B3D36] hover:underline flex items-center gap-1"
              >
                View All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-2.5">
              {recentLogs.length === 0 ? (
                <p className="text-xs text-stone-400 py-8 text-center">
                  No audit events recorded yet.
                </p>
              ) : (
                recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-xl border border-stone-100 bg-[#FAF6EF]/50 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-mono font-bold text-stone-900 truncate">
                        {log.action}
                      </p>
                      <p className="text-[11px] text-stone-500 truncate">
                        {log.actorName} • {log.targetLabel}
                      </p>
                    </div>
                    <span className="text-[10px] text-stone-400 shrink-0">
                      {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Category Distribution Bar Chart */}
          <Card className="p-4 sm:p-6 bg-white">
            <div className="mb-4">
              <h3 className="text-base font-bold text-stone-900">Skill Categories</h3>
              <p className="text-xs text-stone-500">Registered skills per category</p>
            </div>

            <div className="h-60 w-full min-w-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.categoryDistribution || []} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E5E7EB" />
                  <XAxis type="number" stroke="#9CA3AF" fontSize={11} />
                  <YAxis type="category" dataKey="name" stroke="#9CA3AF" fontSize={11} width={80} />
                  <Tooltip />
                  <Bar dataKey="skills" fill="#1B3D36" radius={[0, 8, 8, 0]} name="Skills Count" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

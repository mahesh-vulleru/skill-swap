import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldAlert,
  ArrowRight,
  Download,
  RefreshCw,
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
import { PlatformAnalyticsCard } from '../../components/admin/PlatformAnalyticsCard';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { api } from '../../services/api';
import { IAnalyticsData } from '../../types';
import { useToast } from '../../context/ToastContext';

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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/analytics/platform');
      if (res.data?.success) {
        setData(res.data);
      } else {
        setError(res.data?.message || 'Unable to load platform analytics.');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Unable to load platform analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAnalytics();
  }, [fetchAnalytics]);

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
              onClick={() => void fetchAnalytics()}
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
          onRetry={() => void fetchAnalytics()}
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

        {/* Analytics & Category Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
          <PlatformAnalyticsCard loading={loading} className="lg:col-span-2" />

          {/* Category Distribution Bar Chart */}
          <Card className="p-4 sm:p-6">
            <div className="mb-6">
              <h3 className="text-base font-bold text-stone-900">Skill Categories</h3>
              <p className="text-xs text-stone-500">Registered skills per category</p>
            </div>

            <div className="h-64 sm:h-72 w-full min-w-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.categoryDistribution || []} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E5E7EB" />
                  <XAxis type="number" stroke="#9CA3AF" fontSize={11} />
                  <YAxis type="category" dataKey="name" stroke="#9CA3AF" fontSize={11} width={80} />
                  <Tooltip />
                  <Bar dataKey="skills" fill="#0F4C3A" radius={[0, 8, 8, 0]} name="Skills Count" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

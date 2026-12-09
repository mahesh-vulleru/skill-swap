import React, { useState } from 'react';
import {
  Users,
  ArrowLeftRight,
  Coins,
  ShieldCheck,
  Download,
  CalendarClock,
  FileSpreadsheet,
  FileJson,
  Mail,
  Plus,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';

type ExportFormat = 'CSV' | 'JSON';
type DatasetType =
  | 'User Growth & Retention'
  | 'Completed Skill Exchanges'
  | 'Credit Circulation & Escrow'
  | 'Moderation & Safety Compliance';

interface ExportTemplate {
  id: string;
  title: string;
  dataset: DatasetType;
  description: string;
  rowEstimate: string;
  icon: React.ReactNode;
}

interface ScheduledReport {
  id: string;
  name: string;
  cadence: string;
  recipients: string;
  format: ExportFormat;
  enabled: boolean;
}

interface ExportHistoryRecord {
  id: string;
  reportName: string;
  datasetType: DatasetType;
  dateRange: string;
  format: ExportFormat;
  generatedBy: string;
  fileSize: string;
  status: 'Ready';
}

const EXPORT_TEMPLATES: ExportTemplate[] = [
  {
    id: 'tpl-users',
    title: 'User Growth & Retention Report',
    dataset: 'User Growth & Retention',
    description:
      'Cohort signups, active learners vs. mentors, and 30-day retention metrics.',
    rowEstimate: '~4,892 rows',
    icon: <Users className="w-5 h-5" />,
  },
  {
    id: 'tpl-exchanges',
    title: 'Completed Skill Exchanges Summary',
    dataset: 'Completed Skill Exchanges',
    description:
      'Completed peer swaps, session durations, category breakdown, and ratings.',
    rowEstimate: '~7,421 rows',
    icon: <ArrowLeftRight className="w-5 h-5" />,
  },
  {
    id: 'tpl-credits',
    title: 'Credit Circulation & Escrow Statement',
    dataset: 'Credit Circulation & Escrow',
    description:
      'Total credits in circulation, active escrow locks, rewards, and adjustments.',
    rowEstimate: '~12,640 rows',
    icon: <Coins className="w-5 h-5" />,
  },
  {
    id: 'tpl-moderation',
    title: 'Moderation & Safety Compliance Log',
    dataset: 'Moderation & Safety Compliance',
    description:
      'Flagged reports, resolution timelines, warnings issued, and suspension audit.',
    rowEstimate: '~318 rows',
    icon: <ShieldCheck className="w-5 h-5" />,
  },
];

const INITIAL_SCHEDULES: ScheduledReport[] = [
  {
    id: 'sched-1',
    name: 'Weekly Executive Summary',
    cadence: 'Every Monday • 9:00 AM UTC',
    recipients: 'exec-ops@skillswap.com, admin@skillswap.com',
    format: 'CSV',
    enabled: true,
  },
  {
    id: 'sched-2',
    name: 'Monthly Credit Audit',
    cadence: '1st of every month • 6:00 AM UTC',
    recipients: 'finance-audit@skillswap.com, admin@skillswap.com',
    format: 'JSON',
    enabled: true,
  },
  {
    id: 'sched-3',
    name: 'Bi-Weekly Safety & Compliance Digest',
    cadence: 'Every other Friday • 5:00 PM UTC',
    recipients: 'trust-safety@skillswap.com',
    format: 'CSV',
    enabled: false,
  },
];

const INITIAL_HISTORY: ExportHistoryRecord[] = [
  {
    id: 'exp-501',
    reportName: 'Q4 User Retention & Cohort Snapshot',
    datasetType: 'User Growth & Retention',
    dateRange: 'Nov 09 – Dec 09, 2026',
    format: 'CSV',
    generatedBy: 'admin@skillswap.com',
    fileSize: '412 KB',
    status: 'Ready',
  },
  {
    id: 'exp-502',
    reportName: 'December Credit Circulation & Escrow Ledger',
    datasetType: 'Credit Circulation & Escrow',
    dateRange: 'Dec 01 – Dec 09, 2026',
    format: 'JSON',
    generatedBy: 'admin@skillswap.com',
    fileSize: '1.18 MB',
    status: 'Ready',
  },
  {
    id: 'exp-503',
    reportName: 'Completed Skill Exchanges (30D)',
    datasetType: 'Completed Skill Exchanges',
    dateRange: 'Nov 09 – Dec 09, 2026',
    format: 'CSV',
    generatedBy: 'admin@skillswap.com',
    fileSize: '684 KB',
    status: 'Ready',
  },
  {
    id: 'exp-504',
    reportName: 'Moderation & Trust Compliance Snapshot',
    datasetType: 'Moderation & Safety Compliance',
    dateRange: 'Nov 01 – Nov 30, 2026',
    format: 'JSON',
    generatedBy: 'admin@skillswap.com',
    fileSize: '156 KB',
    status: 'Ready',
  },
];

const DATASET_SAMPLE_ROWS: Record<
  DatasetType,
  Array<Record<string, string | number>>
> = {
  'User Growth & Retention': [
    { cohort: '2026-11-W1', newUsers: 312, activeLearners: 198, activeMentors: 114, retentionPct: 84.2 },
    { cohort: '2026-11-W2', newUsers: 348, activeLearners: 221, activeMentors: 127, retentionPct: 85.9 },
    { cohort: '2026-11-W3', newUsers: 389, activeLearners: 245, activeMentors: 144, retentionPct: 87.1 },
    { cohort: '2026-12-W1', newUsers: 416, activeLearners: 263, activeMentors: 153, retentionPct: 88.4 },
  ],
  'Completed Skill Exchanges': [
    { exchangeId: 'EXCH-3194', category: 'Technology', skill: 'React & TypeScript', mentor: 'Marcus Vance', durationMin: 60, rating: 4.9 },
    { exchangeId: 'EXCH-3162', category: 'Design', skill: 'Figma UI/UX & Design Systems', mentor: 'Elena Rostova', durationMin: 60, rating: 5.0 },
    { exchangeId: 'EXCH-3140', category: 'Business', skill: 'Product Management & GTM', mentor: 'Admin Master', durationMin: 45, rating: 4.8 },
    { exchangeId: 'EXCH-3118', category: 'Language', skill: 'Conversational Spanish', mentor: 'Elena Rostova', durationMin: 60, rating: 4.9 },
  ],
  'Credit Circulation & Escrow': [
    { txId: 'TX-90481', type: 'Session Reward', user: 'elena@skillswap.com', amount: 10, balanceAfter: 255, reference: 'SESS-4821' },
    { txId: 'TX-90479', type: 'Escrow Lock', user: 'marcus@skillswap.com', amount: -20, balanceAfter: 60, reference: 'EXCH-3194' },
    { txId: 'TX-90472', type: 'Escrow Release', user: 'sarah@skillswap.com', amount: 20, balanceAfter: 185, reference: 'EXCH-3162' },
    { txId: 'TX-90451', type: 'Admin Adjustment', user: 'priya.nair@example.com', amount: 50, balanceAfter: 180, reference: 'ADM-2041' },
  ],
  'Moderation & Safety Compliance': [
    { reportId: 'rep-101', targetType: 'Message', severity: 'High', reportedUser: 'user_4287', status: 'Pending', resolutionTimeMin: 0 },
    { reportId: 'rep-102', targetType: 'Profile', severity: 'Medium', reportedUser: 'user_3921', status: 'Pending', resolutionTimeMin: 0 },
    { reportId: 'rep-107', targetType: 'Message', severity: 'Medium', reportedUser: 'user_2410', status: 'Action Taken', resolutionTimeMin: 18 },
    { reportId: 'rep-108', targetType: 'Skill Listing', severity: 'Low', reportedUser: 'user_3190', status: 'Approved / Dismissed', resolutionTimeMin: 9 },
  ],
};

const serializeCsv = (rows: Array<Record<string, string | number>>): string => {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [
    headers.join(','),
    ...rows.map((row) => headers.map((h) => escape(row[h])).join(',')),
  ].join('\r\n');
};

const triggerFileDownload = (
  reportName: string,
  datasetType: DatasetType,
  dateRange: string,
  format: ExportFormat
): string => {
  const rows = DATASET_SAMPLE_ROWS[datasetType] || [];
  const slug = reportName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const ext = format.toLowerCase();
  const filename = `${slug || 'skillswap-report'}.${ext}`;

  const content =
    format === 'CSV'
      ? serializeCsv(rows)
      : JSON.stringify(
          {
            reportName,
            datasetType,
            dateRange,
            generatedAt: new Date().toISOString(),
            recordCount: rows.length,
            records: rows,
          },
          null,
          2
        );

  const mimeType =
    format === 'CSV' ? 'text/csv;charset=utf-8;' : 'application/json;charset=utf-8;';

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const sizeKb = Math.max(1, Math.round(content.length / 1024));
  return `${sizeKb} KB`;
};

export const AdminReportsPage: React.FC = () => {
  const toast = useToast();

  const [schedules, setSchedules] = useState<ScheduledReport[]>(INITIAL_SCHEDULES);
  const [history, setHistory] = useState<ExportHistoryRecord[]>(INITIAL_HISTORY);

  // Custom Report Builder Modal state
  const [builderOpen, setBuilderOpen] = useState<boolean>(false);
  const [customName, setCustomName] = useState<string>('');
  const [customDataset, setCustomDataset] = useState<DatasetType>(
    'User Growth & Retention'
  );
  const [startDate, setStartDate] = useState<string>('2026-11-09');
  const [endDate, setEndDate] = useState<string>('2026-12-09');
  const [customFormat, setCustomFormat] = useState<ExportFormat>('CSV');

  const handleQuickExport = (template: ExportTemplate, format: ExportFormat) => {
    const dateRange = 'Last 30 Days';
    const fileSize = triggerFileDownload(
      template.title,
      template.dataset,
      dateRange,
      format
    );

    const newRecord: ExportHistoryRecord = {
      id: `exp-${Math.floor(510 + Math.random() * 400)}`,
      reportName: template.title,
      datasetType: template.dataset,
      dateRange,
      format,
      generatedBy: 'admin@skillswap.com',
      fileSize,
      status: 'Ready',
    };

    setHistory((prev) => [newRecord, ...prev]);
    toast.success(
      `Exported "${template.title}" as ${format}.`,
      'Report Downloaded'
    );
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedName =
      customName.trim() || `${customDataset} Custom Report`;
    const dateRangeLabel = `${startDate} to ${endDate}`;

    const fileSize = triggerFileDownload(
      resolvedName,
      customDataset,
      dateRangeLabel,
      customFormat
    );

    const newRecord: ExportHistoryRecord = {
      id: `exp-${Math.floor(510 + Math.random() * 400)}`,
      reportName: resolvedName,
      datasetType: customDataset,
      dateRange: dateRangeLabel,
      format: customFormat,
      generatedBy: 'admin@skillswap.com',
      fileSize,
      status: 'Ready',
    };

    setHistory((prev) => [newRecord, ...prev]);
    setBuilderOpen(false);
    setCustomName('');
    toast.success(
      `Custom ${customFormat} report "${resolvedName}" generated.`,
      'Custom Report Ready'
    );
  };

  const handleToggleSchedule = (schedule: ScheduledReport) => {
    const nextEnabled = !schedule.enabled;
    setSchedules((prev) =>
      prev.map((s) => (s.id === schedule.id ? { ...s, enabled: nextEnabled } : s))
    );
    toast.info(
      `${schedule.name} ${nextEnabled ? 'enabled' : 'paused'}.`,
      'Schedule Updated'
    );
  };

  const handleHistoryDownload = (record: ExportHistoryRecord) => {
    triggerFileDownload(
      record.reportName,
      record.datasetType,
      record.dateRange,
      record.format
    );
    toast.success(
      `Downloaded "${record.reportName}" (${record.format}).`,
      'Download Started'
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <AdminHeader
        title="Reports & Data Exports"
        subtitle="Generate downloadable CSV/JSON platform reports, growth summaries, and compliance snapshots"
      />

      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        {/* Page Header & Custom Report Builder Trigger */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight font-['Plus_Jakarta_Sans']">
              Reports &amp; Data Exports
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Generate downloadable CSV/JSON platform reports, growth summaries, and compliance snapshots
            </p>
          </div>

          <button
            type="button"
            onClick={() => setBuilderOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D9822B] hover:bg-[#B8691D] text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>+ Generate Custom Report</span>
          </button>
        </div>

        {/* Quick Export Templates Grid (4 Cards) */}
        <section
          aria-label="Quick export templates"
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5"
        >
          {EXPORT_TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 flex flex-col justify-between gap-4 hover:shadow-md transition-shadow"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#D9822B] flex items-center justify-center shrink-0">
                    {tpl.icon}
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-semibold text-slate-600">
                    {tpl.rowEstimate}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-[#0F172A] mt-4 font-['Plus_Jakarta_Sans']">
                  {tpl.title}
                </h3>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  {tpl.description}
                </p>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickExport(tpl, 'CSV')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#D9822B] hover:bg-[#B8691D] text-white text-xs font-semibold transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickExport(tpl, 'JSON')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] hover:bg-slate-50 text-[#0F172A] text-xs font-semibold transition-colors"
                >
                  <FileJson className="w-3.5 h-3.5 text-[#D9822B]" />
                  Export JSON
                </button>
              </div>
            </div>
          ))}
        </section>

        {/* Scheduled Reports Section */}
        <section
          aria-label="Scheduled reports"
          className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6"
        >
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#D9822B] flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#0F172A] font-['Plus_Jakarta_Sans']">
                Scheduled Reports
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Automated weekly and monthly snapshots delivered to stakeholder inboxes
              </p>
            </div>
          </div>

          <ul className="divide-y divide-[#E2E8F0]">
            {schedules.map((sched) => (
              <li
                key={sched.id}
                className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs sm:text-sm font-bold text-[#0F172A]">
                      {sched.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[10px] font-bold text-slate-600">
                      {sched.format}
                    </span>
                    <span className="text-xs text-slate-500">{sched.cadence}</span>
                  </div>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5 truncate">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">Recipients: {sched.recipients}</span>
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={sched.enabled}
                  aria-label={`Toggle ${sched.name}`}
                  onClick={() => handleToggleSchedule(sched)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 self-end sm:self-center ${
                    sched.enabled ? 'bg-[#D9822B]' : 'bg-slate-200'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`inline-block h-[18px] w-[18px] rounded-full bg-white shadow-sm transform transition-transform duration-200 ${
                      sched.enabled ? 'translate-x-[22px]' : 'translate-x-[3px]'
                    }`}
                  />
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Recent Generated Exports History Table */}
        <section
          aria-label="Recent generated exports"
          className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden"
        >
          <div className="px-5 sm:px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#0F172A] font-['Plus_Jakarta_Sans']">
                Recent Generated Exports
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Download previously compiled CSV and JSON snapshots
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-500">
              {history.length} files available
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th scope="col" className="py-3.5 px-5">
                    Report Name
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Dataset Type
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Date Range
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Format
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Generated By
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    File Size
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Status
                  </th>
                  <th scope="col" className="py-3.5 px-5 text-right">
                    Download
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {history.map((record) => (
                  <tr key={record.id} className="hover:bg-[#F8FAFC]/80 transition-colors">
                    <td className="py-3.5 px-5 font-bold text-[#0F172A]">
                      {record.reportName}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {record.datasetType}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                      {record.dateRange}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          record.format === 'CSV'
                            ? 'bg-blue-50 text-blue-700 border border-blue-200/80'
                            : 'bg-[#FEF3C7] text-[#D9822B] border border-[#D9822B]/25'
                        }`}
                      >
                        {record.format}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {record.generatedBy}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                      {record.fileSize}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#16A34A] text-[11px] font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
                        {record.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleHistoryDownload(record)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-[#0F172A] hover:text-[#D9822B] text-xs font-semibold transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Custom Report Builder Modal */}
      <Modal
        isOpen={builderOpen}
        onClose={() => setBuilderOpen(false)}
        title="Generate Custom Report"
        maxWidth="md"
      >
        <form onSubmit={handleCustomSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="custom-report-name"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Report Name
            </label>
            <input
              id="custom-report-name"
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder={`${customDataset} Custom Report`}
              className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#D9822B] focus:ring-2 focus:ring-[#D9822B]/20"
            />
          </div>

          <div>
            <label
              htmlFor="custom-report-dataset"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Dataset
            </label>
            <select
              id="custom-report-dataset"
              value={customDataset}
              onChange={(e) => setCustomDataset(e.target.value as DatasetType)}
              className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] bg-white focus:outline-none focus:border-[#D9822B]"
            >
              <option value="User Growth & Retention">User Growth &amp; Retention</option>
              <option value="Completed Skill Exchanges">Completed Skill Exchanges</option>
              <option value="Credit Circulation & Escrow">Credit Circulation &amp; Escrow</option>
              <option value="Moderation & Safety Compliance">
                Moderation &amp; Safety Compliance
              </option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="custom-report-start"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Start Date
              </label>
              <input
                id="custom-report-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#D9822B]"
              />
            </div>
            <div>
              <label
                htmlFor="custom-report-end"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                End Date
              </label>
              <input
                id="custom-report-end"
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#D9822B]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Export Format
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['CSV', 'JSON'] as ExportFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setCustomFormat(fmt)}
                  className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                    customFormat === fmt
                      ? 'bg-[#FEF3C7] text-[#D9822B] border-[#D9822B]/30'
                      : 'bg-white text-slate-600 border-[#E2E8F0]'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setBuilderOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#D9822B] hover:bg-[#B8691D] text-white text-xs font-semibold"
            >
              Generate &amp; Download
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

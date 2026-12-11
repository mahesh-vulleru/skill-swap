import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  ArrowLeftRight,
  Coins,
  ShieldCheck,
  Download,
  FileSpreadsheet,
  FileJson,
  Plus,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';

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
  icon: React.ReactNode;
}

interface ExportHistoryRecord {
  id: string;
  reportName: string;
  datasetType: DatasetType;
  dateRange: string;
  format: ExportFormat;
  generatedBy: string;
  fileSize: string;
  recordCount: number;
  status: 'Ready';
}

const EXPORT_TEMPLATES: ExportTemplate[] = [
  {
    id: 'tpl-users',
    title: 'User Growth & Retention Report',
    dataset: 'User Growth & Retention',
    description:
      'Cohort signups, active learners vs. mentors, and 30-day retention metrics.',
    icon: <Users className="w-5 h-5" />,
  },
  {
    id: 'tpl-exchanges',
    title: 'Completed Skill Exchanges Summary',
    dataset: 'Completed Skill Exchanges',
    description:
      'Completed peer swaps, session durations, category breakdown, and ratings.',
    icon: <ArrowLeftRight className="w-5 h-5" />,
  },
  {
    id: 'tpl-credits',
    title: 'Credit Circulation & Escrow Statement',
    dataset: 'Credit Circulation & Escrow',
    description:
      'Total credits in circulation, active escrow locks, rewards, and adjustments.',
    icon: <Coins className="w-5 h-5" />,
  },
  {
    id: 'tpl-moderation',
    title: 'Moderation & Safety Compliance Log',
    dataset: 'Moderation & Safety Compliance',
    description:
      'Flagged reports, resolution timelines, warnings issued, and suspension audit.',
    icon: <ShieldCheck className="w-5 h-5" />,
  },
];

const triggerFileDownload = (
  reportName: string,
  format: ExportFormat,
  content: string
) => {
  const slug = reportName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const ext = format.toLowerCase();
  const filename = `${slug || 'skillswap-report'}.${ext}`;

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

};

export const AdminReportsPage: React.FC = () => {
  const toast = useToast();

  const [history, setHistory] = useState<ExportHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Custom Report Builder Modal state
  const [builderOpen, setBuilderOpen] = useState<boolean>(false);
  const [customName, setCustomName] = useState<string>('');
  const [customDataset, setCustomDataset] = useState<DatasetType>(
    'User Growth & Retention'
  );
  const [startDate, setStartDate] = useState<string>('2026-11-09');
  const [endDate, setEndDate] = useState<string>('2026-12-09');
  const [customFormat, setCustomFormat] = useState<ExportFormat>('CSV');

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/admin/reports/exports');
      if (!response.data?.success) {
        throw new Error(response.data?.message || 'Unable to load report exports.');
      }
      setHistory(response.data.exports || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Unable to load report exports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  const generateExport = async (
    reportName: string,
    datasetType: DatasetType,
    format: ExportFormat,
    rangeStart: string,
    rangeEnd: string
  ) => {
    setGenerating(true);
    setError(null);
    try {
      const response = await api.post('/admin/reports/exports', {
        reportName,
        datasetType,
        format,
        startDate: rangeStart,
        endDate: rangeEnd,
      });
      if (!response.data?.success) {
        throw new Error(response.data?.message || 'Unable to generate report export.');
      }
      triggerFileDownload(reportName, format, response.data.content);
      await fetchHistory();
      toast.success(`Generated "${reportName}" as ${format}.`, 'Report Downloaded');
    } catch (err: any) {
      const message =
        err?.response?.data?.message || err?.message || 'Unable to generate report export.';
      setError(message);
      toast.error(message, 'Export Failed');
    } finally {
      setGenerating(false);
    }
  };

  const handleQuickExport = async (template: ExportTemplate, format: ExportFormat) => {
    const end = new Date();
    const start = new Date(end.getTime() - 29 * 24 * 60 * 60 * 1000);
    await generateExport(
      template.title,
      template.dataset,
      format,
      start.toISOString().slice(0, 10),
      end.toISOString().slice(0, 10)
    );
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedName =
      customName.trim() || `${customDataset} Custom Report`;
    await generateExport(
      resolvedName,
      customDataset,
      customFormat,
      startDate,
      endDate
    );
    setBuilderOpen(false);
    setCustomName('');
  };

  const handleHistoryDownload = async (record: ExportHistoryRecord) => {
    try {
      const response = await api.get(`/admin/reports/exports/${record.id}/download`, {
        responseType: 'text',
      });
      triggerFileDownload(record.reportName, record.format, response.data);
      toast.success(
        `Downloaded "${record.reportName}" (${record.format}).`,
        'Download Started'
      );
    } catch (err: any) {
      const message =
        err?.response?.data?.message || err?.message || 'Unable to download report export.';
      setError(message);
      toast.error(message, 'Download Failed');
    }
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

        {error && (
          <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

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
                    Live data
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
                  onClick={() => void handleQuickExport(tpl, 'CSV')}
                  disabled={generating}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#D9822B] hover:bg-[#B8691D] text-white text-xs font-semibold transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => void handleQuickExport(tpl, 'JSON')}
                  disabled={generating}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] hover:bg-slate-50 text-[#0F172A] text-xs font-semibold transition-colors"
                >
                  <FileJson className="w-3.5 h-3.5 text-[#D9822B]" />
                  Export JSON
                </button>
              </div>
            </div>
          ))}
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
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      Loading report exports...
                    </td>
                  </tr>
                ) : history.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      No report exports have been generated.
                    </td>
                  </tr>
                ) : history.map((record) => (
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
                      {record.fileSize} · {record.recordCount} rows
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
                        onClick={() => void handleHistoryDownload(record)}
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
              disabled={generating}
              className="px-4 py-2 rounded-xl bg-[#D9822B] hover:bg-[#B8691D] text-white text-xs font-semibold"
            >
              {generating ? 'Generating...' : 'Generate & Download'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

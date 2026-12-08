import React, { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  ShieldCheck,
  Activity,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { Button } from '../../components/common/Button';
import { fetchAuditLogsAdmin, IAuditLogEntry } from '../../services/auditService';

const CATEGORY_OPTIONS = [
  { value: 'all', label: 'All Categories' },
  { value: 'user_management', label: 'User Management' },
  { value: 'moderation', label: 'Moderation' },
  { value: 'settings', label: 'Platform Settings' },
  { value: 'security', label: 'Security' },
  { value: 'system', label: 'System' },
] as const;

const getStatusBadgeClasses = (status: string): string => {
  const upper = status.toUpperCase();
  if (upper.includes('DELETE') || upper.includes('SUSPEND') || upper.includes('FAIL')) {
    return 'bg-rose-50 text-rose-700';
  }
  if (upper.includes('DISMISS') || upper.includes('PENDING') || upper.includes('WARN')) {
    return 'bg-amber-50 text-amber-700';
  }
  return 'bg-emerald-50 text-emerald-700';
};

export const AdminAuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<IAuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [category, setCategory] = useState<string>('all');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetchAuditLogsAdmin({
        page,
        limit: 20,
        category: category === 'all' ? undefined : category,
        search: appliedSearch || undefined,
      });
      setLogs(response.logs || []);
      setTotal(response.total || 0);
      setTotalPages(response.totalPages || 1);
    } catch (err: any) {
      setError(err?.message || err?.response?.data?.message || 'Unable to load persistent audit logs.');
    } finally {
      setIsLoading(false);
    }
  }, [page, category, appliedSearch]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col font-sans">
      <AdminHeader
        title="System Audit Logs"
        subtitle="Security event logs, administrative privilege operations, and persistent audit trails"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        <Breadcrumbs
          items={[
            { label: 'Administration', href: '/admin' },
            { label: 'Audit Logs' },
          ]}
        />

        {/* Status Banner */}
        <div className="p-6 rounded-2xl bg-purple-900/10 border border-purple-300 text-purple-950 shadow-sm flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-purple-100 border border-purple-300 text-purple-800 flex-shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-stone-900">Persistent MongoDB Audit Trail</h3>
              <Badge variant="forest" size="sm">Live Database Journaling</Badge>
            </div>
            <p className="text-xs text-stone-600 mt-1 max-w-2xl leading-relaxed">
              Administrative user updates, moderation decisions, and platform settings mutations are persisted to the immutable AuditLog collection with actor attribution and request telemetry.
            </p>
          </div>
        </div>

        {/* Audit Log Table */}
        <Card className="p-6 bg-white">
          <div className="pb-4 border-b border-stone-100 mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-purple-700" /> Recent Administrative & Security Events
              </h3>
              <p className="text-xs text-stone-500">
                Showing {logs.length} of {total} recorded audit events
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <form onSubmit={handleSearchSubmit} className="relative">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search action, actor, target..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-stone-200 bg-stone-50 text-stone-800 focus:outline-none focus:ring-2 focus:ring-purple-500/30"
                />
              </form>

              <select
                value={category}
                onChange={(e) => {
                  setPage(1);
                  setCategory(e.target.value);
                }}
                className="px-3 py-1.5 text-xs rounded-lg border border-stone-200 bg-stone-50 text-stone-800 focus:outline-none focus:ring-2 focus:ring-purple-500/30"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadLogs()}
                disabled={isLoading}
                className="text-xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>

              <Badge variant="forest" size="sm">
                <Activity className="w-3.5 h-3.5" /> Live Stream
              </Badge>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadLogs()}
                disabled={isLoading}
                className="text-xs flex-shrink-0"
              >
                Retry
              </Button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-stone-200/80 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                  <th className="pb-3">Event Type</th>
                  <th className="pb-3">Category</th>
                  <th className="pb-3">Origin / Actor</th>
                  <th className="pb-3">Target Object</th>
                  <th className="pb-3">Result Status</th>
                  <th className="pb-3 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-xs font-mono">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-stone-400 font-sans">
                      Loading audit log entries...
                    </td>
                  </tr>
                ) : error && logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-rose-700 font-sans">
                      Failed to load audit log entries. Please retry above.
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-stone-400 font-sans">
                      No persistent audit log entries match the current filters.
                    </td>
                  </tr>
                ) : (
                  logs.map((entry) => {
                    const actorName = entry.actor?.name || entry.actorName;
                    const actorRole = entry.actor?.role || entry.actorRole;
                    const targetMeta = [entry.targetType, entry.targetId].filter(Boolean).join(' #');

                    return (
                      <tr key={entry.id} className="hover:bg-stone-50/80">
                        <td className="py-3 font-semibold text-stone-900">{entry.action}</td>
                        <td className="py-3 text-stone-500">{entry.category}</td>
                        <td className="py-3 text-stone-600">
                          <div>
                            {actorName} ({actorRole})
                          </div>
                          {entry.actor?.email && (
                            <div className="text-[11px] text-stone-400">{entry.actor.email}</div>
                          )}
                        </td>
                        <td className="py-3 text-purple-800 font-semibold">
                          <div>{entry.targetLabel || targetMeta || '—'}</div>
                          {targetMeta && entry.targetLabel && (
                            <div className="text-[11px] font-normal text-stone-400">{targetMeta}</div>
                          )}
                        </td>
                        <td className="py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeClasses(entry.status)}`}
                          >
                            {entry.status}
                          </span>
                        </td>
                        <td className="py-3 text-right text-stone-400">
                          {new Date(entry.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="mt-5 pt-4 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || isLoading}
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                >
                  <ChevronLeft className="w-3.5 h-3.5 mr-1" /> Prev
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages || isLoading}
                  onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                >
                  Next <ChevronRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

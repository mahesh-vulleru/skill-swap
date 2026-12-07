import React, { useState, useEffect, useCallback } from 'react';
import {
  FileText,
  Activity,
  RefreshCw,
  Search,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { Header } from '../../components/layout/Header';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { SkeletonRow } from '../../components/common/Skeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { api } from '../../services/api';

interface AuditLogActor {
  _id: string;
  name?: string;
  email?: string;
  role?: string;
}

interface AuditLogEntry {
  _id: string;
  actor: AuditLogActor | string | null;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, any>;
  timestamp: string;
}

const formatMetadataSummary = (metadata?: Record<string, any>): string => {
  if (!metadata || Object.keys(metadata).length === 0) return '—';
  try {
    if (Array.isArray(metadata.changes)) {
      return metadata.changes
        .map((c: any) => `${c.key}: ${String(c.before ?? 'unset')} -> ${String(c.after)}`)
        .join(', ');
    }
    if (metadata.email) {
      return `${metadata.email}${metadata.after?.status ? ` (${metadata.after.status})` : ''}`;
    }
    if (metadata.resolutionNotes) {
      return metadata.resolutionNotes;
    }
    return JSON.stringify(metadata);
  } catch {
    return '—';
  }
};

export const AdminAuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [targetType, setTargetType] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '25');
      if (targetType !== 'all') params.set('targetType', targetType);
      if (search.trim()) params.set('search', search.trim());

      const res = await api.get(`/admin/audit-logs?${params.toString()}`);
      if (res.data?.success) {
        setLogs(res.data.logs || []);
        setTotal(res.data.total ?? (res.data.logs || []).length);
        setTotalPages(res.data.totalPages || 1);
      } else {
        setError(res.data?.message || 'Failed to load audit logs.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [page, targetType, search]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col font-sans">
      <Header
        title="System Audit Logs"
        subtitle="Immutable administrative event ledger for user governance, moderation, and platform settings"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        <Breadcrumbs
          items={[
            { label: 'Administration', href: '/admin' },
            { label: 'Audit Logs' },
          ]}
        />

        {/* Status Banner */}
        <div className="p-5 rounded-2xl bg-purple-900/10 border border-purple-300 text-purple-950 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-xl bg-purple-100 border border-purple-300 text-purple-800 flex-shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-stone-900">Persistent Database Audit Trail</h3>
                <Badge variant="emerald" size="sm">Live ({total} Events)</Badge>
              </div>
              <p className="text-xs text-stone-600 mt-1 max-w-2xl leading-relaxed">
                Every user role/status update, account deletion, moderation resolution, and platform setting modification is automatically recorded here.
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchLogs}
            isLoading={loading}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            className="self-end sm:self-auto flex-shrink-0"
          >
            Refresh
          </Button>
        </div>

        {/* Filters & Table */}
        <Card className="p-6 bg-white space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-100">
            <div>
              <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-purple-700" /> Administrative Event Log
              </h3>
              <p className="text-xs text-stone-500">Chronological trail sorted newest first</p>
            </div>
            <Badge variant="forest" size="sm">
              <Activity className="w-3.5 h-3.5" /> Live Database
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <Input
                type="text"
                placeholder="Search by action, target ID, or actor..."
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
            <Select
              value={targetType}
              onChange={(e) => {
                setPage(1);
                setTargetType(e.target.value);
              }}
              options={[
                { value: 'all', label: 'All Target Types' },
                { value: 'user', label: 'User Governance' },
                { value: 'moderation_report', label: 'Moderation Reports' },
                { value: 'platform_setting', label: 'Platform Settings' },
                { value: 'report', label: 'User Reports' },
              ]}
            />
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
                  <p className="text-xs font-bold">Unable to load audit logs</p>
                  <p className="text-[11px] text-rose-700 mt-0.5">{error}</p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchLogs}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Retry
              </Button>
            </div>
          ) : logs.length === 0 ? (
            <EmptyState
              title="No Audit Logs Recorded"
              description="Administrative actions such as user updates, moderation resolutions, and setting changes will appear here once performed."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[700px]">
                  <thead>
                    <tr className="border-b border-stone-200/80 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                      <th className="pb-3">Action</th>
                      <th className="pb-3">Actor</th>
                      <th className="pb-3">Target</th>
                      <th className="pb-3">Metadata</th>
                      <th className="pb-3 text-right">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-xs">
                    {logs.map((entry) => {
                      const actorObj =
                        entry.actor && typeof entry.actor === 'object' ? entry.actor : null;
                      return (
                        <tr key={entry._id} className="hover:bg-stone-50/80">
                          <td className="py-3 font-mono font-semibold text-stone-900">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-800 border border-purple-200/70">
                              {entry.action}
                            </span>
                          </td>
                          <td className="py-3 text-stone-700">
                            <div className="font-semibold">
                              {actorObj?.name || 'Administrator'}
                            </div>
                            {actorObj?.email && (
                              <div className="text-[11px] text-stone-400">{actorObj.email}</div>
                            )}
                          </td>
                          <td className="py-3 font-mono">
                            <span className="text-purple-800 font-semibold">{entry.targetType}</span>
                            <div className="text-[11px] text-stone-400 truncate max-w-[180px]">
                              {entry.targetId}
                            </div>
                          </td>
                          <td className="py-3 text-stone-600 max-w-[260px] truncate">
                            {formatMetadataSummary(entry.metadata)}
                          </td>
                          <td className="py-3 text-right text-stone-400 font-mono whitespace-nowrap">
                            {new Date(entry.timestamp).toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="pt-4 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                  <span>
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      </div>
    </div>
  );
};

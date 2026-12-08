import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Database,
  Server,
  Radio,
  Clock,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Cpu,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { api } from '../../services/api';

interface HealthServiceItem {
  id: string;
  name: string;
  status: string;
  detail: string;
  healthy: boolean;
}

interface SystemHealthPayload {
  overallStatus: string;
  uptimeSeconds: number;
  memoryUsageMb: number;
  nodeVersion: string;
  database: string;
  timestamp: string;
  services: HealthServiceItem[];
}

const formatUptime = (seconds: number): string => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
};

const getServiceIcon = (id: string) => {
  switch (id) {
    case 'api':
      return <Server className="w-5 h-5" />;
    case 'database':
      return <Database className="w-5 h-5" />;
    case 'socket':
      return <Radio className="w-5 h-5" />;
    default:
      return <Cpu className="w-5 h-5" />;
  }
};

export const AdminSystemHealthPage: React.FC = () => {
  const [health, setHealth] = useState<SystemHealthPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/admin/health');
      if (res.data?.success && res.data?.health) {
        setHealth(res.data.health);
      } else {
        setError(res.data?.message || 'Unable to load system health.');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Unable to load system health.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  const healthyCount = health?.services.filter((s) => s.healthy).length ?? 0;
  const totalCount = health?.services.length ?? 0;
  const healthPercentage = totalCount > 0 ? Math.round((healthyCount / totalCount) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#FAF6EF] flex flex-col">
      <AdminHeader
        title="System Health & Diagnostics"
        subtitle="Live API, database, Socket.IO, and runtime telemetry"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        <Breadcrumbs
          items={[
            { label: 'Administration', href: '/admin' },
            { label: 'System Health' },
          ]}
        />

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white border border-stone-200/80 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#1B3D36]/10 text-[#1B3D36] flex items-center justify-center shrink-0">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-bold text-[#1B3D36] font-['Plus_Jakarta_Sans']">
                  {health?.overallStatus || 'Checking System Telemetry...'}
                </h2>
                {health && (
                  <Badge variant={healthPercentage === 100 ? 'forest' : 'amber'} size="sm">
                    {healthPercentage}% Operational
                  </Badge>
                )}
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                {health
                  ? `Uptime: ${formatUptime(health.uptimeSeconds)} • RSS Memory: ${health.memoryUsageMb} MB • Node ${health.nodeVersion}`
                  : 'Polling /api/admin/health...'}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadHealth()}
            disabled={loading}
            leftIcon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
          >
            Refresh Telemetry
          </Button>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 p-6 bg-white">
            <h3 className="text-base font-bold text-stone-900 mb-4">Core Platform Services</h3>
            <div className="space-y-3">
              {loading && !health ? (
                [0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-16 rounded-xl bg-stone-100 animate-pulse" />
                ))
              ) : (
                (health?.services || []).map((svc) => (
                  <div
                    key={svc.id}
                    className="p-4 rounded-xl border border-stone-200/80 bg-[#FAF6EF]/50 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#1B3D36]/10 text-[#1B3D36] flex items-center justify-center">
                        {getServiceIcon(svc.id)}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-stone-900">{svc.name}</p>
                        <p className="text-xs text-stone-500">{svc.detail}</p>
                      </div>
                    </div>
                    <Badge variant={svc.healthy ? 'forest' : 'amber'} size="sm">
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                      {svc.status}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="p-6 bg-white flex flex-col items-center justify-center text-center">
            <div className="w-36 h-36 rounded-full border-8 border-[#1B3D36]/15 flex flex-col items-center justify-center bg-[#FAF6EF]">
              <span className="text-3xl font-extrabold text-[#1B3D36] font-['Plus_Jakarta_Sans']">
                {health ? `${healthPercentage}%` : '—'}
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 mt-1">
                Service Health
              </span>
            </div>
            <div className="mt-5 space-y-1.5 text-xs text-stone-600">
              <p className="flex items-center justify-center gap-1.5 font-semibold text-stone-800">
                <Clock className="w-3.5 h-3.5 text-[#1B3D36]" />
                Process Uptime: {health ? formatUptime(health.uptimeSeconds) : '—'}
              </p>
              <p>Database Mode: {health?.database || '—'}</p>
              <p className="text-[11px] text-stone-400">
                Last Checked: {health ? new Date(health.timestamp).toLocaleTimeString() : '—'}
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

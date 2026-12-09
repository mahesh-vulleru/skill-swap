import React, { useEffect, useMemo, useState } from 'react';
import { Activity } from 'lucide-react';
import { api } from '../../services/api';

export type ServiceHealthStatus = 'Operational' | 'Degraded' | 'Down';

export interface ServiceHealthItem {
  id: string;
  name: string;
  status: ServiceHealthStatus;
  uptime: number;
  lastCheckedAt?: string;
}

export interface HealthPollResult {
  apiOk: boolean;
  databaseStatus?: 'connected' | 'in-memory' | 'connecting' | 'disconnecting' | 'disconnected' | string;
  socketOk?: boolean;
  jobsOk?: boolean;
}

export interface SystemHealthCardProps {
  /** Controlled service rows overriding internal defaults/polling. */
  services?: ServiceHealthItem[];
  /** Uptime threshold (%) below which a service triggers degraded status (default: 98.0). */
  degradedThreshold?: number;
  /** Enable periodic live polling against /api/health (default: false). */
  enableLivePolling?: boolean;
  /** Polling interval in milliseconds when enableLivePolling is true (default: 30000). */
  pollIntervalMs?: number;
  /** Optional custom poll function (defaults to GET /api/health). */
  healthFetcher?: () => Promise<HealthPollResult>;
  /** Loading state skeleton. */
  loading?: boolean;
  /** Optional wrapper classes. */
  className?: string;
}

const DEFAULT_TIMESTAMP = '2026-12-08T16:40:00.000Z';

export const DEFAULT_HEALTH_SERVICES: ServiceHealthItem[] = [
  {
    id: 'api-service',
    name: 'API Service',
    status: 'Operational',
    uptime: 98.9,
    lastCheckedAt: DEFAULT_TIMESTAMP,
  },
  {
    id: 'database',
    name: 'Database',
    status: 'Operational',
    uptime: 99.4,
    lastCheckedAt: DEFAULT_TIMESTAMP,
  },
  {
    id: 'realtime-socket',
    name: 'Real-time (Socket.IO)',
    status: 'Operational',
    uptime: 99.2,
    lastCheckedAt: DEFAULT_TIMESTAMP,
  },
  {
    id: 'background-jobs',
    name: 'Background Jobs',
    status: 'Operational',
    uptime: 98.7,
    lastCheckedAt: DEFAULT_TIMESTAMP,
  },
];

const STATUS_BADGE_STYLES: Record<
  ServiceHealthStatus,
  { pill: string; dot: string }
> = {
  Operational: {
    pill: 'bg-[#DCFCE7] text-[#16A34A]',
    dot: 'bg-[#16A34A]',
  },
  Degraded: {
    pill: 'bg-[#FEF3C7] text-[#D9822B]',
    dot: 'bg-[#D9822B]',
  },
  Down: {
    pill: 'bg-rose-100 text-rose-700',
    dot: 'bg-rose-600',
  },
};

const formatLastChecked = (iso?: string): string => {
  if (!iso) return 'Just now';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

export const SystemHealthCard: React.FC<SystemHealthCardProps> = ({
  services: controlledServices,
  degradedThreshold = 98.0,
  enableLivePolling = false,
  pollIntervalMs = 30000,
  healthFetcher,
  loading = false,
  className = '',
}) => {
  const [polledServices, setPolledServices] = useState<ServiceHealthItem[]>(
    DEFAULT_HEALTH_SERVICES
  );

  useEffect(() => {
    if (!enableLivePolling || controlledServices) return;

    let isMounted = true;

    const runCheck = async () => {
      const checkedAt = new Date().toISOString();
      try {
        let result: HealthPollResult;
        if (healthFetcher) {
          result = await healthFetcher();
        } else {
          const res = await api.get('/health');
          result = {
            apiOk: Boolean(res.data?.success),
            databaseStatus: res.data?.database,
            socketOk: true,
            jobsOk: Boolean(res.data?.success),
          };
        }

        if (!isMounted) return;

        const apiStatus: ServiceHealthStatus = result.apiOk ? 'Operational' : 'Degraded';
        const dbRaw = result.databaseStatus;
        const dbStatus: ServiceHealthStatus =
          dbRaw === 'connected' || dbRaw === 'in-memory'
            ? 'Operational'
            : dbRaw === 'connecting' || dbRaw === 'disconnecting'
            ? 'Degraded'
            : dbRaw === 'disconnected'
            ? 'Down'
            : result.apiOk
            ? 'Operational'
            : 'Degraded';

        const socketStatus: ServiceHealthStatus =
          result.socketOk === false ? 'Degraded' : apiStatus;
        const jobsStatus: ServiceHealthStatus =
          result.jobsOk === false ? 'Degraded' : apiStatus;

        setPolledServices((prev) =>
          prev.map((svc) => {
            if (svc.id === 'api-service') {
              return { ...svc, status: apiStatus, lastCheckedAt: checkedAt };
            }
            if (svc.id === 'database') {
              return { ...svc, status: dbStatus, lastCheckedAt: checkedAt };
            }
            if (svc.id === 'realtime-socket') {
              return { ...svc, status: socketStatus, lastCheckedAt: checkedAt };
            }
            if (svc.id === 'background-jobs') {
              return { ...svc, status: jobsStatus, lastCheckedAt: checkedAt };
            }
            return { ...svc, lastCheckedAt: checkedAt };
          })
        );
      } catch {
        if (!isMounted) return;
        setPolledServices((prev) =>
          prev.map((svc) =>
            svc.id === 'api-service'
              ? { ...svc, status: 'Down', lastCheckedAt: checkedAt }
              : { ...svc, status: 'Degraded', lastCheckedAt: checkedAt }
          )
        );
      }
    };

    void runCheck();
    const timer = setInterval(() => {
      void runCheck();
    }, pollIntervalMs);

    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, [enableLivePolling, pollIntervalMs, healthFetcher, controlledServices]);

  const activeServices = controlledServices ?? polledServices;

  const overallState = useMemo(() => {
    const hasDown = activeServices.some((s) => s.status === 'Down');
    const hasDegraded = activeServices.some(
      (s) => s.status === 'Degraded' || s.uptime < degradedThreshold
    );

    if (hasDown) {
      return {
        label: 'Degraded Performance',
        pillClass: 'bg-rose-100 text-rose-700 border border-rose-200',
        dotClass: 'bg-rose-600',
      };
    }

    if (hasDegraded) {
      return {
        label: 'Degraded Performance',
        pillClass: 'bg-[#FEF3C7] text-[#D9822B] border border-[#D9822B]/30',
        dotClass: 'bg-[#D9822B]',
      };
    }

    return {
      label: 'All Systems Operational',
      pillClass: 'bg-[#DCFCE7] text-[#16A34A] border border-[#16A34A]/20',
      dotClass: 'bg-[#16A34A]',
    };
  }, [activeServices, degradedThreshold]);

  if (loading) {
    return (
      <section
        aria-label="Loading system health monitor"
        className={`bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6 ${className}`}
      >
        <div className="flex items-center justify-between gap-3 mb-5 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100/70" />
            <div className="h-5 w-32 rounded bg-slate-200/80" />
          </div>
          <div className="h-6 w-40 rounded-full bg-emerald-100/70" />
        </div>
        <div className="divide-y divide-[#E2E8F0] animate-pulse">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="py-3.5 flex items-center justify-between">
              <div className="h-4 w-36 rounded bg-slate-100" />
              <div className="flex items-center gap-3">
                <div className="h-5 w-24 rounded-full bg-slate-100" />
                <div className="h-4 w-12 rounded bg-slate-200/80" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="System Health"
      className={`bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6 ${className}`}
    >
      {/* Card Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#D9822B] flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#0F172A] leading-tight font-['Plus_Jakarta_Sans']">
              System Health
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Core platform infrastructure &amp; service availability
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap self-start sm:self-auto ${overallState.pillClass}`}
        >
          <span className={`w-2 h-2 rounded-full shrink-0 ${overallState.dotClass}`} />
          {overallState.label}
        </span>
      </div>

      {/* Service Status List */}
      <ul className="divide-y divide-[#E2E8F0]" aria-label="Service status list">
        {activeServices.map((service) => {
          const effectiveStatus: ServiceHealthStatus =
            service.status === 'Operational' && service.uptime < degradedThreshold
              ? 'Degraded'
              : service.status;
          const styles = STATUS_BADGE_STYLES[effectiveStatus];
          const lastCheckedLabel = `Last checked: ${formatLastChecked(service.lastCheckedAt)}`;

          return (
            <li
              key={service.id}
              tabIndex={0}
              title={lastCheckedLabel}
              className="group relative py-3.5 first:pt-1 last:pb-1 flex flex-wrap items-center justify-between gap-3 focus:outline-none"
            >
              <span className="text-xs sm:text-sm font-semibold text-[#0F172A]">
                {service.name}
              </span>

              <div className="flex items-center gap-3 sm:gap-4 ml-auto">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${styles.pill}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${styles.dot}`} />
                  {effectiveStatus}
                </span>

                <span className="text-xs sm:text-sm font-bold text-[#0F172A] tabular-nums w-12 text-right">
                  {service.uptime.toFixed(1)}%
                </span>
              </div>

              {/* Hover / Focus Tooltip for Last Checked Timestamp */}
              <div
                role="tooltip"
                className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus:opacity-100 transition-opacity duration-150 absolute right-0 -top-7 z-20 px-2.5 py-1 rounded-lg bg-[#0F172A] text-white text-[11px] font-medium shadow-lg whitespace-nowrap"
              >
                {lastCheckedLabel}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

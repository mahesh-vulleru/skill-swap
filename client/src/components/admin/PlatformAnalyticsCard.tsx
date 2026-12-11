import React, { useMemo, useState } from 'react';
import { BarChart3, AlertCircle, RefreshCw, TrendingUp } from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

export type AnalyticsTimeRange = '7D' | '30D' | '90D';

export interface PlatformTrendPoint {
  isoDate?: string;
  date: string;
  newUsers: number;
  exchanges: number;
  completedSessions: number;
}

export interface PlatformAnalyticsCardProps {
  /** Live time-series points returned by /api/analytics/platform?range=... */
  growthSeries?: PlatformTrendPoint[];
  /** Controlled active time range. */
  range?: AnalyticsTimeRange;
  /** Initial selected time range when uncontrolled (defaults to '30D'). */
  defaultRange?: AnalyticsTimeRange;
  /** Callback fired when user switches time range (7D, 30D, 90D). */
  onRangeChange?: (range: AnalyticsTimeRange) => void;
  /** Loading state skeleton. */
  loading?: boolean;
  /** Error message when analytics fetch fails. */
  error?: string | null;
  /** Retry callback for error or empty states. */
  onRetry?: () => void;
  /** Optional wrapper classes. */
  className?: string;
}

type SeriesKey = 'newUsers' | 'exchanges' | 'completedSessions';

interface SeriesConfig {
  key: SeriesKey;
  label: string;
  color: string;
  gradientId: string;
}

const SERIES_CONFIG: SeriesConfig[] = [
  {
    key: 'newUsers',
    label: 'New Registrations',
    color: '#1B3D36',
    gradientId: 'platformGrowthNewUsers',
  },
  {
    key: 'exchanges',
    label: 'Skill Exchanges',
    color: '#D9822B',
    gradientId: 'platformGrowthExchanges',
  },
  {
    key: 'completedSessions',
    label: 'Completed Sessions',
    color: '#4F46E5',
    gradientId: 'platformGrowthSessions',
  },
];

const TIME_RANGES: Array<{ value: AnalyticsTimeRange; label: string }> = [
  { value: '7D', label: '7 Days' },
  { value: '30D', label: '30 Days' },
  { value: '90D', label: '90 Days' },
];

export const hasGrowthSeriesData = (series?: PlatformTrendPoint[]): boolean => {
  if (!Array.isArray(series) || series.length === 0) return false;
  return series.some(
    (pt) => pt.newUsers > 0 || pt.exchanges > 0 || pt.completedSessions > 0
  );
};

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    dataKey?: string;
    name?: string;
    value?: number;
    color?: string;
  }>;
  label?: string;
}

const AnalyticsTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="bg-white border border-stone-200 rounded-xl shadow-lg px-3.5 py-2.5 min-w-[190px]">
      <p className="text-[11px] font-bold text-[#1B3D36] mb-2 pb-1.5 border-b border-stone-100">
        {label}
      </p>
      <div className="space-y-1.5">
        {payload.map((entry) => (
          <div
            key={String(entry.dataKey)}
            className="flex items-center justify-between gap-4 text-xs"
          >
            <span className="flex items-center gap-2 text-stone-600 font-medium">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-bold text-stone-900 tabular-nums">
              {typeof entry.value === 'number' ? entry.value.toLocaleString('en-US') : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const PlatformAnalyticsCard: React.FC<PlatformAnalyticsCardProps> = ({
  growthSeries,
  range: controlledRange,
  defaultRange = '30D',
  onRangeChange,
  loading = false,
  error = null,
  onRetry,
  className = '',
}) => {
  const [internalRange, setInternalRange] = useState<AnalyticsTimeRange>(defaultRange);
  const activeRange = controlledRange ?? internalRange;

  const [visibleSeries, setVisibleSeries] = useState<Record<SeriesKey, boolean>>({
    newUsers: true,
    exchanges: true,
    completedSessions: true,
  });

  const handleSelectRange = (nextRange: AnalyticsTimeRange) => {
    setInternalRange(nextRange);
    onRangeChange?.(nextRange);
  };

  const toggleSeries = (key: SeriesKey) => {
    setVisibleSeries((prev) => {
      const activeCount = Object.values(prev).filter(Boolean).length;
      if (prev[key] && activeCount === 1) {
        return prev;
      }
      return { ...prev, [key]: !prev[key] };
    });
  };

  const chartData = useMemo(() => (Array.isArray(growthSeries) ? growthSeries : []), [growthSeries]);
  const hasData = useMemo(() => hasGrowthSeriesData(chartData), [chartData]);

  const totals = useMemo(() => {
    return chartData.reduce(
      (acc, pt) => ({
        newUsers: acc.newUsers + (pt.newUsers || 0),
        exchanges: acc.exchanges + (pt.exchanges || 0),
        completedSessions: acc.completedSessions + (pt.completedSessions || 0),
      }),
      { newUsers: 0, exchanges: 0, completedSessions: 0 }
    );
  }, [chartData]);

  return (
    <section
      aria-label="Platform Growth Chart"
      className={`bg-white border border-stone-200/80 rounded-2xl p-5 sm:p-6 shadow-sm ${className}`}
    >
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-stone-100">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1B3D36]/10 text-[#1B3D36] flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#1B3D36] font-['Plus_Jakarta_Sans']">
              Platform Growth & Activity
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Daily registrations, exchanges, and completed sessions ({activeRange} UTC window)
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Growth date range"
          className="inline-flex items-center p-1 rounded-xl bg-[#FAF6EF] border border-stone-200/80 self-start sm:self-auto"
        >
          {TIME_RANGES.map((item) => {
            const active = activeRange === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => handleSelectRange(item.value)}
                aria-pressed={active}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 ${
                  active
                    ? 'bg-[#1B3D36] text-white shadow-sm'
                    : 'text-stone-600 hover:text-[#1B3D36]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Period Summary + Interactive Series Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 mt-4 mb-3">
        <div className="flex flex-wrap items-center gap-2">
          {SERIES_CONFIG.map((series) => {
            const enabled = visibleSeries[series.key];
            return (
              <button
                key={series.key}
                type="button"
                onClick={() => toggleSeries(series.key)}
                aria-pressed={enabled}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all duration-150 ${
                  enabled
                    ? 'bg-white border-stone-200 text-stone-900 shadow-xs'
                    : 'bg-stone-50 border-stone-100 text-stone-400 opacity-70'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: enabled ? series.color : '#CBD5E1' }}
                />
                <span>{series.label}</span>
                <span className="text-[11px] font-bold text-[#1B3D36] tabular-nums">
                  ({totals[series.key].toLocaleString('en-US')})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chart / Skeleton / Error / Empty Body */}
      {loading ? (
        <div
          aria-label="Loading platform growth chart"
          className="h-[290px] w-full rounded-xl bg-[#FAF6EF] border border-stone-100 animate-pulse p-5 flex flex-col justify-end gap-3"
        >
          <div className="flex items-end gap-2.5 h-44">
            <div className="flex-1 h-16 rounded-t bg-stone-200/70" />
            <div className="flex-1 h-28 rounded-t bg-stone-200/70" />
            <div className="flex-1 h-24 rounded-t bg-stone-200/70" />
            <div className="flex-1 h-36 rounded-t bg-stone-200/70" />
            <div className="flex-1 h-32 rounded-t bg-stone-200/70" />
            <div className="flex-1 h-40 rounded-t bg-stone-200/70" />
          </div>
          <div className="h-3 w-full rounded bg-stone-200/60" />
        </div>
      ) : error ? (
        <div
          aria-label="Growth chart error state"
          className="h-[290px] w-full rounded-xl bg-rose-50/50 border border-rose-200 p-6 flex flex-col items-center justify-center text-center"
        >
          <AlertCircle className="w-8 h-8 text-rose-600 mb-2" />
          <p className="text-sm font-bold text-stone-900">Unable to load growth chart data</p>
          <p className="text-xs text-stone-600 mt-1 max-w-md">{error}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#1B3D36] text-white hover:bg-[#142e29] transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          )}
        </div>
      ) : !hasData ? (
        <div
          aria-label="Empty growth chart state"
          className="h-[290px] w-full rounded-xl bg-[#FAF6EF] border border-stone-200/70 p-6 flex flex-col items-center justify-center text-center"
        >
          <BarChart3 className="w-8 h-8 text-[#1B3D36]/70 mb-2" />
          <p className="text-sm font-bold text-stone-900">
            No registrations or activity in the last {activeRange}
          </p>
          <p className="text-xs text-stone-500 mt-1 max-w-md">
            Try switching to a wider date window (30 Days or 90 Days) or refresh once new activity is recorded.
          </p>
        </div>
      ) : (
        <div className="h-[290px] w-full min-w-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 16, left: -12, bottom: 4 }}
            >
              <defs>
                {SERIES_CONFIG.map((series) => (
                  <linearGradient
                    key={series.gradientId}
                    id={series.gradientId}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor={series.color} stopOpacity={0.18} />
                    <stop offset="95%" stopColor={series.color} stopOpacity={0.0} />
                  </linearGradient>
                ))}
              </defs>

              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E7E5E4" />

              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#78716C', fontSize: 11, fontWeight: 500 }}
                dy={8}
                minTickGap={20}
              />

              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#78716C', fontSize: 11, fontWeight: 500 }}
                width={42}
              />

              <Tooltip content={<AnalyticsTooltip />} />

              {SERIES_CONFIG.map((series) =>
                visibleSeries[series.key] ? (
                  <Area
                    key={series.key}
                    type="monotone"
                    dataKey={series.key}
                    name={series.label}
                    stroke={series.color}
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill={`url(#${series.gradientId})`}
                    isAnimationActive
                    animationDuration={450}
                    dot={false}
                    activeDot={{ r: 4.5, strokeWidth: 2, stroke: '#FFFFFF' }}
                  />
                ) : null
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};

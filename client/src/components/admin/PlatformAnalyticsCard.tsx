import React, { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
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
  date: string;
  newUsers: number;
  exchanges: number;
  completedSessions: number;
}

export interface PlatformAnalyticsCardProps {
  /** Optional custom trend data keyed by time range ('7D' | '30D' | '90D'). */
  dataByRange?: Partial<Record<AnalyticsTimeRange, PlatformTrendPoint[]>>;
  /** Initial selected time range (defaults to '30D'). */
  defaultRange?: AnalyticsTimeRange;
  /** Optional callback fired when user switches time range. */
  onRangeChange?: (range: AnalyticsTimeRange) => void;
  /** Loading state skeleton. */
  loading?: boolean;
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
    label: 'New Users',
    color: '#0F172A',
    gradientId: 'platformAnalyticsNewUsers',
  },
  {
    key: 'exchanges',
    label: 'Exchanges',
    color: '#D9822B',
    gradientId: 'platformAnalyticsExchanges',
  },
  {
    key: 'completedSessions',
    label: 'Completed Sessions',
    color: '#6366F1',
    gradientId: 'platformAnalyticsSessions',
  },
];

const TIME_RANGES: AnalyticsTimeRange[] = ['7D', '30D', '90D'];
const Y_AXIS_TICKS = [0, 100, 200, 300, 400, 500];

const DEFAULT_TREND_DATA: Record<AnalyticsTimeRange, PlatformTrendPoint[]> = {
  '7D': [
    { date: 'Dec 1', newUsers: 215, exchanges: 318, completedSessions: 142 },
    { date: 'Dec 2', newUsers: 242, exchanges: 344, completedSessions: 165 },
    { date: 'Dec 3', newUsers: 230, exchanges: 332, completedSessions: 158 },
    { date: 'Dec 4', newUsers: 268, exchanges: 376, completedSessions: 184 },
    { date: 'Dec 5', newUsers: 294, exchanges: 412, completedSessions: 205 },
    { date: 'Dec 6', newUsers: 282, exchanges: 398, completedSessions: 196 },
    { date: 'Dec 7', newUsers: 318, exchanges: 446, completedSessions: 224 },
  ],
  '30D': [
    { date: 'Nov 7', newUsers: 138, exchanges: 205, completedSessions: 92 },
    { date: 'Nov 10', newUsers: 154, exchanges: 224, completedSessions: 104 },
    { date: 'Nov 13', newUsers: 149, exchanges: 218, completedSessions: 99 },
    { date: 'Nov 16', newUsers: 176, exchanges: 256, completedSessions: 118 },
    { date: 'Nov 19', newUsers: 198, exchanges: 288, completedSessions: 136 },
    { date: 'Nov 22', newUsers: 192, exchanges: 279, completedSessions: 129 },
    { date: 'Nov 25', newUsers: 226, exchanges: 325, completedSessions: 152 },
    { date: 'Nov 28', newUsers: 248, exchanges: 356, completedSessions: 168 },
    { date: 'Dec 1', newUsers: 239, exchanges: 342, completedSessions: 161 },
    { date: 'Dec 4', newUsers: 278, exchanges: 396, completedSessions: 192 },
    { date: 'Dec 7', newUsers: 318, exchanges: 446, completedSessions: 224 },
  ],
  '90D': [
    { date: 'Sep 9', newUsers: 84, exchanges: 128, completedSessions: 56 },
    { date: 'Sep 19', newUsers: 102, exchanges: 152, completedSessions: 68 },
    { date: 'Sep 29', newUsers: 118, exchanges: 176, completedSessions: 79 },
    { date: 'Oct 9', newUsers: 135, exchanges: 204, completedSessions: 91 },
    { date: 'Oct 19', newUsers: 158, exchanges: 236, completedSessions: 108 },
    { date: 'Oct 29', newUsers: 174, exchanges: 262, completedSessions: 121 },
    { date: 'Nov 8', newUsers: 196, exchanges: 294, completedSessions: 138 },
    { date: 'Nov 18', newUsers: 232, exchanges: 340, completedSessions: 162 },
    { date: 'Nov 28', newUsers: 268, exchanges: 388, completedSessions: 186 },
    { date: 'Dec 7', newUsers: 318, exchanges: 446, completedSessions: 224 },
  ],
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
    <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-lg px-3.5 py-2.5 min-w-[180px]">
      <p className="text-[11px] font-bold text-[#0F172A] mb-2 pb-1.5 border-b border-slate-100">
        {label}
      </p>
      <div className="space-y-1.5">
        {payload.map((entry) => (
          <div
            key={String(entry.dataKey)}
            className="flex items-center justify-between gap-4 text-xs"
          >
            <span className="flex items-center gap-2 text-slate-600 font-medium">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-bold text-[#0F172A] tabular-nums">
              {typeof entry.value === 'number' ? entry.value.toLocaleString('en-US') : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const PlatformAnalyticsCard: React.FC<PlatformAnalyticsCardProps> = ({
  dataByRange,
  defaultRange = '30D',
  onRangeChange,
  loading = false,
  className = '',
}) => {
  const [range, setRange] = useState<AnalyticsTimeRange>(defaultRange);
  const [visibleSeries, setVisibleSeries] = useState<Record<SeriesKey, boolean>>({
    newUsers: true,
    exchanges: true,
    completedSessions: true,
  });

  const chartData = useMemo(() => {
    const custom = dataByRange?.[range];
    if (custom && custom.length > 0) return custom;
    return DEFAULT_TREND_DATA[range];
  }, [dataByRange, range]);

  const handleSelectRange = (nextRange: AnalyticsTimeRange) => {
    setRange(nextRange);
    onRangeChange?.(nextRange);
  };

  const handleToggleSeries = (key: SeriesKey) => {
    setVisibleSeries((prev) => {
      const activeCount = Object.values(prev).filter(Boolean).length;
      if (prev[key] && activeCount <= 1) {
        return prev;
      }
      return { ...prev, [key]: !prev[key] };
    });
  };

  return (
    <section
      aria-label="Platform Analytics"
      className={`bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6 flex flex-col ${className}`}
    >
      {/* Card Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#D9822B] flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#0F172A] leading-tight font-['Plus_Jakarta_Sans']">
              Platform Analytics
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              User growth, skill exchanges, and completed sessions over time
            </p>
          </div>
        </div>

        {/* Time-Range Selector */}
        <div
          role="group"
          aria-label="Analytics time range"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] self-start sm:self-auto"
        >
          {TIME_RANGES.map((option) => {
            const isActive = range === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => handleSelectRange(option)}
                aria-pressed={isActive}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 ${
                  isActive
                    ? 'bg-[#FEF3C7] text-[#D9822B] shadow-2xs border border-[#D9822B]/30 font-bold'
                    : 'text-slate-600 hover:text-[#0F172A] hover:bg-white/80 border border-transparent'
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>
      </div>

      {/* Multi-Series Trend Line Chart */}
      {loading ? (
        <div
          aria-label="Loading platform analytics chart"
          className="h-64 sm:h-72 w-full rounded-xl bg-slate-50 border border-[#E2E8F0] animate-pulse flex items-center justify-center text-xs text-slate-400"
        >
          Loading chart data...
        </div>
      ) : (
        <div className="h-64 sm:h-72 w-full min-w-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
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
                    <stop offset="95%" stopColor={series.color} stopOpacity={0.01} />
                  </linearGradient>
                ))}
              </defs>

              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#E2E8F0"
              />
              <XAxis
                dataKey="date"
                stroke="#94A3B8"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#E2E8F0' }}
                dy={6}
              />
              <YAxis
                domain={[0, 500]}
                ticks={Y_AXIS_TICKS}
                stroke="#94A3B8"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                width={42}
              />
              <Tooltip content={<AnalyticsTooltip />} />

              {SERIES_CONFIG.map(
                (series) =>
                  visibleSeries[series.key] && (
                    <Area
                      key={series.key}
                      type="monotone"
                      dataKey={series.key}
                      name={series.label}
                      stroke={series.color}
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill={`url(#${series.gradientId})`}
                      dot={false}
                      activeDot={{ r: 5, strokeWidth: 2, stroke: '#FFFFFF' }}
                    />
                  )
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Centered Interactive Bottom Legend */}
      <div className="mt-4 pt-3.5 border-t border-[#E2E8F0]/80 flex flex-wrap items-center justify-center gap-3 sm:gap-6">
        {SERIES_CONFIG.map((series) => {
          const isVisible = visibleSeries[series.key];
          return (
            <button
              key={series.key}
              type="button"
              onClick={() => handleToggleSeries(series.key)}
              aria-pressed={isVisible}
              title={isVisible ? `Hide ${series.label}` : `Show ${series.label}`}
              className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${
                isVisible
                  ? 'text-[#0F172A] hover:bg-slate-100'
                  : 'text-slate-400 line-through opacity-60 hover:opacity-90'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: series.color }}
              />
              <span>{series.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

import React, { useState } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

export interface SkillCategorySlice {
  name: string;
  percentage: number;
  count: number;
  color: string;
}

export interface SkillCategoriesDonutCardProps {
  /** Category slices; defaults to the 5 SkillSwap exchange categories. */
  categories?: SkillCategorySlice[];
  /** Total exchanges displayed in the donut center; defaults to sum or 7,421. */
  totalExchanges?: number;
  /** Loading skeleton toggle. */
  loading?: boolean;
  /** Optional wrapper classes. */
  className?: string;
}

const DEFAULT_CATEGORIES: SkillCategorySlice[] = [
  { name: 'Technology', percentage: 32, count: 2375, color: '#0F172A' },
  { name: 'Business', percentage: 18, count: 1336, color: '#D9822B' },
  { name: 'Design', percentage: 14, count: 1039, color: '#7C3AED' },
  { name: 'Language', percentage: 12, count: 890, color: '#0D9488' },
  { name: 'Other', percentage: 24, count: 1781, color: '#CBD5E1' },
];

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: SkillCategorySlice;
  }>;
}

const CategoryTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  const item = active && payload && payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-lg px-3.5 py-2.5 min-w-[165px]">
      <div className="flex items-center gap-2 mb-1">
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: item.color }}
        />
        <span className="text-xs font-bold text-[#0F172A]">{item.name}</span>
      </div>
      <div className="flex items-center justify-between gap-3 text-xs text-slate-600">
        <span>Share</span>
        <span className="font-bold text-[#0F172A] tabular-nums">{item.percentage}%</span>
      </div>
      <div className="flex items-center justify-between gap-3 text-xs text-slate-600 mt-0.5">
        <span>Exchanges</span>
        <span className="font-bold text-[#0F172A] tabular-nums">
          {item.count.toLocaleString('en-US')}
        </span>
      </div>
    </div>
  );
};

export const SkillCategoriesDonutCard: React.FC<SkillCategoriesDonutCardProps> = ({
  categories = DEFAULT_CATEGORIES,
  totalExchanges,
  loading = false,
  className = '',
}) => {
  const [hoveredName, setHoveredName] = useState<string | null>(null);

  const resolvedTotal =
    typeof totalExchanges === 'number'
      ? totalExchanges
      : categories.reduce((sum, c) => sum + c.count, 0) || 7421;

  if (loading) {
    return (
      <section
        aria-label="Loading skill categories chart"
        className={`bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6 flex flex-col justify-between ${className}`}
      >
        <div className="h-5 w-36 rounded bg-slate-200/80 animate-pulse mb-6" />
        <div className="flex flex-col sm:flex-row items-center gap-6 animate-pulse my-auto">
          <div className="w-44 h-44 rounded-full border-[18px] border-slate-100 shrink-0" />
          <div className="flex-1 w-full space-y-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center justify-between gap-3">
                <div className="h-3.5 w-24 rounded bg-slate-100" />
                <div className="h-3.5 w-8 rounded bg-slate-200/80" />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Skill Categories"
      className={`bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6 flex flex-col justify-between ${className}`}
    >
      {/* Header */}
      <div className="mb-4">
        <h3 className="text-base sm:text-lg font-bold text-[#0F172A] leading-tight font-['Plus_Jakarta_Sans']">
          Skill Categories
        </h3>
      </div>

      {/* Donut Chart + Right-Side Breakdown Legend */}
      <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-4 xl:gap-6 my-auto">
        {/* Donut Chart Visualization */}
        <div className="relative w-44 h-44 sm:w-44 sm:h-44 xl:w-48 xl:h-48 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={categories}
                dataKey="count"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={78}
                paddingAngle={4}
                cornerRadius={6}
                startAngle={90}
                endAngle={-270}
                stroke="none"
                onMouseEnter={(_, index) => {
                  const slice = categories[index];
                  if (slice) setHoveredName(slice.name);
                }}
                onMouseLeave={() => setHoveredName(null)}
              >
                {categories.map((entry) => {
                  const isDimmed = hoveredName !== null && hoveredName !== entry.name;
                  return (
                    <Cell
                      key={entry.name}
                      fill={entry.color}
                      opacity={isDimmed ? 0.45 : 1}
                      style={{ transition: 'opacity 150ms ease' }}
                    />
                  );
                })}
              </Pie>
              <Tooltip content={<CategoryTooltip />} />
            </PieChart>
          </ResponsiveContainer>

          {/* Center Callout */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
            <span className="text-xl sm:text-2xl font-extrabold text-[#0F172A] tracking-tight tabular-nums leading-none font-['Plus_Jakarta_Sans']">
              {resolvedTotal.toLocaleString('en-US')}
            </span>
            <span className="text-[11px] font-medium text-slate-500 mt-1">
              Exchanges
            </span>
          </div>
        </div>

        {/* Right-Side Breakdown Legend */}
        <ul className="flex-1 w-full space-y-2.5" aria-label="Skill category breakdown">
          {categories.map((item) => {
            const isHighlighted = hoveredName === item.name;
            return (
              <li
                key={item.name}
                onMouseEnter={() => setHoveredName(item.name)}
                onMouseLeave={() => setHoveredName(null)}
                className={`flex items-center justify-between gap-3 px-2 py-1 rounded-lg transition-colors cursor-default ${
                  isHighlighted ? 'bg-slate-50' : ''
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-xs font-medium text-slate-700 truncate">
                    {item.name}
                  </span>
                </span>
                <span className="text-xs font-bold text-[#0F172A] tabular-nums shrink-0">
                  {item.percentage}%
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
};

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Coins,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Card } from '../../../components/common/Card';
import { Button } from '../../../components/common/Button';
import { Badge } from '../../../components/common/Badge';
import { SkeletonRow } from '../../../components/common/Skeleton';
import { EmptyState } from '../../../components/common/EmptyState';
import { api } from '../../../services/api';
import { ICreditTransaction } from '../../../types';

interface LearnerStatsSummary {
  totalLearningHours: number;
  completedSessions: number;
  creditsAvailable: number;
}

interface CreditBalanceSummary {
  balance: number;
  totalEarned: number;
  totalSpent: number;
  transactions: ICreditTransaction[];
}

interface ChartPoint {
  date: string;
  earned: number;
  spent: number;
  balance: number;
}

export const LearningProgressChart: React.FC = () => {
  const [learnerStats, setLearnerStats] = useState<LearnerStatsSummary | null>(null);
  const [creditData, setCreditData] = useState<CreditBalanceSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProgressData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [analyticsRes, creditsRes] = await Promise.all([
        api.get('/analytics/learner'),
        api.get('/credits/balance'),
      ]);

      if (!creditsRes.data?.success) {
        setError(creditsRes.data?.message || 'Unable to load credit history.');
        return;
      }

      if (analyticsRes.data?.success && analyticsRes.data.stats) {
        setLearnerStats(analyticsRes.data.stats);
      }

      setCreditData({
        balance: creditsRes.data.balance ?? 0,
        totalEarned: creditsRes.data.totalEarned ?? 0,
        totalSpent: creditsRes.data.totalSpent ?? 0,
        transactions: creditsRes.data.transactions || [],
      });
    } catch (err: any) {
      setError(err?.message || 'Unable to load learning progress and credit metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProgressData();
  }, [fetchProgressData]);

  const chartSeries: ChartPoint[] = useMemo(() => {
    const txs = creditData?.transactions || [];
    if (txs.length === 0) return [];

    const chronological = [...txs].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

    const byDate = new Map<string, { earned: number; spent: number }>();
    for (const tx of chronological) {
      const label = new Date(tx.createdAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
      const current = byDate.get(label) || { earned: 0, spent: 0 };
      if (tx.type === 'spent') {
        current.spent += tx.amount;
      } else {
        current.earned += tx.amount;
      }
      byDate.set(label, current);
    }

    let runningBalance = 0;
    const points: ChartPoint[] = [];
    for (const [date, totals] of byDate.entries()) {
      runningBalance += totals.earned - totals.spent;
      points.push({
        date,
        earned: totals.earned,
        spent: totals.spent,
        balance: Math.max(0, runningBalance),
      });
    }
    return points;
  }, [creditData]);

  return (
    <Card>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100">
        <div>
          <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-forest-700" /> Learning Progress & Credit Activity
          </h3>
          <p className="text-xs text-stone-500">
            Session hours completed alongside your learning credit balance history
          </p>
        </div>

        <Link to="/credits">
          <Button variant="ghost" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
            Full Ledger
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="mt-4 space-y-3">
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : error ? (
        <div className="mt-4 p-5 rounded-xl bg-rose-50/80 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-rose-800">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-xs font-bold">Could not load progress chart</p>
              <p className="text-[11px] text-rose-700 mt-0.5">{error}</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchProgressData}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Retry
          </Button>
        </div>
      ) : (
        <div className="mt-4 space-y-5">
          {/* Summary Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-forest-50/60 border border-forest-100">
              <div className="text-[10px] font-bold uppercase tracking-wide text-forest-700">
                Completed Sessions
              </div>
              <div className="text-lg font-extrabold text-stone-900 mt-0.5">
                {learnerStats?.completedSessions ?? 0}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-100">
              <div className="text-[10px] font-bold uppercase tracking-wide text-sky-700">
                Learning Hours
              </div>
              <div className="text-lg font-extrabold text-stone-900 mt-0.5">
                {learnerStats?.totalLearningHours ?? 0}h
              </div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100">
              <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                Credits Earned
              </div>
              <div className="text-lg font-extrabold text-stone-900 mt-0.5">
                +{creditData?.totalEarned ?? 0}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-orange-50/70 border border-orange-100">
              <div className="text-[10px] font-bold uppercase tracking-wide text-action">
                Current Balance
              </div>
              <div className="text-lg font-extrabold text-stone-900 mt-0.5 flex items-center gap-1">
                <Coins className="w-4 h-4 text-action" />
                {creditData?.balance ?? 0}
              </div>
            </div>
          </div>

          {chartSeries.length === 0 ? (
            <EmptyState
              title="No Credit Activity Yet"
              description="Complete sessions or submit peer reviews to track your credit growth over time."
            />
          ) : (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-stone-600">
                  Cumulative Balance & Daily Credits
                </span>
                <div className="flex items-center gap-3 text-[11px] font-semibold">
                  <Badge variant="forest" size="sm">
                    Balance
                  </Badge>
                  <Badge variant="orange" size="sm">
                    Earned
                  </Badge>
                </div>
              </div>

              <div className="h-56 w-full min-w-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartSeries} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E7E5E4" />
                    <XAxis dataKey="date" stroke="#78716C" fontSize={11} tickLine={false} />
                    <YAxis stroke="#78716C" fontSize={11} tickLine={false} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="balance"
                      name="Balance"
                      stroke="#0F4C3A"
                      strokeWidth={2}
                      fill="#0F4C3A"
                      fillOpacity={0.14}
                    />
                    <Area
                      type="monotone"
                      dataKey="earned"
                      name="Earned"
                      stroke="#FF6B00"
                      strokeWidth={2}
                      fill="#FF6B00"
                      fillOpacity={0.14}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
};

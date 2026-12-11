import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeftRight, ArrowRight, RefreshCw } from 'lucide-react';
import { Card } from '../../../components/common/Card';
import { Button } from '../../../components/common/Button';
import { Badge } from '../../../components/common/Badge';
import { Avatar } from '../../../components/common/Avatar';
import { SkeletonRow } from '../../../components/common/Skeleton';
import { EmptyState } from '../../../components/common/EmptyState';
import { useAuth } from '../../../context/AuthContext';
import { api } from '../../../services/api';
import { IExchangeRequest } from '../../../types';

type ExchangeFilter = 'all' | 'pending' | 'accepted' | 'rejected';

const STATUS_BADGE_VARIANT: Record<
  IExchangeRequest['status'],
  'amber' | 'emerald' | 'rose' | 'forest' | 'stone'
> = {
  pending: 'amber',
  accepted: 'emerald',
  rejected: 'rose',
  completed: 'forest',
  cancelled: 'stone',
};

export const LearnerExchangesCard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [exchanges, setExchanges] = useState<IExchangeRequest[]>([]);
  const [filter, setFilter] = useState<ExchangeFilter>('all');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchExchanges = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/exchanges');
      if (res.data?.success) {
        const list: IExchangeRequest[] = Array.isArray(res.data.exchanges)
          ? res.data.exchanges
          : [];
        setExchanges(list);
      } else {
        setError(res.data?.message || 'Unable to load exchange requests.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load exchange requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchExchanges();
  }, [fetchExchanges]);

  const counts = useMemo(() => {
    return {
      all: exchanges.length,
      pending: exchanges.filter((ex) => ex.status === 'pending').length,
      accepted: exchanges.filter((ex) => ex.status === 'accepted').length,
      rejected: exchanges.filter((ex) => ex.status === 'rejected').length,
    };
  }, [exchanges]);

  const filteredExchanges = useMemo(() => {
    const list =
      filter === 'all' ? exchanges : exchanges.filter((ex) => ex.status === filter);
    return list.slice(0, 4);
  }, [exchanges, filter]);

  const filterTabs: { key: ExchangeFilter; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: counts.all },
    { key: 'pending', label: 'Pending', count: counts.pending },
    { key: 'accepted', label: 'Accepted', count: counts.accepted },
    { key: 'rejected', label: 'Rejected', count: counts.rejected },
  ];

  return (
    <Card>
      <div className="flex items-center justify-between pb-3 border-b border-stone-100 gap-3">
        <div>
          <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-forest-700" />
            My Exchanges & Request Tracking
          </h3>
          <p className="text-xs text-stone-500">
            Track pending proposals and active peer skill swaps
          </p>
        </div>
        <Link to="/exchange-requests">
          <Button variant="ghost" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
            View All ({counts.all})
          </Button>
        </Link>
      </div>

      {/* Request Tracking Filter Pills */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {filterTabs.map((tab) => {
          const isActive = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                isActive
                  ? 'bg-forest-700 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          );
        })}
      </div>

      <div className="mt-4 space-y-3">
        {loading ? (
          <SkeletonRow />
        ) : error ? (
          <div className="p-4 rounded-xl bg-rose-50/80 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2 text-rose-800">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-bold">Could not load exchanges</p>
                <p className="text-[11px] text-rose-700 mt-0.5">{error}</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchExchanges}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Retry
            </Button>
          </div>
        ) : filteredExchanges.length === 0 ? (
          <EmptyState
            title={filter === 'all' ? 'No Exchange Requests Yet' : `No ${filter} Requests`}
            description="Browse recommended mentors to send a skill exchange request."
            action={{
              label: 'Find Mentors',
              onClick: () => navigate('/matches'),
            }}
            className="py-6"
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredExchanges.map((ex) => {
              const isSender = ex.sender?._id === user?._id;
              const partner = isSender ? ex.receiver : ex.sender;
              return (
                <Link
                  key={ex._id}
                  to="/exchange-requests"
                  className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/80 hover:bg-white hover:border-forest-600/50 transition-all flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar
                        src={partner?.avatar}
                        name={partner?.name || 'Partner'}
                        size="xs"
                      />
                      <span className="text-xs font-bold text-stone-900 truncate">
                        {partner?.name || 'Swap Partner'}
                      </span>
                    </div>
                    <Badge variant={STATUS_BADGE_VARIANT[ex.status]} size="sm">
                      {ex.status.charAt(0).toUpperCase() + ex.status.slice(1)}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-stone-600 truncate">
                    <span className="font-semibold text-forest-700">{ex.skillOffered}</span>
                    {' ⇄ '}
                    <span className="font-semibold text-action">{ex.skillWanted}</span>
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
};

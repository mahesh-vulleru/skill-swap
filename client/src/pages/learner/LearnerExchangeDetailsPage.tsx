import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  XCircle,
  Calendar,
  MessageSquare,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { Header } from '../../components/layout/Header';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Avatar } from '../../components/common/Avatar';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { SkeletonRow } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';
import { IExchangeRequest } from '../../types';

export const LearnerExchangeDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const toast = useToast();

  const [exchange, setExchange] = useState<IExchangeRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const loadExchange = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/exchanges');
      if (res.data?.success && Array.isArray(res.data.exchanges)) {
        const found = (res.data.exchanges as IExchangeRequest[]).find((e) => e._id === id);
        if (!found) {
          setError('Exchange request not found.');
        } else {
          setExchange(found);
        }
      } else {
        setError('Unable to load exchange details.');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Unable to load exchange details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadExchange();
  }, [loadExchange]);

  const handleStatusUpdate = async (status: 'accepted' | 'rejected' | 'cancelled') => {
    if (!exchange) return;
    setUpdating(true);
    try {
      const res = await api.put(`/exchanges/${exchange._id}`, { status });
      if (res.data?.success) {
        toast.success(`Exchange request marked as ${status}.`, 'Updated');
        setExchange({ ...exchange, status });
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update exchange status.');
    } finally {
      setUpdating(false);
    }
  };

  const isReceiver = exchange?.receiver?._id === user?._id;
  const isSender = exchange?.sender?._id === user?._id;
  const partner = isSender ? exchange?.receiver : exchange?.sender;

  return (
    <div className="min-h-screen bg-[#FAF6EF] flex flex-col">
      <Header
        title="Exchange Request Details"
        subtitle="Inspect skill swap terms, status tracking, and take action"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto w-full space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Breadcrumbs
            items={[
              { label: 'Exchange Requests', href: '/exchange-requests' },
              { label: 'Details' },
            ]}
          />
          <Link to="/exchange-requests">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}>
              Back to Requests
            </Button>
          </Link>
        </div>

        {loading ? (
          <Card className="p-6 bg-white space-y-3"><SkeletonRow /><SkeletonRow /></Card>
        ) : error || !exchange ? (
          <Card className="p-6 bg-white text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
            <p className="text-sm font-bold text-stone-900">{error || 'Exchange request not found.'}</p>
            <Button size="sm" variant="outline" onClick={() => void loadExchange()} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
              Retry
            </Button>
          </Card>
        ) : (
          <Card className="p-6 bg-white space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-100">
              <div className="flex items-center gap-3">
                <Avatar src={partner?.avatar} name={partner?.name || 'Partner'} size="md" />
                <div>
                  <p className="text-sm font-bold text-stone-900">{partner?.name || 'Partner'}</p>
                  <p className="text-xs text-stone-500">
                    {isSender ? 'Outgoing Request' : 'Incoming Request'}
                  </p>
                </div>
              </div>
              <Badge
                variant={
                  exchange.status === 'accepted' || exchange.status === 'completed'
                    ? 'forest'
                    : exchange.status === 'pending'
                      ? 'amber'
                      : 'rose'
                }
                size="sm"
              >
                {exchange.status.toUpperCase()}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#FAF6EF] border border-stone-200/70">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">Skill Offered</p>
                <p className="text-sm font-bold text-stone-900 mt-1 flex items-center gap-2">
                  <ArrowLeftRight className="w-4 h-4 text-orange-600" />
                  {exchange.skillOffered}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#FAF6EF] border border-stone-200/70">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">Skill Wanted</p>
                <p className="text-sm font-bold text-stone-900 mt-1">{exchange.skillWanted}</p>
              </div>
            </div>

            {exchange.message && (
              <div className="p-4 rounded-xl bg-stone-50 border border-stone-200/70">
                <p className="text-xs font-semibold text-stone-500 mb-1">Message</p>
                <p className="text-sm text-stone-700">{exchange.message}</p>
              </div>
            )}

            <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {exchange.status === 'pending' && isReceiver && (
                  <>
                    <Button
                      size="sm"
                      variant="primary"
                      isLoading={updating}
                      leftIcon={<CheckCircle2 className="w-4 h-4" />}
                      onClick={() => void handleStatusUpdate('accepted')}
                    >
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={updating}
                      leftIcon={<XCircle className="w-4 h-4" />}
                      onClick={() => void handleStatusUpdate('rejected')}
                    >
                      Reject
                    </Button>
                  </>
                )}
                {exchange.status === 'pending' && isSender && (
                  <Button
                    size="sm"
                    variant="outline"
                    isLoading={updating}
                    leftIcon={<XCircle className="w-4 h-4" />}
                    onClick={() => void handleStatusUpdate('cancelled')}
                  >
                    Cancel Request
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {exchange.status === 'accepted' && (
                  <Link to="/schedule-session">
                    <Button size="sm" variant="primary" leftIcon={<Calendar className="w-4 h-4" />}>
                      Schedule Session
                    </Button>
                  </Link>
                )}
                {partner?._id && (
                  <Link to={`/chat?partnerId=${partner._id}`}>
                    <Button size="sm" variant="outline" leftIcon={<MessageSquare className="w-4 h-4" />}>
                      Message
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  CalendarCheck,
  CheckCheck,
  Coins,
  MessageSquare,
  RefreshCw,
  ArrowLeftRight,
  Star,
} from 'lucide-react';
import { Card } from '../../../components/common/Card';
import { Button } from '../../../components/common/Button';
import { Badge } from '../../../components/common/Badge';
import { SkeletonRow } from '../../../components/common/Skeleton';
import { EmptyState } from '../../../components/common/EmptyState';
import { api } from '../../../services/api';
import { INotification } from '../../../types';

const NOTIFICATION_ICONS: Record<INotification['type'], React.ReactNode> = {
  exchange_request: <ArrowLeftRight className="w-4 h-4 text-forest-700" />,
  session_scheduled: <CalendarCheck className="w-4 h-4 text-sky-700" />,
  session_completed: <CheckCheck className="w-4 h-4 text-emerald-700" />,
  message_received: <MessageSquare className="w-4 h-4 text-emerald-700" />,
  review_received: <Star className="w-4 h-4 text-amber-500" />,
  credits_awarded: <Coins className="w-4 h-4 text-action" />,
  system_broadcast: <Bell className="w-4 h-4 text-[#D9822B]" />,
};

export const LearnerNotificationsCard: React.FC = () => {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<INotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [markingAll, setMarkingAll] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/notifications');
      if (res.data?.success) {
        const list: INotification[] = Array.isArray(res.data.notifications)
          ? res.data.notifications
          : [];
        const unread =
          typeof res.data.unreadCount === 'number'
            ? res.data.unreadCount
            : list.filter((n) => !n.read).length;
        setNotifications(list.slice(0, 5));
        setUnreadCount(unread);
      } else {
        setError(res.data?.message || 'Unable to load notifications.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkAllRead = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      const res = await api.put('/notifications/all/read');
      if (res.data?.success) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        setUnreadCount(0);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to mark notifications as read.');
    } finally {
      setMarkingAll(false);
    }
  };

  const handleNotificationClick = async (item: INotification) => {
    if (!item.read) {
      try {
        await api.put(`/notifications/${item._id}/read`);
        setNotifications((prev) =>
          prev.map((n) => (n._id === item._id ? { ...n, read: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch {
        // Navigate cleanly even if background mark-read fails
      }
    }
    if (item.link) {
      navigate(item.link);
    }
  };

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-100">
        <div className="flex items-center gap-2.5">
          <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Bell className="w-4 h-4 text-action" />
            Notifications & Activity
          </h3>
          {unreadCount > 0 && (
            <Badge variant="orange" size="sm">
              {unreadCount} unread
            </Badge>
          )}
        </div>

        <Button
          variant="ghost"
          size="sm"
          disabled={unreadCount === 0 || markingAll}
          isLoading={markingAll}
          onClick={handleMarkAllRead}
          leftIcon={<CheckCheck className="w-3.5 h-3.5" />}
        >
          Mark all as read
        </Button>
      </div>

      <div className="mt-4 space-y-2.5">
        {loading ? (
          <SkeletonRow />
        ) : error ? (
          <div className="p-4 rounded-xl bg-rose-50/80 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2 text-rose-800">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-bold">Could not load notifications</p>
                <p className="text-[11px] text-rose-700 mt-0.5">{error}</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchNotifications}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Retry
            </Button>
          </div>
        ) : notifications.length === 0 ? (
          <EmptyState
            title="All Caught Up"
            description="Notifications for new mentor matches, session reminders, exchange approvals, and credits will appear here."
            className="py-6"
          />
        ) : (
          notifications.map((item) => (
            <button
              key={item._id}
              type="button"
              onClick={() => handleNotificationClick(item)}
              className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                item.read
                  ? 'bg-stone-50/70 border-stone-200/70 hover:bg-white'
                  : 'bg-orange-50/40 border-orange-200/70 hover:bg-orange-50/70'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-white border border-stone-200/80 flex items-center justify-center flex-shrink-0 mt-0.5">
                  {NOTIFICATION_ICONS[item.type] || <Bell className="w-4 h-4 text-stone-500" />}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {!item.read && (
                      <span className="w-2 h-2 rounded-full bg-action flex-shrink-0" aria-label="Unread" />
                    )}
                    <h4 className="text-xs font-bold text-stone-900 truncate">{item.title}</h4>
                  </div>
                  <p className="text-[11px] text-stone-600 mt-0.5 line-clamp-2">{item.message}</p>
                </div>
              </div>
              <span className="text-[10px] font-medium text-stone-400 flex-shrink-0">
                {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : ''}
              </span>
            </button>
          ))
        )}
      </div>
    </Card>
  );
};

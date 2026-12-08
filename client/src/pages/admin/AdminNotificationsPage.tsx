import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, ShieldAlert, Clock } from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { EmptyState } from '../../components/common/EmptyState';
import { api } from '../../services/api';
import { INotification } from '../../types';
import { useToast } from '../../context/ToastContext';

export const AdminNotificationsPage: React.FC = () => {
  const [notifications, setNotifications] = useState<INotification[]>([]);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  useEffect(() => {
    api
      .get('/notifications')
      .then((res) => {
        if (res.data?.success) {
          setNotifications(res.data.notifications || []);
        }
      })
      .catch(() => {
        // Keep graceful empty state if unavailable
      })
      .finally(() => setLoading(false));
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/all/read');
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      toast.success('All admin notifications marked as read.');
    } catch {
      toast.error('Failed to update notification status.');
    }
  };

  return (
    <div className="min-h-screen bg-cream-100 flex flex-col">
      <AdminHeader
        title="Admin Notifications"
        subtitle="System alerts, moderation escalations, and platform activity notices"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto w-full space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Breadcrumbs
            items={[
              { label: 'Administration', href: '/admin' },
              { label: 'Notifications' },
            ]}
          />
          {notifications.some((n) => !n.read) && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<CheckCheck className="w-4 h-4" />}
              onClick={handleMarkAllRead}
            >
              Mark All Read
            </Button>
          )}
        </div>

        <Card className="divide-y divide-stone-100">
          {loading ? (
            <div className="p-8 text-center text-xs text-stone-500">
              Loading notifications...
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Bell className="w-8 h-8 text-slate-400" />}
                title="All caught up"
                description="There are no new administrative alerts right now."
              />
            </div>
          ) : (
            notifications.map((notif) => (
              <div
                key={notif._id}
                className={`p-4 sm:p-5 flex items-start gap-3.5 transition-colors ${
                  !notif.read ? 'bg-amber-50/50' : 'bg-white'
                }`}
              >
                <div className="w-9 h-9 rounded-xl bg-slate-900 text-[#D9822B] flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-stone-900">{notif.title}</h3>
                    <span className="inline-flex items-center gap-1 text-[11px] text-stone-400 shrink-0">
                      <Clock className="w-3 h-3" />
                      {notif.createdAt
                        ? new Date(notif.createdAt).toLocaleDateString()
                        : 'Recent'}
                    </span>
                  </div>
                  <p className="text-xs text-stone-600 mt-1">{notif.message}</p>
                </div>
              </div>
            ))
          )}
        </Card>
      </div>
    </div>
  );
};

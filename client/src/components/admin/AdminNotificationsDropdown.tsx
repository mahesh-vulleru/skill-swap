import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Flag,
  AlertTriangle,
  UserCheck,
  Shield,
  Check,
  Clock,
} from 'lucide-react';
import { api } from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAuth } from '../../context/AuthContext';
import { INotification } from '../../types';

export type AdminNotificationIconType = 'report' | 'latency' | 'mentor' | 'backup';

export interface AdminNotificationItem {
  id: string;
  title: string;
  description: string;
  relativeTime: string;
  read: boolean;
  iconType: AdminNotificationIconType;
  targetPath: string;
}

export interface AdminNotificationsDropdownProps {
  /** Optional custom initial items; defaults to the 4 SkillSwap admin alerts. */
  initialItems?: AdminNotificationItem[];
  /** Optional initial open state (useful for testing/SSR). */
  defaultOpen?: boolean;
  /** Controlled open state. */
  isOpen?: boolean;
  /** Controlled open state handler. */
  onOpenChange?: (open: boolean) => void;
  /** Footer link route (defaults to "/admin/notifications"). */
  viewAllPath?: string;
  /** Optional callback invoked when a notification is clicked. */
  onSelectNotification?: (item: AdminNotificationItem) => void;
  /** Optional callback invoked when "Mark all as read" is clicked. */
  onMarkAllRead?: () => void;
}

export const DEFAULT_ADMIN_NOTIFICATIONS: AdminNotificationItem[] = [
  {
    id: 'adm-notif-1',
    title: 'New Content Report',
    description: 'user_4287 was reported for inappropriate message content',
    relativeTime: '5 min ago',
    read: false,
    iconType: 'report',
    targetPath: '/admin/moderation',
  },
  {
    id: 'adm-notif-2',
    title: 'High API Latency Warning',
    description: 'API Service response time spiked above 450ms briefly',
    relativeTime: '22 min ago',
    read: false,
    iconType: 'latency',
    targetPath: '/admin',
  },
  {
    id: 'adm-notif-3',
    title: 'New Mentor Application',
    description: 'user_6104 submitted credentials for Technology mentorship',
    relativeTime: '1 hour ago',
    read: false,
    iconType: 'mentor',
    targetPath: '/admin/users',
  },
  {
    id: 'adm-notif-4',
    title: 'System Backup Completed',
    description: 'Daily database snapshot completed with 99.4% health',
    relativeTime: '3 hours ago',
    read: true,
    iconType: 'backup',
    targetPath: '/admin',
  },
];

const ICON_MAP: Record<
  AdminNotificationIconType,
  { icon: React.ReactNode; badgeClass: string }
> = {
  report: {
    icon: <Flag className="w-4 h-4" />,
    badgeClass: 'bg-[#FEF3C7] text-[#D9822B]',
  },
  latency: {
    icon: <AlertTriangle className="w-4 h-4" />,
    badgeClass: 'bg-amber-50 text-amber-600',
  },
  mentor: {
    icon: <UserCheck className="w-4 h-4" />,
    badgeClass: 'bg-blue-50 text-blue-600',
  },
  backup: {
    icon: <Shield className="w-4 h-4" />,
    badgeClass: 'bg-[#DCFCE7] text-[#16A34A]',
  },
};

const mapIncomingNotification = (incoming: INotification): AdminNotificationItem => ({
  id: incoming._id,
  title: incoming.title,
  description: incoming.message,
  relativeTime: incoming.createdAt
    ? new Date(incoming.createdAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Just now',
  read: Boolean(incoming.read),
  iconType:
    incoming.type === 'exchange_request'
      ? 'mentor'
      : incoming.type === 'session_scheduled'
      ? 'backup'
      : 'report',
  targetPath: incoming.link || '/admin/notifications',
});

export const AdminNotificationsDropdown: React.FC<AdminNotificationsDropdownProps> = ({
  initialItems = DEFAULT_ADMIN_NOTIFICATIONS,
  defaultOpen = false,
  isOpen: controlledOpen,
  onOpenChange,
  viewAllPath = '/admin/notifications',
  onSelectNotification,
  onMarkAllRead,
}) => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [uncontrolledOpen, setUncontrolledOpen] = useState<boolean>(defaultOpen);
  const [items, setItems] = useState<AdminNotificationItem[]>(initialItems);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const knownIdsRef = useRef<Set<string>>(new Set(initialItems.map((i) => i.id)));

  const isOpen = controlledOpen ?? uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) {
      setUncontrolledOpen(next);
    }
    onOpenChange?.(next);
  };

  const unreadCount = items.filter((item) => !item.read).length;

  // Listen for live Socket.IO notifications when authenticated
  useEffect(() => {
    const userId = user?._id;
    if (!userId) return;

    const socket = getSocket(userId);
    const handleIncoming = (incoming: INotification) => {
      if (!incoming?._id || knownIdsRef.current.has(incoming._id)) return;
      knownIdsRef.current.add(incoming._id);
      setItems((prev) => [mapIncomingNotification(incoming), ...prev]);
    };

    socket.on('notification_received', handleIncoming);
    return () => {
      socket.off('notification_received', handleIncoming);
    };
  }, [user?._id]);

  // Close on outside click or Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleMarkAllAsRead = () => {
    setItems((prev) => prev.map((item) => ({ ...item, read: true })));
    onMarkAllRead?.();
    if (user?._id) {
      api.put('/notifications/all/read').catch(() => undefined);
    }
  };

  const handleItemClick = (item: AdminNotificationItem) => {
    if (!item.read) {
      setItems((prev) =>
        prev.map((entry) =>
          entry.id === item.id ? { ...entry, read: true } : entry
        )
      );
      if (user?._id && !item.id.startsWith('adm-notif-')) {
        api.put(`/notifications/${item.id}/read`).catch(() => undefined);
      }
    }

    setOpen(false);
    if (onSelectNotification) {
      onSelectNotification(item);
      return;
    }
    navigate(item.targetPath);
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Header Bell Trigger & Amber Unread Counter Badge */}
      <button
        type="button"
        onClick={() => setOpen(!isOpen)}
        aria-label="Admin notifications"
        aria-haspopup="true"
        aria-expanded={isOpen}
        title="Notifications"
        className="relative p-2.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] text-slate-600 hover:text-[#0F172A] hover:border-[#D9822B]/50 transition-colors focus:outline-none focus:ring-2 focus:ring-[#D9822B]/25"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span
            aria-label={`${unreadCount} unread notifications`}
            className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D9822B] text-white text-[10px] font-bold leading-none flex items-center justify-center ring-2 ring-[#F8FAFC] shadow-2xs"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Dropdown Panel */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Notifications panel"
          className="absolute right-0 mt-2.5 w-80 sm:w-96 max-w-[calc(100vw-2rem)] bg-[#FFFFFF] rounded-2xl border border-[#E2E8F0] shadow-xl overflow-hidden z-50"
        >
          {/* Panel Header */}
          <div className="px-4 py-3.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="text-sm font-bold text-[#0F172A] font-['Plus_Jakarta_Sans']">
                Notifications
              </h3>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#D9822B] text-[11px] font-bold whitespace-nowrap">
                {unreadCount} Unread
              </span>
            </div>

            <button
              type="button"
              onClick={handleMarkAllAsRead}
              disabled={unreadCount === 0}
              className={`inline-flex items-center gap-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                unreadCount === 0
                  ? 'text-slate-400 cursor-default'
                  : 'text-[#D9822B] hover:text-[#B8691D]'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              Mark all as read
            </button>
          </div>

          {/* Notification Items List */}
          <ul
            aria-label="Admin notifications list"
            className="max-h-80 overflow-y-auto divide-y divide-[#E2E8F0]"
          >
            {items.map((item) => {
              const visual = ICON_MAP[item.iconType];
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition-colors hover:bg-slate-50 focus:bg-slate-50 focus:outline-none ${
                      !item.read ? 'bg-[#FEF3C7]/25' : 'bg-[#FFFFFF]'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${visual.badgeClass}`}
                    >
                      {visual.icon}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-[#0F172A] leading-snug">
                          {item.title}
                        </span>
                        {!item.read && (
                          <span
                            aria-label="Unread"
                            className="w-2 h-2 rounded-full bg-[#D9822B] shrink-0 mt-1"
                          />
                        )}
                      </div>

                      <p className="text-xs text-slate-600 mt-0.5 line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>

                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 mt-1.5">
                        <Clock className="w-3 h-3" />
                        {item.relativeTime}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Panel Footer */}
          <div className="px-4 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] text-center">
            <Link
              to={viewAllPath}
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-[#D9822B] hover:text-[#B8691D] transition-colors"
            >
              View All Notifications →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

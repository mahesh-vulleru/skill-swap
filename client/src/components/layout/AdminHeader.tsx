import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  Search,
  Bell,
  Activity,
  ChevronDown,
  Menu,
  X,
  Check,
  User,
  Settings,
  LogOut,
  Users,
  ShieldAlert,
  BarChart3,
  FileText,
  Flag,
  HelpCircle,
  ArrowRight,
  BadgeCheck,
  KeyRound,
  Calendar,
  Coins,
  Megaphone,
  LifeBuoy,
  Star,
  Plug,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSidebar } from '../../context/SidebarContext';
import { api } from '../../services/api';
import { getSocket } from '../../services/socket';
import { INotification } from '../../types';

export interface AdminHeaderProps {
  title?: string;
  subtitle?: string;
}

interface QuickSearchEntry {
  label: string;
  description: string;
  to: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
}

const QUICK_SEARCH_ROUTES: QuickSearchEntry[] = [
  {
    label: 'User Management',
    description: 'Search accounts, update roles, or adjust user credits',
    to: '/admin/users',
    keywords: 'users members accounts roles credits',
    icon: Users,
  },
  {
    label: 'Moderation Queue',
    description: 'Review flagged reports and resolve community incidents',
    to: '/admin/moderation',
    keywords: 'moderation reports abuse safety flags',
    icon: ShieldAlert,
  },
  {
    label: 'Platform Analytics',
    description: 'Inspect swap volume, retention, and credit liquidity',
    to: '/admin/analytics',
    keywords: 'analytics metrics charts exchanges growth',
    icon: BarChart3,
  },
  {
    label: 'Audit Logs',
    description: 'Browse immutable admin actions and security trail',
    to: '/admin/audit-logs',
    keywords: 'audit logs security trail history events',
    icon: FileText,
  },
  {
    label: 'Credits & Ledger',
    description: 'Track credit circulation, escrow holds, and manual adjustments',
    to: '/admin/credits',
    keywords: 'credits ledger escrow rewards transactions balance',
    icon: Coins,
  },
  {
    label: 'Platform Settings',
    description: 'Configure welcome credits, rewards, and maintenance mode',
    to: '/admin/settings',
    keywords: 'settings config maintenance credits mode',
    icon: Settings,
  },
  {
    label: 'Reports & Exports',
    description: 'Generate downloadable CSV/JSON platform reports and schedules',
    to: '/admin/reports',
    keywords: 'reports exports csv json schedules compliance',
    icon: Flag,
  },
  {
    label: 'Notifications',
    description: 'View system alerts and moderation escalations',
    to: '/admin/notifications',
    keywords: 'notifications alerts bell messages',
    icon: Bell,
  },
  {
    label: 'System Health',
    description: 'Monitor live API, database, socket, and uptime telemetry',
    to: '/admin/health',
    keywords: 'health system uptime database socket diagnostics',
    icon: Activity,
  },
  {
    label: 'Mentor Verifications',
    description: 'Review mentor credentials, portfolios, and verified badges',
    to: '/admin/verifications',
    keywords: 'mentor verification credentials portfolio certificates badge approve',
    icon: BadgeCheck,
  },
  {
    label: 'Roles & Permissions',
    description: 'Configure granular access controls for admin roles',
    to: '/admin/roles',
    keywords: 'roles permissions rbac access control super admin moderator',
    icon: KeyRound,
  },
  {
    label: 'Community Events',
    description: 'Manage workshops, AMAs, hackathons, and cohort bootcamps',
    to: '/admin/events',
    keywords: 'events workshops ama hackathon cohort bootcamps attendees',
    icon: Calendar,
  },
  {
    label: 'Announcements & Broadcasts',
    description: 'Publish maintenance banners and targeted platform announcements',
    to: '/admin/announcements',
    keywords: 'announcements broadcasts banner maintenance feature update',
    icon: Megaphone,
  },
  {
    label: 'Support & Help Desk',
    description: 'Respond to user inquiries, resolve disputes, and track ticket SLAs',
    to: '/admin/support',
    keywords: 'support desk tickets help dispute refund',
    icon: LifeBuoy,
  },
  {
    label: 'Reviews & Quality',
    description: 'Monitor session ratings, feedback, and flagged review disputes',
    to: '/admin/reviews',
    keywords: 'reviews quality ratings feedback stars flagged disputes',
    icon: Star,
  },
  {
    label: 'Integrations',
    description: 'Manage OAuth connectors, webhooks, and delivery logs',
    to: '/admin/integrations',
    keywords: 'integrations webhooks google zoom sendgrid stripe github slack',
    icon: Plug,
  },
  {
    label: 'Admin Help',
    description: 'Governance playbook and administrative shortcuts',
    to: '/admin/help',
    keywords: 'help docs guide playbook',
    icon: HelpCircle,
  },
];

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  title = 'Admin Dashboard',
  subtitle = 'Manage users, content, platform settings, and monitor SkillSwap',
}) => {
  const { user, logout } = useAuth();
  const { toggleSidebar } = useSidebar();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<INotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [notifOpen, setNotifOpen] = useState<boolean>(false);
  const [profileOpen, setProfileOpen] = useState<boolean>(false);

  const [headerQuery, setHeaderQuery] = useState<string>('');
  const [quickSearchOpen, setQuickSearchOpen] = useState<boolean>(false);
  const [modalQuery, setModalQuery] = useState<string>('');

  const modalInputRef = useRef<HTMLInputElement | null>(null);
  const knownNotifIdsRef = useRef<Set<string>>(new Set());

  const profileName =
    !user?.name || user.name === 'Admin Master' ? 'Admin' : user.name;
  const profileInitial = profileName.charAt(0).toUpperCase() || 'A';

  useEffect(() => {
    const userId = user?._id;
    if (!userId) {
      knownNotifIdsRef.current.clear();
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    let isMounted = true;

    const fetchNotifications = async () => {
      try {
        const res = await api.get('/notifications');
        if (isMounted && res.data?.success) {
          const list: INotification[] = res.data.notifications || [];
          knownNotifIdsRef.current = new Set(list.map((n) => n._id));
          setNotifications(list);
          setUnreadCount(res.data.unreadCount || 0);
        }
      } catch {
        // Non-blocking fallback
      }
    };

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 25000);

    const socket = getSocket(userId);
    const handleNotificationReceived = (incoming: INotification) => {
      if (!isMounted || !incoming || !incoming._id) return;
      if (knownNotifIdsRef.current.has(incoming._id)) return;

      knownNotifIdsRef.current.add(incoming._id);
      setNotifications((prev) => [incoming, ...prev].slice(0, 20));
      if (!incoming.read) {
        setUnreadCount((prev) => prev + 1);
      }
    };

    socket.on('notification_received', handleNotificationReceived);

    return () => {
      isMounted = false;
      clearInterval(interval);
      socket.off('notification_received', handleNotificationReceived);
    };
  }, [user?._id]);

  // Global Ctrl+K / Cmd+K shortcut for Quick Search modal
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setNotifOpen(false);
        setProfileOpen(false);
        setQuickSearchOpen((prev) => {
          const next = !prev;
          if (next) {
            setModalQuery(headerQuery);
          }
          return next;
        });
      } else if (event.key === 'Escape') {
        setQuickSearchOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [headerQuery]);

  useEffect(() => {
    if (quickSearchOpen) {
      setTimeout(() => modalInputRef.current?.focus(), 20);
    }
  }, [quickSearchOpen]);

  const openQuickSearch = (initialText?: string) => {
    setNotifOpen(false);
    setProfileOpen(false);
    setModalQuery(initialText ?? headerQuery);
    setQuickSearchOpen(true);
  };

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/all/read');
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // Ignore transient failures
    }
  };

  const handleNotificationClick = (notif: INotification) => {
    setNotifOpen(false);
    if (!notif.read) {
      setUnreadCount((prev) => Math.max(0, prev - 1));
      setNotifications((prev) =>
        prev.map((item) => (item._id === notif._id ? { ...item, read: true } : item))
      );
      api.put(`/notifications/${notif._id}/read`).catch(() => undefined);
    }
    if (notif.link) {
      navigate(notif.link);
    }
  };

  const handleLogout = () => {
    setProfileOpen(false);
    logout();
    navigate('/login');
  };

  const normalizedQuery = modalQuery.trim().toLowerCase();
  const filteredRoutes = QUICK_SEARCH_ROUTES.filter(
    (item) =>
      !normalizedQuery ||
      item.label.toLowerCase().includes(normalizedQuery) ||
      item.description.toLowerCase().includes(normalizedQuery) ||
      item.keywords.includes(normalizedQuery)
  );

  const handleQuickNavigate = (to: string) => {
    setQuickSearchOpen(false);
    setHeaderQuery('');
    navigate(to);
  };

  return (
    <>
      <header className="sticky top-0 z-30 bg-[#F8FAFC]/95 backdrop-blur-md border-b border-[#E2E8F0] px-4 sm:px-6 lg:px-8 py-3.5 transition-all">
        <div className="flex items-center justify-between gap-3 lg:gap-6">
          {/* Left Page Header */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={toggleSidebar}
              className="p-2 -ml-1 rounded-xl text-slate-600 hover:text-[#0F172A] hover:bg-slate-200/60 lg:hidden transition-colors"
              aria-label="Toggle admin navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="w-10 h-10 rounded-xl bg-[#D9822B]/12 border border-[#D9822B]/25 text-[#D9822B] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>

            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-[#0F172A] tracking-tight truncate font-['Plus_Jakarta_Sans']">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-slate-500 font-medium truncate hidden sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {/* Center-Right Global Quick Search + Utility Controls */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Desktop Global Quick Search Input */}
            <div className="relative hidden md:flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                value={headerQuery}
                onChange={(e) => {
                  setHeaderQuery(e.target.value);
                  if (!quickSearchOpen) {
                    openQuickSearch(e.target.value);
                  }
                }}
                onFocus={() => openQuickSearch(headerQuery)}
                placeholder="Search users, exchanges, or logs..."
                aria-label="Global quick search"
                className="w-64 lg:w-72 xl:w-80 pl-9 pr-20 py-2 bg-white border border-[#E2E8F0] rounded-full text-xs text-slate-800 placeholder-slate-400 shadow-2xs focus:outline-none focus:border-[#D9822B] focus:ring-2 focus:ring-[#D9822B]/20 transition-all"
              />
              <button
                type="button"
                onClick={() => openQuickSearch()}
                title="Open Quick Search (Ctrl + K)"
                className="absolute right-2 px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200/80 border border-[#E2E8F0] text-[10px] font-semibold text-slate-500 transition-colors"
              >
                Ctrl + K
              </button>
            </div>

            {/* Mobile Quick Search Trigger */}
            <button
              type="button"
              onClick={() => openQuickSearch('')}
              className="p-2 rounded-xl bg-white border border-[#E2E8F0] text-slate-600 hover:text-[#0F172A] hover:border-[#D9822B]/50 md:hidden transition-colors"
              aria-label="Open quick search"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Notification Bell Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  setNotifOpen((prev) => !prev);
                }}
                className="relative p-2.5 rounded-xl bg-white border border-[#E2E8F0] text-slate-600 hover:text-[#0F172A] hover:border-[#D9822B]/50 transition-colors"
                aria-label="Admin notifications"
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span
                    aria-label={`${unreadCount} unread notifications`}
                    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#D9822B] ring-2 ring-white"
                  />
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setNotifOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-2.5 w-72 sm:w-80 bg-white rounded-2xl border border-[#E2E8F0] shadow-xl overflow-hidden z-50">
                    <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0F172A]">
                        Notifications ({unreadCount} unread)
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-[11px] font-semibold text-[#D9822B] hover:underline flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" /> Mark all read
                        </button>
                      )}
                    </div>

                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-400">
                          No new notifications
                        </div>
                      ) : (
                        notifications.slice(0, 6).map((notif) => (
                          <button
                            key={notif._id}
                            type="button"
                            onClick={() => handleNotificationClick(notif)}
                            className={`w-full text-left p-3.5 hover:bg-slate-50 transition-colors ${
                              !notif.read ? 'bg-[#D9822B]/5' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-semibold text-[#0F172A]">
                                {notif.title}
                              </span>
                              {!notif.read && (
                                <span className="w-2 h-2 rounded-full bg-[#D9822B] shrink-0 mt-1" />
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">
                              {notif.message}
                            </p>
                          </button>
                        ))
                      )}
                    </div>

                    <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] text-center">
                      <Link
                        to="/admin/notifications"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs font-semibold text-[#D9822B] hover:underline"
                      >
                        View all notifications
                      </Link>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Admin Profile Menu Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  setProfileOpen((prev) => !prev);
                }}
                className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-full bg-white border border-[#E2E8F0] hover:border-[#D9822B]/50 transition-colors"
                aria-label="Open admin profile menu"
                aria-expanded={profileOpen}
              >
                <div className="w-8 h-8 rounded-full bg-[#D9822B] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                  {profileInitial}
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <div className="text-xs font-bold text-[#0F172A]">
                    {profileName}
                  </div>
                  <div className="text-[10px] font-medium text-slate-500">
                    Platform Administrator
                  </div>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
                    profileOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {profileOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setProfileOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-2.5 w-56 bg-white rounded-2xl border border-[#E2E8F0] shadow-xl overflow-hidden z-50">
                    <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0]">
                      <p className="text-xs font-bold text-[#0F172A] truncate">
                        {profileName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {user?.email || 'admin@skillswap.com'}
                      </p>
                    </div>

                    <div className="p-1.5 space-y-0.5">
                      <Link
                        to="/admin/profile"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-[#0F172A] transition-colors"
                      >
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span>Profile</span>
                      </Link>
                      <Link
                        to="/admin/settings"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-[#0F172A] transition-colors"
                      >
                        <Settings className="w-3.5 h-3.5 text-slate-400" />
                        <span>Platform Settings</span>
                      </Link>
                      <div className="my-1 border-t border-[#E2E8F0]" />
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Logout</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Global Quick Search Modal (Ctrl + K) */}
      {quickSearchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-slate-900/50 backdrop-blur-[2px]"
          onClick={() => setQuickSearchOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Global Admin Quick Search"
        >
          <div
            className="w-full max-w-xl bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <Search className="w-4 h-4 text-[#D9822B] shrink-0" />
              <input
                ref={modalInputRef}
                type="text"
                value={modalQuery}
                onChange={(e) => setModalQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filteredRoutes.length > 0) {
                    e.preventDefault();
                    handleQuickNavigate(filteredRoutes[0].to);
                  }
                }}
                placeholder="Search users, exchanges, or logs..."
                className="flex-1 bg-transparent text-sm text-[#0F172A] placeholder-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setQuickSearchOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
                aria-label="Close quick search"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {modalQuery.trim() && (
                <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Quick Jump &amp; Filters
                </div>
              )}

              {modalQuery.trim() && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickNavigate(
                        `/admin/users?search=${encodeURIComponent(modalQuery.trim())}`
                      )
                    }
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-[#D9822B]/10 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Users className="w-4 h-4 text-[#D9822B] shrink-0" />
                      <span className="text-xs font-semibold text-[#0F172A] truncate">
                        Search users for &ldquo;{modalQuery.trim()}&rdquo;
                      </span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickNavigate(
                        `/admin/audit-logs?search=${encodeURIComponent(modalQuery.trim())}`
                      )
                    }
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-[#D9822B]/10 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="w-4 h-4 text-[#D9822B] shrink-0" />
                      <span className="text-xs font-semibold text-[#0F172A] truncate">
                        Search audit logs for &ldquo;{modalQuery.trim()}&rdquo;
                      </span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                </>
              )}

              <div className="px-2 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Admin Sections
              </div>

              {filteredRoutes.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-slate-400">
                  No matching admin sections found.
                </div>
              ) : (
                filteredRoutes.map((entry) => {
                  const Icon = entry.icon;
                  return (
                    <button
                      key={entry.to}
                      type="button"
                      onClick={() => handleQuickNavigate(entry.to)}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-slate-100 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-slate-600 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#0F172A]">
                            {entry.label}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {entry.description}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-slate-400">
              <span>Press Enter to open top match</span>
              <span>ESC to close</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

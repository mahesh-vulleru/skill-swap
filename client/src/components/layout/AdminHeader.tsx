import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  Search,
  Bell,
  ChevronDown,
  Menu,
  Check,
  User,
  Settings,
  LogOut,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSidebar } from '../../context/SidebarContext';
import { useCommandPalette } from '../../context/CommandPaletteContext';
import { api } from '../../services/api';
import { getSocket } from '../../services/socket';
import { INotification } from '../../types';

export interface AdminHeaderProps {
  title?: string;
  subtitle?: string;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  title = 'Admin Dashboard',
  subtitle = 'Manage users, content, platform settings, and monitor SkillSwap',
}) => {
  const { user, logout } = useAuth();
  const { toggleSidebar } = useSidebar();
  const { openPalette } = useCommandPalette();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<INotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [notifOpen, setNotifOpen] = useState<boolean>(false);
  const [profileOpen, setProfileOpen] = useState<boolean>(false);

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

  // Close open header popovers on Escape
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const openCommandSearch = (initialText = '') => {
    setNotifOpen(false);
    setProfileOpen(false);
    openPalette(initialText);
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
            {/* Desktop Global Command Palette Trigger */}
            <button
              type="button"
              onClick={() => openCommandSearch('')}
              aria-label="Global quick search"
              className="hidden md:flex items-center justify-between gap-3 w-64 lg:w-72 xl:w-80 px-3.5 py-2 bg-white border border-[#E2E8F0] rounded-full text-xs text-slate-400 shadow-2xs hover:border-[#D9822B] focus:outline-none focus:border-[#D9822B] focus:ring-2 focus:ring-[#D9822B]/20 transition-all"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="truncate">Search pages, actions, users, or tickets...</span>
              </span>
              <kbd className="px-2 py-0.5 rounded-md bg-slate-100 border border-[#E2E8F0] text-[10px] font-semibold text-slate-500 shrink-0">
                Ctrl K
              </kbd>
            </button>

            {/* Mobile Quick Search Trigger */}
            <button
              type="button"
              onClick={() => openCommandSearch('')}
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
                        <span>My Profile &amp; Security</span>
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
    </>
  );
};

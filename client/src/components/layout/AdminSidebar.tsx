import React, { useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  LayoutDashboard,
  Users,
  ShieldAlert,
  BarChart3,
  FileText,
  Settings,
  Flag,
  Bell,
  Activity,
  BadgeCheck,
  KeyRound,
  Calendar,
  Coins,
  Megaphone,
  LifeBuoy,
  Star,
  Plug,
  HelpCircle,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSidebar } from '../../context/SidebarContext';

export interface AdminSidebarProps {
  /** Override badge count shown on the Moderation item (defaults to 6). */
  moderationCount?: number;
  /** Optional controlled mobile drawer open state. Defaults to SidebarContext. */
  isOpen?: boolean;
  /** Optional controlled close handler. Defaults to SidebarContext. */
  onClose?: () => void;
  /** Optional custom handler for Admin Help. If omitted, navigates to /admin/help. */
  onHelpClick?: () => void;
}

interface NavItemConfig {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
  badge?: number;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  moderationCount = 6,
  isOpen: controlledOpen,
  onClose: controlledClose,
  onHelpClick,
}) => {
  const { logout } = useAuth();
  const sidebarContext = useSidebar();
  const navigate = useNavigate();

  const isOpen = controlledOpen ?? sidebarContext.isOpen;
  const closeSidebar = controlledClose ?? sidebarContext.closeSidebar;

  // Close mobile drawer on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeSidebar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeSidebar]);

  const handleLogout = () => {
    closeSidebar();
    logout();
    navigate('/login');
  };

  const primaryNavItems: NavItemConfig[] = [
    { label: 'Admin Dashboard', to: '/admin', icon: LayoutDashboard, end: true },
    { label: 'User Management', to: '/admin/users', icon: Users },
    { label: 'Moderation', to: '/admin/moderation', icon: ShieldAlert, badge: moderationCount },
    { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
    { label: 'Audit Logs', to: '/admin/audit-logs', icon: FileText },
    { label: 'Platform Settings', to: '/admin/settings', icon: Settings },
    { label: 'Reports & Exports', to: '/admin/reports', icon: Flag },
    { label: 'Notifications', to: '/admin/notifications', icon: Bell },
    { label: 'System Health', to: '/admin/health', icon: Activity },
    { label: 'Mentor Verifications', to: '/admin/verifications', icon: BadgeCheck },
    { label: 'Roles & Permissions', to: '/admin/roles', icon: KeyRound },
    { label: 'Community Events', to: '/admin/events', icon: Calendar },
    { label: 'Credits & Ledger', to: '/admin/credits', icon: Coins },
    { label: 'Announcements', to: '/admin/announcements', icon: Megaphone },
    { label: 'Support Desk', to: '/admin/support', icon: LifeBuoy },
    { label: 'Reviews & Quality', to: '/admin/reviews', icon: Star },
    { label: 'Integrations', to: '/admin/integrations', icon: Plug },
  ];

  const getNavItemClass = (isActive: boolean) =>
    `group flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-150 ${
      isActive
        ? 'bg-[#D9822B] text-white font-semibold shadow-md shadow-[#D9822B]/25'
        : 'text-slate-300 hover:bg-slate-800/75 hover:text-white'
    }`;

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-950/75 backdrop-blur-[2px] z-40 lg:hidden transition-opacity duration-300"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        aria-label="Admin navigation"
        className={`
          fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-[#0F172A] text-slate-100
          flex flex-col h-screen border-r border-slate-800/90 shadow-2xl
          lg:static lg:w-64 lg:translate-x-0 lg:shadow-xl
          transition-transform duration-300 ease-in-out select-none overflow-hidden
          ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Subtle Decorative Bottom-Left Wave Graphic */}
        <svg
          aria-hidden="true"
          viewBox="0 0 260 220"
          fill="none"
          className="pointer-events-none select-none absolute bottom-0 left-0 w-full h-52 z-0"
          preserveAspectRatio="none"
        >
          <path
            d="M0 115C48 92 92 148 152 132C200 119 228 84 260 94V220H0V115Z"
            fill="#1E293B"
            fillOpacity="0.45"
          />
          <path
            d="M0 152C56 124 108 182 174 160C214 147 238 126 260 132V220H0V152Z"
            fill="#D9822B"
            fillOpacity="0.09"
          />
          <path
            d="M0 184C62 164 118 206 186 188C220 179 242 168 260 172V220H0V184Z"
            fill="#D9822B"
            fillOpacity="0.06"
          />
        </svg>

        {/* Top Brand Header */}
        <div className="relative z-10 px-5 py-5 border-b border-slate-800/80 flex items-center justify-between gap-2">
          <NavLink
            to="/admin"
            onClick={closeSidebar}
            className="flex items-center gap-3 group focus:outline-none min-w-0"
          >
            <div className="w-10 h-10 rounded-xl bg-[#D9822B] flex items-center justify-center text-white shadow-md shadow-[#D9822B]/25 shrink-0 group-hover:scale-105 transition-transform">
              <ArrowLeftRight className="w-5 h-5 stroke-[2.25]" />
            </div>
            <div className="min-w-0">
              <div className="text-lg font-bold tracking-tight text-white leading-tight font-['Plus_Jakarta_Sans']">
                Skill<span className="text-[#D9822B]">Swap</span>
              </div>
              <p className="text-[11px] font-medium text-slate-400 truncate mt-0.5">
                Knowledge Exchange Network
              </p>
            </div>
          </NavLink>

          <button
            type="button"
            onClick={closeSidebar}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors lg:hidden"
            aria-label="Close navigation drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Primary Navigation Links */}
        <nav className="relative z-10 flex-1 overflow-y-auto px-3.5 py-5 space-y-1">
          {primaryNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={closeSidebar}
                className={({ isActive }) => getNavItemClass(isActive)}
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                          isActive
                            ? 'text-white'
                            : 'text-slate-400 group-hover:text-slate-200'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>

                    {typeof item.badge === 'number' && (
                      <span
                        className={`ml-auto inline-flex items-center justify-center min-w-[22px] h-5 px-2 rounded-full text-[11px] font-bold leading-none transition-colors ${
                          isActive
                            ? 'bg-white/25 text-white'
                            : 'bg-[#D9822B] text-white shadow-xs shadow-[#D9822B]/30'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Footer Links */}
        <div className="relative z-10 px-3.5 py-4 border-t border-slate-800/80 space-y-1 bg-[#0F172A]/80 backdrop-blur-[2px]">
          {onHelpClick ? (
            <button
              type="button"
              onClick={() => {
                closeSidebar();
                onHelpClick();
              }}
              className="w-full group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium text-slate-300 hover:bg-slate-800/75 hover:text-white transition-all duration-150"
            >
              <HelpCircle className="w-[18px] h-[18px] shrink-0 text-slate-400 group-hover:text-slate-200" />
              <span>Admin Help</span>
            </button>
          ) : (
            <NavLink
              to="/admin/help"
              onClick={closeSidebar}
              className={({ isActive }) => getNavItemClass(isActive)}
            >
              {({ isActive }) => (
                <span className="flex items-center gap-3">
                  <HelpCircle
                    className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                      isActive
                        ? 'text-white'
                        : 'text-slate-400 group-hover:text-slate-200'
                    }`}
                  />
                  <span>Admin Help</span>
                </span>
              )}
            </NavLink>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="w-full group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium text-slate-300 hover:bg-rose-500/15 hover:text-rose-300 transition-all duration-150"
          >
            <LogOut className="w-[18px] h-[18px] shrink-0 text-slate-400 group-hover:text-rose-300 transition-colors" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
};

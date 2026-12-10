import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  BadgeCheck,
  Clock,
  Coins,
  Command,
  Download,
  FileText,
  Flag,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  Plug,
  Search,
  Settings,
  ShieldAlert,
  Star,
  Ticket,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCommandPalette } from '../../context/CommandPaletteContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';

type PaletteGroup = 'Admin Pages' | 'Quick Actions' | 'Users & Tickets';
type QuickActionKind = 'export-audit-csv';

export interface PaletteItem {
  id: string;
  group: PaletteGroup;
  title: string;
  subtitle: string;
  keywords: string;
  badge?: string;
  to?: string;
  actionKind?: QuickActionKind;
  icon: React.ComponentType<{ className?: string }>;
}

interface RecentSearchEntry {
  id: string;
  title: string;
  group: PaletteGroup;
  to?: string;
  actionKind?: QuickActionKind;
}

interface SearchUser {
  _id: string;
  name: string;
  email: string;
  role: string;
  credits?: number;
}

interface SearchTicket {
  id: string;
  ticketNumber: string;
  subject: string;
  status: string;
  priority: string;
  requester?: { name?: string };
}

const RECENT_STORAGE_KEY = 'skillswap_admin_recent_searches';
const MAX_RECENT_ITEMS = 5;

const ADMIN_PAGE_ITEMS: PaletteItem[] = [
  { id: 'page-overview', group: 'Admin Pages', title: 'Overview', subtitle: 'Executive KPIs and platform activity', keywords: 'dashboard home overview kpis', badge: '/admin', to: '/admin', icon: LayoutDashboard },
  { id: 'page-users', group: 'Admin Pages', title: 'User Management', subtitle: 'Manage users, roles, statuses, and credits', keywords: 'users members accounts roles profiles suspend', badge: '/admin/users', to: '/admin/users', icon: Users },
  { id: 'page-moderation', group: 'Admin Pages', title: 'Moderation Queue', subtitle: 'Review reports and community safety incidents', keywords: 'moderation queue reports flags abuse safety', badge: '/admin/moderation', to: '/admin/moderation', icon: ShieldAlert },
  { id: 'page-analytics', group: 'Admin Pages', title: 'Platform Analytics', subtitle: 'Inspect growth, exchanges, and sessions', keywords: 'analytics skills exchanges swaps growth', badge: '/admin/analytics', to: '/admin/analytics', icon: ArrowLeftRight },
  { id: 'page-credits', group: 'Admin Pages', title: 'Credit Ledger', subtitle: 'Review balances, escrow, and adjustments', keywords: 'credits ledger escrow balance transactions wallet', badge: '/admin/credits', to: '/admin/credits', icon: Coins },
  { id: 'page-verifications', group: 'Admin Pages', title: 'Mentor Verifications', subtitle: 'Review credentials and verified badges', keywords: 'mentor verification credentials portfolio badge approve', badge: '/admin/verifications', to: '/admin/verifications', icon: BadgeCheck },
  { id: 'page-reviews', group: 'Admin Pages', title: 'Reviews & Quality', subtitle: 'Monitor ratings and review disputes', keywords: 'reviews quality ratings stars feedback disputes', badge: '/admin/reviews', to: '/admin/reviews', icon: Star },
  { id: 'page-reports', group: 'Admin Pages', title: 'Reports & Exports', subtitle: 'Generate persistent CSV and JSON reports', keywords: 'reports exports csv json compliance snapshots', badge: '/admin/reports', to: '/admin/reports', icon: Flag },
  { id: 'page-announcements', group: 'Admin Pages', title: 'Announcements', subtitle: 'Publish and schedule platform broadcasts', keywords: 'announcements banners broadcasts maintenance updates', badge: '/admin/announcements', to: '/admin/announcements', icon: Megaphone },
  { id: 'page-support', group: 'Admin Pages', title: 'Support Desk', subtitle: 'Respond to tickets and resolve disputes', keywords: 'support desk tickets help sla disputes', badge: '/admin/support', to: '/admin/support', icon: LifeBuoy },
  { id: 'page-roles', group: 'Admin Pages', title: 'Roles & Permissions', subtitle: 'Configure admin role permissions', keywords: 'roles permissions rbac access control admin', badge: '/admin/roles', to: '/admin/roles', icon: KeyRound },
  { id: 'page-integrations', group: 'Admin Pages', title: 'Integrations', subtitle: 'Manage connectors and outbound webhooks', keywords: 'integrations webhooks google zoom stripe slack github', badge: '/admin/integrations', to: '/admin/integrations', icon: Plug },
  { id: 'page-settings', group: 'Admin Pages', title: 'Settings', subtitle: 'Configure platform rewards and maintenance', keywords: 'settings configuration feature toggles rewards', badge: '/admin/settings', to: '/admin/settings', icon: Settings },
  { id: 'page-audit', group: 'Admin Pages', title: 'Audit Logs', subtitle: 'Inspect persistent administrative actions', keywords: 'audit logs security history trail events', badge: '/admin/audit-logs', to: '/admin/audit-logs', icon: FileText },
  { id: 'page-health', group: 'Admin Pages', title: 'System Health', subtitle: 'Inspect API, database, and socket health', keywords: 'system health uptime diagnostics database socket latency', badge: '/admin/health', to: '/admin/health', icon: Activity },
];

const QUICK_ACTION_ITEMS: PaletteItem[] = [
  { id: 'action-add-user', group: 'Quick Actions', title: 'Add New User', subtitle: 'Open the live user-management creation flow', keywords: 'add new user create invite account learner mentor', badge: 'User Management', to: '/admin/users?action=add', icon: UserPlus },
  { id: 'action-adjust-credits', group: 'Quick Actions', title: 'Adjust User Credits', subtitle: 'Open the persistent credit-adjustment flow', keywords: 'adjust credits grant deduct bonus ledger balance', badge: 'Credit Ledger', to: '/admin/credits?action=adjust', icon: Coins },
  { id: 'action-publish-announcement', group: 'Quick Actions', title: 'Publish Announcement', subtitle: 'Open the announcement composer', keywords: 'publish announcement broadcast banner notice alert', badge: 'Announcements', to: '/admin/announcements?action=compose', icon: Megaphone },
  { id: 'action-export-audit', group: 'Quick Actions', title: 'Export Audit Logs CSV', subtitle: 'Download persisted audit records', keywords: 'export audit logs csv download compliance', badge: 'Live API', actionKind: 'export-audit-csv', icon: Download },
  { id: 'action-review-mentors', group: 'Quick Actions', title: 'Review Pending Mentors', subtitle: 'Open the mentor verification queue', keywords: 'review pending mentors verification approve credentials', badge: 'Verifications', to: '/admin/verifications', icon: BadgeCheck },
];

const GROUP_ORDER: PaletteGroup[] = ['Admin Pages', 'Quick Actions', 'Users & Tickets'];

export const filterPaletteItems = (items: PaletteItem[], query: string): PaletteItem[] => {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return items;
  return items.filter((item) =>
    [item.title, item.subtitle, item.keywords, item.group]
      .join(' ')
      .toLowerCase()
      .includes(normalized)
  );
};

export const getNextPaletteIndex = (
  current: number,
  direction: -1 | 1,
  itemCount: number
): number => {
  if (itemCount <= 0) return 0;
  return (current + direction + itemCount) % itemCount;
};

export const buildAuditCsv = (
  logs: Array<{ createdAt: string; actorName: string; action: string; targetLabel: string; status: string }>
): string => {
  const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  return [
    ['Timestamp', 'Actor', 'Action', 'Target', 'Status'].map(escape).join(','),
    ...logs.map((log) =>
      [log.createdAt, log.actorName, log.action, log.targetLabel, log.status].map(escape).join(',')
    ),
  ].join('\n');
};

const loadRecent = (): RecentSearchEntry[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT_ITEMS) : [];
  } catch {
    return [];
  }
};

const persistRecent = (entries: RecentSearchEntry[]) => {
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_RECENT_ITEMS)));
  } catch {
    // Storage can be unavailable in privacy modes; palette remains usable.
  }
};

export const AdminCommandPalette: React.FC = () => {
  const { user } = useAuth();
  const { isOpen, query, openPalette, closePalette, togglePalette, setQuery } = useCommandPalette();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [activeIndex, setActiveIndex] = useState(0);
  const [recent, setRecent] = useState<RecentSearchEntry[]>(loadRecent);
  const [recordItems, setRecordItems] = useState<PaletteItem[]>([]);
  const [recordError, setRecordError] = useState('');
  const [loadingRecords, setLoadingRecords] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!location.pathname.startsWith('/admin')) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        togglePalette();
      } else if (event.key === 'Escape' && isOpen) {
        event.preventDefault();
        closePalette();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [location.pathname, isOpen, closePalette, togglePalette]);

  useEffect(() => {
    if (!isOpen) return;
    setActiveIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 15);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    const normalized = query.trim();
    if (!isOpen || normalized.length < 2 || user?.role !== 'admin') {
      setRecordItems([]);
      setRecordError('');
      setLoadingRecords(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoadingRecords(true);
      setRecordError('');
      try {
        const [usersResponse, ticketsResponse] = await Promise.all([
          api.get('/admin/users', { params: { search: normalized } }),
          api.get('/support-tickets', { params: { search: normalized } }),
        ]);
        if (cancelled) return;
        const users: SearchUser[] = usersResponse.data?.users || [];
        const tickets: SearchTicket[] = ticketsResponse.data?.tickets || [];
        setRecordItems([
          ...users.slice(0, 8).map((item) => ({
            id: `user-${item._id}`,
            group: 'Users & Tickets' as const,
            title: item.name,
            subtitle: `${item.role} • ${item.email} • ${item.credits ?? 0} credits`,
            keywords: `${item.name} ${item.email} ${item.role}`,
            badge: 'User',
            to: `/admin/users?search=${encodeURIComponent(item.name)}`,
            icon: Users,
          })),
          ...tickets.slice(0, 8).map((item) => ({
            id: `ticket-${item.id}`,
            group: 'Users & Tickets' as const,
            title: `#${item.ticketNumber} — ${item.subject}`,
            subtitle: `${item.priority} • ${item.status} • ${item.requester?.name || 'Requester'}`,
            keywords: `${item.ticketNumber} ${item.subject} ${item.status} ${item.priority}`,
            badge: 'Ticket',
            to: `/admin/support?ticket=${encodeURIComponent(item.ticketNumber)}`,
            icon: Ticket,
          })),
        ]);
      } catch (error) {
        if (!cancelled) {
          setRecordItems([]);
          setRecordError(error instanceof Error ? error.message : 'Unable to search users and tickets.');
        }
      } finally {
        if (!cancelled) setLoadingRecords(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, query, user?.role]);

  const allItems = useMemo(
    () => [...ADMIN_PAGE_ITEMS, ...QUICK_ACTION_ITEMS, ...recordItems],
    [recordItems]
  );
  const filteredItems = useMemo(() => filterPaletteItems(allItems, query), [allItems, query]);
  const orderedItems = useMemo(() => {
    const items: PaletteItem[] = [];
    for (const group of GROUP_ORDER) {
      items.push(...filteredItems.filter((item) => item.group === group));
    }
    return items;
  }, [filteredItems]);

  useEffect(() => setActiveIndex(0), [query]);
  useEffect(() => {
    itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const recordSelection = useCallback((item: PaletteItem) => {
    setRecent((current) => {
      const next = [
        { id: item.id, title: item.title, group: item.group, to: item.to, actionKind: item.actionKind },
        ...current.filter((entry) => entry.id !== item.id),
      ].slice(0, MAX_RECENT_ITEMS);
      persistRecent(next);
      return next;
    });
  }, []);

  const exportAuditCsv = useCallback(async () => {
    const response = await api.get('/admin/audit-logs', { params: { limit: 100 } });
    const logs = response.data?.logs || [];
    const blob = new Blob([buildAuditCsv(logs)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'skillswap-audit-logs.csv';
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${logs.length} persistent audit records.`);
  }, [toast]);

  const executeItem = useCallback(
    async (item: PaletteItem) => {
      recordSelection(item);
      closePalette();
      setQuery('');
      if (item.actionKind === 'export-audit-csv') {
        try {
          await exportAuditCsv();
        } catch (error) {
          toast.error(error instanceof Error ? error.message : 'Unable to export audit logs.');
        }
        return;
      }
      if (item.to) navigate(item.to);
    },
    [closePalette, exportAuditCsv, navigate, recordSelection, setQuery, toast]
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (orderedItems.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => getNextPaletteIndex(current, 1, orderedItems.length));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => getNextPaletteIndex(current, -1, orderedItems.length));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      void executeItem(orderedItems[activeIndex]);
    }
  };

  if (user?.role !== 'admin') return null;

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 px-4 pt-14 backdrop-blur-sm sm:pt-20"
          onClick={closePalette}
          role="dialog"
          aria-modal="true"
          aria-label="Admin Command Palette"
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3.5">
              <Search className="h-5 w-5 text-[#D9822B]" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search pages, actions, users, or tickets..."
                aria-label="Command palette search input"
                className="flex-1 bg-transparent text-sm outline-none"
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} className="text-xs font-semibold text-slate-500">
                  Clear
                </button>
              )}
              <button type="button" onClick={closePalette} aria-label="Close command palette" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[420px] overflow-y-auto py-2">
              {!query.trim() && recent.length > 0 && (
                <div className="px-4 pb-2">
                  <div className="flex items-center justify-between py-1">
                    <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <Clock className="h-3 w-3 text-[#D9822B]" /> Recent
                    </span>
                    <button type="button" onClick={() => { setRecent([]); persistRecent([]); }} className="text-[11px] font-semibold text-[#D9822B]">
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recent.map((entry) => {
                      const item = allItems.find((candidate) => candidate.id === entry.id);
                      return item ? (
                        <button key={entry.id} type="button" onClick={() => void executeItem(item)} className="rounded-full border px-3 py-1 text-xs hover:border-[#D9822B]">
                          {entry.title}
                        </button>
                      ) : null;
                    })}
                  </div>
                </div>
              )}

              {loadingRecords && <p className="px-5 py-2 text-xs text-slate-500">Searching users and tickets…</p>}
              {recordError && <p role="alert" className="px-5 py-2 text-xs text-rose-700">{recordError}</p>}

              {orderedItems.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <Command className="mx-auto h-6 w-6 text-[#D9822B]" />
                  <p className="mt-3 text-sm font-semibold">No matching commands or records</p>
                </div>
              ) : (
                GROUP_ORDER.map((group) => {
                  const groupItems = orderedItems.filter((item) => item.group === group);
                  if (groupItems.length === 0) return null;
                  return (
                    <section key={group} className="px-2 py-2">
                      <h2 className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">{group}</h2>
                      {groupItems.map((item) => {
                        const index = orderedItems.indexOf(item);
                        const Icon = item.icon;
                        const active = index === activeIndex;
                        return (
                          <button
                            key={item.id}
                            ref={(element) => { itemRefs.current[index] = element; }}
                            type="button"
                            onMouseEnter={() => setActiveIndex(index)}
                            onClick={() => void executeItem(item)}
                            className={`flex w-full items-center justify-between gap-3 rounded-lg border-l-4 px-3 py-2.5 text-left ${
                              active ? 'border-[#D9822B] bg-amber-50' : 'border-transparent hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-3">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-white text-slate-500">
                                <Icon className="h-4 w-4" />
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate text-xs font-semibold">{item.title}</span>
                                <span className="block truncate text-[11px] text-slate-500">{item.subtitle}</span>
                              </span>
                            </span>
                            <span className="flex items-center gap-2">
                              {item.badge && <span className="rounded border px-2 py-0.5 text-[10px] text-slate-500">{item.badge}</span>}
                              <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
                            </span>
                          </button>
                        );
                      })}
                    </section>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between border-t bg-slate-50 px-4 py-2.5 text-[11px] text-slate-500">
              <span>↑ ↓ Navigate · Enter Open</span>
              <button type="button" onClick={closePalette}>Esc Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AdminCommandPalette;

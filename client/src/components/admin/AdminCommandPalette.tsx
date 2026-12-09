import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  BadgeCheck,
  Bell,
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
  Plus,
  Search,
  Settings,
  ShieldAlert,
  Star,
  Ticket,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useCommandPalette } from '../../context/CommandPaletteContext';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../common/Modal';

type PaletteGroup = 'Admin Pages' | 'Quick Actions' | 'Sample Users & Tickets';
type QuickActionKind =
  | 'add-user'
  | 'adjust-credits'
  | 'publish-announcement'
  | 'export-audit-csv'
  | 'review-mentors';

interface PaletteItem {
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
  timestamp: string;
}

const RECENT_STORAGE_KEY = 'skillswap_admin_recent_searches';
const MAX_RECENT_ITEMS = 5;

const ADMIN_PAGE_ITEMS: PaletteItem[] = [
  {
    id: 'page-overview',
    group: 'Admin Pages',
    title: 'Overview',
    subtitle: 'Executive KPIs, analytics trendlines, and moderation queue',
    keywords: 'dashboard home overview kpis analytics',
    badge: '/admin',
    to: '/admin',
    icon: LayoutDashboard,
  },
  {
    id: 'page-users',
    group: 'Admin Pages',
    title: 'User Management',
    subtitle: 'Manage learners, mentors, roles, and account statuses',
    keywords: 'users members accounts roles profiles suspend',
    badge: '/admin/users',
    to: '/admin/users',
    icon: Users,
  },
  {
    id: 'page-moderation',
    group: 'Admin Pages',
    title: 'Moderation Queue',
    subtitle: 'Review flagged messages, profiles, and skill listings',
    keywords: 'moderation queue reports flags abuse safety',
    badge: '/admin/moderation',
    to: '/admin/moderation',
    icon: ShieldAlert,
  },
  {
    id: 'page-skills',
    group: 'Admin Pages',
    title: 'Skills & Exchanges',
    subtitle: 'Inspect skill categories, swap volume, and completion trends',
    keywords: 'skills exchanges swaps categories analytics marketplace',
    badge: '/admin/analytics',
    to: '/admin/analytics',
    icon: ArrowLeftRight,
  },
  {
    id: 'page-credits',
    group: 'Admin Pages',
    title: 'Credit Ledger',
    subtitle: 'Track credit circulation, escrow locks, and adjustments',
    keywords: 'credits ledger escrow balance transactions wallet',
    badge: '/admin/credits',
    to: '/admin/credits',
    icon: Coins,
  },
  {
    id: 'page-verifications',
    group: 'Admin Pages',
    title: 'Mentor Verifications',
    subtitle: 'Review mentor credentials, portfolios, and verified badges',
    keywords: 'mentor verification credentials portfolio badge approve',
    badge: '/admin/verifications',
    to: '/admin/verifications',
    icon: BadgeCheck,
  },
  {
    id: 'page-reviews',
    group: 'Admin Pages',
    title: 'Reviews & Quality',
    subtitle: 'Monitor session ratings and flagged review disputes',
    keywords: 'reviews quality ratings stars feedback disputes',
    badge: '/admin/reviews',
    to: '/admin/reviews',
    icon: Star,
  },
  {
    id: 'page-reports',
    group: 'Admin Pages',
    title: 'Reports & Exports',
    subtitle: 'Generate downloadable CSV/JSON platform reports',
    keywords: 'reports exports csv json compliance snapshots',
    badge: '/admin/reports',
    to: '/admin/reports',
    icon: Flag,
  },
  {
    id: 'page-announcements',
    group: 'Admin Pages',
    title: 'Announcements',
    subtitle: 'Publish maintenance banners and platform-wide broadcasts',
    keywords: 'announcements banners broadcasts maintenance updates',
    badge: '/admin/announcements',
    to: '/admin/announcements',
    icon: Megaphone,
  },
  {
    id: 'page-support',
    group: 'Admin Pages',
    title: 'Support Desk',
    subtitle: 'Respond to user inquiries and resolve session disputes',
    keywords: 'support desk tickets help sla disputes',
    badge: '/admin/support',
    to: '/admin/support',
    icon: LifeBuoy,
  },
  {
    id: 'page-roles',
    group: 'Admin Pages',
    title: 'Roles & Permissions',
    subtitle: 'Configure granular RBAC controls across admin roles',
    keywords: 'roles permissions rbac access control admin',
    badge: '/admin/roles',
    to: '/admin/roles',
    icon: KeyRound,
  },
  {
    id: 'page-integrations',
    group: 'Admin Pages',
    title: 'Integrations',
    subtitle: 'Manage OAuth connectors and outbound webhooks',
    keywords: 'integrations webhooks google zoom stripe slack github',
    badge: '/admin/integrations',
    to: '/admin/integrations',
    icon: Plug,
  },
  {
    id: 'page-settings',
    group: 'Admin Pages',
    title: 'Settings',
    subtitle: 'Platform feature toggles, rewards, and safety defaults',
    keywords: 'settings configuration feature toggles rewards',
    badge: '/admin/settings',
    to: '/admin/settings',
    icon: Settings,
  },
  {
    id: 'page-audit-logs',
    group: 'Admin Pages',
    title: 'Audit Logs',
    subtitle: 'Immutable administrative actions and compliance trail',
    keywords: 'audit logs security history trail events',
    badge: '/admin/audit-logs',
    to: '/admin/audit-logs',
    icon: FileText,
  },
  {
    id: 'page-health',
    group: 'Admin Pages',
    title: 'System Health',
    subtitle: 'Live API, database, socket, and background worker uptime',
    keywords: 'system health uptime diagnostics database socket latency',
    badge: '/admin/health',
    to: '/admin/health',
    icon: Activity,
  },
];

const QUICK_ACTION_ITEMS: PaletteItem[] = [
  {
    id: 'action-add-user',
    group: 'Quick Actions',
    title: '+ Add New User',
    subtitle: 'Invite or provision a Learner, Mentor, or Admin account',
    keywords: 'add new user create invite account learner mentor',
    badge: 'Modal',
    actionKind: 'add-user',
    icon: UserPlus,
  },
  {
    id: 'action-adjust-credits',
    group: 'Quick Actions',
    title: '+ Adjust User Credits',
    subtitle: 'Grant bonus credits or issue a manual ledger adjustment',
    keywords: 'adjust credits grant deduct bonus ledger balance',
    badge: 'Modal',
    actionKind: 'adjust-credits',
    icon: Coins,
  },
  {
    id: 'action-publish-announcement',
    group: 'Quick Actions',
    title: '+ Publish Announcement',
    subtitle: 'Broadcast an in-app banner or maintenance notice immediately',
    keywords: 'publish announcement broadcast banner notice alert',
    badge: 'Modal',
    actionKind: 'publish-announcement',
    icon: Megaphone,
  },
  {
    id: 'action-export-audit',
    group: 'Quick Actions',
    title: 'Export Audit Logs CSV',
    subtitle: 'Download recent administrative audit trail as a CSV snapshot',
    keywords: 'export audit logs csv download compliance',
    badge: 'Instant CSV',
    actionKind: 'export-audit-csv',
    icon: Download,
  },
  {
    id: 'action-review-mentors',
    group: 'Quick Actions',
    title: 'Review Pending Mentors',
    subtitle: 'Open pending mentor credential & portfolio queue',
    keywords: 'review pending mentors verification approve credentials',
    badge: 'Navigate',
    actionKind: 'review-mentors',
    icon: BadgeCheck,
  },
];

const SAMPLE_RECORD_ITEMS: PaletteItem[] = [
  {
    id: 'record-user-elena',
    group: 'Sample Users & Tickets',
    title: 'Elena Rostova (usr_4287)',
    subtitle: 'Mentor • Technology • 420 Credits • Open profile drawer',
    keywords: 'elena rostova usr_4287 mentor user profile drawer',
    badge: 'User Profile',
    to: '/admin/users?search=Elena%20Rostova',
    icon: Users,
  },
  {
    id: 'record-user-marcus',
    group: 'Sample Users & Tickets',
    title: 'Marcus Vance (usr_3921)',
    subtitle: 'Mentor • Business & Finance • 185 Credits • Open profile drawer',
    keywords: 'marcus vance usr_3921 mentor user profile drawer',
    badge: 'User Profile',
    to: '/admin/users?search=Marcus%20Vance',
    icon: Users,
  },
  {
    id: 'record-user-camille',
    group: 'Sample Users & Tickets',
    title: 'Camille Laurent (usr_5076)',
    subtitle: 'Learner • Design Systems • 95 Credits • Open profile drawer',
    keywords: 'camille laurent usr_5076 learner user profile drawer',
    badge: 'User Profile',
    to: '/admin/users?search=Camille%20Laurent',
    icon: Users,
  },
  {
    id: 'record-ticket-1042',
    group: 'Sample Users & Tickets',
    title: '#SUP-1042 — Credit escrow delayed after session',
    subtitle: 'High Priority • Jordan Patel • Credit Dispute',
    keywords: 'sup-1042 ticket support credit escrow delayed jordan patel',
    badge: 'Support Ticket',
    to: '/admin/support?ticket=SUP-1042',
    icon: Ticket,
  },
  {
    id: 'record-ticket-1039',
    group: 'Sample Users & Tickets',
    title: '#SUP-1039 — Calendar sync authorization loop',
    subtitle: 'Medium Priority • Priya Subramanian • Integrations',
    keywords: 'sup-1039 ticket support calendar sync priya',
    badge: 'Support Ticket',
    to: '/admin/support?ticket=SUP-1039',
    icon: Ticket,
  },
];

const ALL_PALETTE_ITEMS: PaletteItem[] = [
  ...ADMIN_PAGE_ITEMS,
  ...QUICK_ACTION_ITEMS,
  ...SAMPLE_RECORD_ITEMS,
];

const GROUP_ORDER: PaletteGroup[] = [
  'Admin Pages',
  'Quick Actions',
  'Sample Users & Tickets',
];

function loadRecentSearches(): RecentSearchEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT_ITEMS) : [];
  } catch {
    return [];
  }
}

function persistRecentSearches(entries: RecentSearchEntry[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      RECENT_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_RECENT_ITEMS))
    );
  } catch {
    // Ignore storage quota / SSR errors
  }
}

export const AdminCommandPalette: React.FC = () => {
  const { isOpen, query, openPalette, closePalette, togglePalette, setQuery } =
    useCommandPalette();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  const [activeIndex, setActiveIndex] = useState(0);
  const [recentSearches, setRecentSearches] = useState<RecentSearchEntry[]>(() =>
    loadRecentSearches()
  );
  const [activeModal, setActiveModal] = useState<
    null | 'add-user' | 'adjust-credits' | 'publish-announcement'
  >(null);

  // Quick Action Modal form states
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<'learner' | 'mentor' | 'admin'>('learner');

  const [creditTargetUser, setCreditTargetUser] = useState('Elena Rostova (usr_4287)');
  const [creditDelta, setCreditDelta] = useState('25');
  const [creditReason, setCreditReason] = useState('');

  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementAudience, setAnnouncementAudience] = useState('All Users');
  const [announcementBody, setAnnouncementBody] = useState('');

  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Global Ctrl+K / Cmd+K shortcut inside /admin/* routes
  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (!location.pathname.startsWith('/admin')) return;

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setActiveModal(null);
        togglePalette();
      } else if (event.key === 'Escape' && isOpen) {
        event.preventDefault();
        closePalette();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [location.pathname, isOpen, togglePalette, closePalette]);

  // Autofocus search input when palette opens
  useEffect(() => {
    if (!isOpen) return;
    setActiveIndex(0);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 15);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_PALETTE_ITEMS;
    return ALL_PALETTE_ITEMS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [query]);

  // Order flattened list exactly in visual section order for deterministic ArrowUp/ArrowDown navigation
  const orderedFlatItems = useMemo(() => {
    const list: PaletteItem[] = [];
    for (const group of GROUP_ORDER) {
      for (const item of filteredItems) {
        if (item.group === group) {
          list.push(item);
        }
      }
    }
    return list;
  }, [filteredItems]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Keep active keyboard-selected item scrolled into view
  useEffect(() => {
    const target = itemRefs.current[activeIndex];
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  const recordRecentSelection = useCallback((item: PaletteItem) => {
    const entry: RecentSearchEntry = {
      id: item.id,
      title: item.title,
      group: item.group,
      to: item.to,
      actionKind: item.actionKind,
      timestamp: 'Just now',
    };
    setRecentSearches((prev) => {
      const deduped = prev.filter((existing) => existing.id !== item.id);
      const next = [entry, ...deduped].slice(0, MAX_RECENT_ITEMS);
      persistRecentSearches(next);
      return next;
    });
  }, []);

  const triggerAuditCsvDownload = useCallback(() => {
    const csvRows = [
      ['Timestamp', 'Admin', 'Action', 'Target', 'Details'],
      [
        'Dec 9, 2026 11:45 AM',
        'admin@skillswap.com',
        'UPDATE',
        'Platform Settings',
        'Updated session reward credits to 50',
      ],
      [
        'Dec 9, 2026 10:12 AM',
        'admin@skillswap.com',
        'MODERATE',
        'User (usr_3921)',
        'Issued content warning',
      ],
      [
        'Dec 8, 2026 06:30 PM',
        'admin@skillswap.com',
        'SUSPEND',
        'User (usr_4287)',
        'Suspended account for 3 days',
      ],
    ];
    const csvContent = csvRows.map((row) => row.map((v) => `"${v}"`).join(',')).join('\n');
    try {
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'skillswap-audit-logs.csv');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      // Non-browser fallback
    }
    toast.success('Downloaded skillswap-audit-logs.csv snapshot.', 'CSV Exported');
  }, [toast]);

  const executePaletteItem = useCallback(
    (item: PaletteItem) => {
      recordRecentSelection(item);
      closePalette();
      setQuery('');

      if (item.actionKind === 'add-user') {
        setActiveModal('add-user');
        return;
      }
      if (item.actionKind === 'adjust-credits') {
        setActiveModal('adjust-credits');
        return;
      }
      if (item.actionKind === 'publish-announcement') {
        setActiveModal('publish-announcement');
        return;
      }
      if (item.actionKind === 'export-audit-csv') {
        triggerAuditCsvDownload();
        return;
      }
      if (item.actionKind === 'review-mentors') {
        navigate('/admin/verifications');
        toast.info('Opening pending mentor verifications queue.');
        return;
      }

      if (item.to) {
        navigate(item.to);
        if (item.id.startsWith('record-ticket-')) {
          toast.info(`Opened ticket ${item.title.split(' ')[0]}.`);
        }
      }
    },
    [
      recordRecentSelection,
      closePalette,
      setQuery,
      triggerAuditCsvDownload,
      navigate,
      toast,
    ]
  );

  const handlePaletteInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (orderedFlatItems.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % orderedFlatItems.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex(
        (prev) => (prev - 1 + orderedFlatItems.length) % orderedFlatItems.length
      );
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = orderedFlatItems[activeIndex];
      if (target) {
        executePaletteItem(target);
      }
    }
  };

  const handleClearRecent = () => {
    setRecentSearches([]);
    persistRecentSearches([]);
  };

  const handleSubmitAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserEmail.trim()) {
      toast.warning('Please enter both name and email address.');
      return;
    }
    toast.success(
      `Invited ${newUserName.trim()} (${newUserRole}) at ${newUserEmail.trim()}.`,
      'User Added'
    );
    setNewUserName('');
    setNewUserEmail('');
    setActiveModal(null);
  };

  const handleSubmitAdjustCredits = (e: React.FormEvent) => {
    e.preventDefault();
    if (!creditReason.trim()) {
      toast.warning('Please provide a reason note for the credit adjustment.');
      return;
    }
    const amount = Number(creditDelta);
    const formatted = amount >= 0 ? `+${amount}` : String(amount);
    toast.success(
      `Applied ${formatted} credits to ${creditTargetUser}.`,
      'Credits Adjusted'
    );
    setCreditReason('');
    setActiveModal(null);
  };

  const handleSubmitAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementTitle.trim() || !announcementBody.trim()) {
      toast.warning('Please fill in both announcement title and message.');
      return;
    }
    toast.success(
      `Published "${announcementTitle.trim()}" to ${announcementAudience}.`,
      'Announcement Live'
    );
    setAnnouncementTitle('');
    setAnnouncementBody('');
    setActiveModal(null);
  };

  const itemFlatIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    orderedFlatItems.forEach((item, idx) => map.set(item.id, idx));
    return map;
  }, [orderedFlatItems]);

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#0F172A]/60 px-4 pt-14 backdrop-blur-xs sm:pt-20"
          onClick={closePalette}
          role="dialog"
          aria-modal="true"
          aria-label="Admin Command Palette"
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Spotlight Search Header */}
            <div className="flex items-center gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3.5">
              <Search className="h-5 w-5 shrink-0 text-[#D9822B]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handlePaletteInputKeyDown}
                placeholder="Type a command or search Admin pages, actions, users, or #SUP-1042..."
                aria-label="Command palette search input"
                className="flex-1 bg-transparent text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="rounded-md px-2 py-0.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-200/70"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={closePalette}
                aria-label="Close command palette"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Categorized Results */}
            <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100 py-2">
              {/* Recent Searches */}
              {!query.trim() && recentSearches.length > 0 && (
                <div className="px-2 pb-2">
                  <div className="flex items-center justify-between px-3 py-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <Clock className="h-3 w-3 text-[#D9822B]" />
                      Recent Searches
                    </span>
                    <button
                      type="button"
                      onClick={handleClearRecent}
                      className="text-[11px] font-semibold text-[#D9822B] hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 px-3 pt-1">
                    {recentSearches.map((recent) => {
                      const matchingItem = ALL_PALETTE_ITEMS.find(
                        (i) => i.id === recent.id
                      );
                      return (
                        <button
                          key={recent.id}
                          type="button"
                          onClick={() =>
                            matchingItem && executePaletteItem(matchingItem)
                          }
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#0F172A] hover:border-[#D9822B] hover:bg-[#FEF3C7]/40"
                        >
                          <span>{recent.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {orderedFlatItems.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FEF3C7] text-[#D9822B]">
                    <Command className="h-5 w-5" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-[#0F172A]">
                    No matching commands or records
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Try searching for &ldquo;User Management&rdquo;, &ldquo;Adjust User
                    Credits&rdquo;, &ldquo;Elena&rdquo;, or &ldquo;#SUP-1042&rdquo;.
                  </p>
                </div>
              ) : (
                GROUP_ORDER.map((groupName) => {
                  const groupItems = orderedFlatItems.filter(
                    (item) => item.group === groupName
                  );
                  if (groupItems.length === 0) return null;

                  return (
                    <div key={groupName} className="px-2 py-2">
                      <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        {groupName}
                      </div>
                      <div className="space-y-0.5">
                        {groupItems.map((item) => {
                          const flatIdx = itemFlatIndexMap.get(item.id) ?? 0;
                          const isHighlighted = flatIdx === activeIndex;
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.id}
                              ref={(el) => {
                                itemRefs.current[flatIdx] = el;
                              }}
                              type="button"
                              onMouseEnter={() => setActiveIndex(flatIdx)}
                              onClick={() => executePaletteItem(item)}
                              className={`flex w-full items-center justify-between gap-3 rounded-r-xl border-l-4 px-3 py-2.5 text-left transition-colors ${
                                isHighlighted
                                  ? 'border-[#D9822B] bg-[#FEF3C7]/50 text-[#0F172A]'
                                  : 'border-transparent text-slate-700 hover:bg-[#F8FAFC]'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <div
                                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                                    isHighlighted
                                      ? 'border-[#D9822B]/30 bg-[#FEF3C7] text-[#D9822B]'
                                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-500'
                                  }`}
                                >
                                  <Icon className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold text-[#0F172A]">
                                    {item.title}
                                  </p>
                                  <p className="truncate text-[11px] text-slate-500">
                                    {item.subtitle}
                                  </p>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                {item.badge && (
                                  <span
                                    className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                                      isHighlighted
                                        ? 'border-[#D9822B]/30 bg-white text-[#B45309]'
                                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-500'
                                    }`}
                                  >
                                    {item.badge}
                                  </span>
                                )}
                                <ArrowRight
                                  className={`h-3.5 w-3.5 ${
                                    isHighlighted ? 'text-[#D9822B]' : 'text-slate-300'
                                  }`}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Shortcuts Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-[11px] text-slate-500">
              <div className="flex items-center gap-3">
                <span>
                  <kbd className="rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0F172A]">
                    ↑ ↓
                  </kbd>{' '}
                  Navigate
                </span>
                <span>
                  <kbd className="rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0F172A]">
                    Enter
                  </kbd>{' '}
                  Open / Execute
                </span>
              </div>
              <button
                type="button"
                onClick={() => openPalette('')}
                className="text-[11px] text-slate-400 hover:text-[#0F172A]"
              >
                <kbd className="rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0F172A]">
                  Esc
                </kbd>{' '}
                to close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Action Modal: + Add New User */}
      <Modal
        isOpen={activeModal === 'add-user'}
        onClose={() => setActiveModal(null)}
        title="Add New User"
      >
        <form onSubmit={handleSubmitAddUser} className="space-y-4">
          <div>
            <label
              htmlFor="cmd-user-name"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Full Name
            </label>
            <input
              id="cmd-user-name"
              type="text"
              required
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              placeholder="e.g., Priya Nair"
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="cmd-user-email"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Email Address
            </label>
            <input
              id="cmd-user-email"
              type="email"
              required
              value={newUserEmail}
              onChange={(e) => setNewUserEmail(e.target.value)}
              placeholder="priya@skillswap.com"
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="cmd-user-role"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Role
            </label>
            <select
              id="cmd-user-role"
              value={newUserRole}
              onChange={(e) =>
                setNewUserRole(e.target.value as 'learner' | 'mentor' | 'admin')
              }
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-medium text-[#0F172A]"
            >
              <option value="learner">Learner</option>
              <option value="mentor">Mentor</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D9822B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#c27222]"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Account
            </button>
          </div>
        </form>
      </Modal>

      {/* Quick Action Modal: + Adjust User Credits */}
      <Modal
        isOpen={activeModal === 'adjust-credits'}
        onClose={() => setActiveModal(null)}
        title="Adjust User Credits"
      >
        <form onSubmit={handleSubmitAdjustCredits} className="space-y-4">
          <div>
            <label
              htmlFor="cmd-credit-user"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Target User
            </label>
            <input
              id="cmd-credit-user"
              type="text"
              required
              value={creditTargetUser}
              onChange={(e) => setCreditTargetUser(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="cmd-credit-amount"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Credit Amount (+/-)
            </label>
            <input
              id="cmd-credit-amount"
              type="number"
              required
              value={creditDelta}
              onChange={(e) => setCreditDelta(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="cmd-credit-reason"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Reason Note
            </label>
            <input
              id="cmd-credit-reason"
              type="text"
              required
              value={creditReason}
              onChange={(e) => setCreditReason(e.target.value)}
              placeholder="e.g., Session escalation compensation"
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#D9822B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#c27222]"
            >
              Apply Adjustment
            </button>
          </div>
        </form>
      </Modal>

      {/* Quick Action Modal: + Publish Announcement */}
      <Modal
        isOpen={activeModal === 'publish-announcement'}
        onClose={() => setActiveModal(null)}
        title="Publish Announcement"
      >
        <form onSubmit={handleSubmitAnnouncement} className="space-y-4">
          <div>
            <label
              htmlFor="cmd-ann-title"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Announcement Title
            </label>
            <input
              id="cmd-ann-title"
              type="text"
              required
              value={announcementTitle}
              onChange={(e) => setAnnouncementTitle(e.target.value)}
              placeholder="e.g., Scheduled Maintenance Window"
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="cmd-ann-audience"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Target Audience
            </label>
            <select
              id="cmd-ann-audience"
              value={announcementAudience}
              onChange={(e) => setAnnouncementAudience(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-medium text-[#0F172A]"
            >
              <option value="All Users">All Users</option>
              <option value="Learners Only">Learners Only</option>
              <option value="Mentors Only">Mentors Only</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="cmd-ann-body"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Broadcast Message
            </label>
            <textarea
              id="cmd-ann-body"
              rows={3}
              required
              value={announcementBody}
              onChange={(e) => setAnnouncementBody(e.target.value)}
              placeholder="Share details shown in the top app banner..."
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D9822B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#c27222]"
            >
              <Bell className="h-3.5 w-3.5" />
              Publish Now
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};

export default AdminCommandPalette;

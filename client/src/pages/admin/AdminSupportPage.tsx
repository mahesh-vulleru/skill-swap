import React, { useMemo, useState } from 'react';
import {
  LifeBuoy,
  Search,
  Clock,
  AlertCircle,
  CheckCircle2,
  Send,
  Link2,
  X,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { useToast } from '../../context/ToastContext';

type TicketPriority = 'High' | 'Medium' | 'Low';
type TicketStatus = 'Open' | 'In Progress' | 'Resolved';
type TicketCategory =
  | 'Credit Dispute'
  | 'Session Issue'
  | 'Account & Billing'
  | 'Bug Report';

type StatusFilter = 'All' | TicketStatus;
type CategoryFilter = 'All Categories' | TicketCategory;

interface TicketMessage {
  id: string;
  senderRole: 'user' | 'support';
  senderName: string;
  timestamp: string;
  body: string;
}

interface SupportTicket {
  id: string;
  subject: string;
  userName: string;
  userEmail: string;
  userRole: 'Learner' | 'Mentor' | 'Learner + Mentor';
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  lastUpdated: string;
  linkedRef: {
    referenceId: string;
    type: 'Session' | 'Exchange' | 'Account';
    skill: string;
    date: string;
    creditsInvolved: number;
  };
  messages: TicketMessage[];
}

const CANNED_RESPONSES: Array<{ label: string; text: string }> = [
  {
    label: 'Credit Refund Issued',
    text: 'Hi there, we have reviewed your session log and issued a full credit refund back to your SkillSwap wallet. You should see the updated balance immediately.',
  },
  {
    label: 'Session Rescheduled',
    text: 'We have coordinated with your exchange partner and unlocked the scheduling slot so you can pick a new time without any penalty.',
  },
  {
    label: 'Request More Details',
    text: 'Thanks for reaching out! Could you share a screenshot or the exact session timestamp so our engineering team can investigate further?',
  },
  {
    label: 'Issue Resolved',
    text: 'Our team has resolved the underlying issue on your account. Please refresh your dashboard and let us know if anything else comes up.',
  },
];

const INITIAL_TICKETS: SupportTicket[] = [
  {
    id: '#SUP-1042',
    subject: 'Credits locked in escrow after mentor cancelled session',
    userName: 'Marcus Vance',
    userEmail: 'marcus@skillswap.com',
    userRole: 'Learner',
    category: 'Credit Dispute',
    priority: 'High',
    status: 'Open',
    lastUpdated: '14 min ago',
    linkedRef: {
      referenceId: 'EXCH-3194',
      type: 'Exchange',
      skill: 'Figma UI/UX & Design Systems',
      date: 'Dec 08, 2026 • 6:00 PM',
      creditsInvolved: 20,
    },
    messages: [
      {
        id: 'm-1',
        senderRole: 'user',
        senderName: 'Marcus Vance',
        timestamp: '10:12 AM',
        body: 'Hi Support, my mentor rescheduled last minute and cancelled the slot, but 20 credits are still locked in escrow on EXCH-3194.',
      },
      {
        id: 'm-2',
        senderRole: 'support',
        senderName: 'SkillSwap Support',
        timestamp: '10:25 AM',
        body: 'Thanks for flagging this, Marcus! Checking the escrow lock ledger for EXCH-3194 now.',
      },
    ],
  },
  {
    id: '#SUP-1041',
    subject: 'Google Meet link did not generate for confirmed session',
    userName: 'Elena Rostova',
    userEmail: 'elena@skillswap.com',
    userRole: 'Mentor',
    category: 'Session Issue',
    priority: 'High',
    status: 'In Progress',
    lastUpdated: '32 min ago',
    linkedRef: {
      referenceId: 'SESS-4821',
      type: 'Session',
      skill: 'Design Tokens & Component Libraries',
      date: 'Dec 09, 2026 • 5:00 PM',
      creditsInvolved: 10,
    },
    messages: [
      {
        id: 'm-3',
        senderRole: 'user',
        senderName: 'Elena Rostova',
        timestamp: '09:50 AM',
        body: 'My upcoming 5 PM session shows Confirmed, but the Google Meet link field is blank.',
      },
    ],
  },
  {
    id: '#SUP-1040',
    subject: 'Unable to update mentor availability timezone to PST',
    userName: 'Priya Nair',
    userEmail: 'priya.nair@example.com',
    userRole: 'Mentor',
    category: 'Bug Report',
    priority: 'High',
    status: 'Open',
    lastUpdated: '1 hour ago',
    linkedRef: {
      referenceId: 'ACC-6104',
      type: 'Account',
      skill: 'Kubernetes & Cloud Architecture',
      date: 'Dec 09, 2026',
      creditsInvolved: 0,
    },
    messages: [
      {
        id: 'm-4',
        senderRole: 'user',
        senderName: 'Priya Nair',
        timestamp: '09:15 AM',
        body: 'Every time I select America/Los_Angeles and click Save, it reverts back to UTC.',
      },
    ],
  },
  {
    id: '#SUP-1039',
    subject: 'Welcome bonus credits missing after email verification',
    userName: 'Devon Brooks',
    userEmail: 'devon.brooks@example.com',
    userRole: 'Learner',
    category: 'Account & Billing',
    priority: 'Medium',
    status: 'Open',
    lastUpdated: '2 hours ago',
    linkedRef: {
      referenceId: 'ACC-3921',
      type: 'Account',
      skill: 'Python & Data Analysis',
      date: 'Dec 08, 2026',
      creditsInvolved: 30,
    },
    messages: [
      {
        id: 'm-5',
        senderRole: 'user',
        senderName: 'Devon Brooks',
        timestamp: '08:20 AM',
        body: 'I signed up via the 30 free credits promo link, but my wallet balance shows 0.',
      },
    ],
  },
  {
    id: '#SUP-1038',
    subject: 'Partner marked session completed early before Q&A',
    userName: 'Sarah Chen',
    userEmail: 'sarah@skillswap.com',
    userRole: 'Learner + Mentor',
    category: 'Session Issue',
    priority: 'Medium',
    status: 'In Progress',
    lastUpdated: '3 hours ago',
    linkedRef: {
      referenceId: 'SESS-4790',
      type: 'Session',
      skill: 'Premiere Pro & Motion Graphics',
      date: 'Dec 07, 2026 • 7:00 PM',
      creditsInvolved: 15,
    },
    messages: [
      {
        id: 'm-6',
        senderRole: 'user',
        senderName: 'Sarah Chen',
        timestamp: 'Yesterday',
        body: 'We agreed to finish the final 20 minutes tomorrow, can the session status be reopened?',
      },
    ],
  },
  {
    id: '#SUP-1037',
    subject: 'Duplicate credit deduction on concurrent booking click',
    userName: 'Alex Rivera',
    userEmail: 'test@skillswap.com',
    userRole: 'Learner + Mentor',
    category: 'Credit Dispute',
    priority: 'Medium',
    status: 'Open',
    lastUpdated: '4 hours ago',
    linkedRef: {
      referenceId: 'EXCH-3150',
      type: 'Exchange',
      skill: 'React & TypeScript',
      date: 'Dec 07, 2026',
      creditsInvolved: 20,
    },
    messages: [
      {
        id: 'm-7',
        senderRole: 'user',
        senderName: 'Alex Rivera',
        timestamp: 'Yesterday',
        body: 'My browser refreshed during booking and it looks like 20 credits were deducted twice.',
      },
    ],
  },
  {
    id: '#SUP-1036',
    subject: 'Request to merge two skill tags on profile page',
    userName: 'Liam Carter',
    userEmail: 'liam.carter@example.com',
    userRole: 'Mentor',
    category: 'Account & Billing',
    priority: 'Low',
    status: 'Open',
    lastUpdated: '5 hours ago',
    linkedRef: {
      referenceId: 'ACC-4287',
      type: 'Account',
      skill: 'Video Editing',
      date: 'Dec 07, 2026',
      creditsInvolved: 0,
    },
    messages: [
      {
        id: 'm-8',
        senderRole: 'user',
        senderName: 'Liam Carter',
        timestamp: 'Yesterday',
        body: 'Can I consolidate "Premiere" and "Premiere Pro" on my mentor card?',
      },
    ],
  },
  {
    id: '#SUP-1035',
    subject: 'Chat notification badge stays unread after reading',
    userName: 'Elena Rostova',
    userEmail: 'elena@skillswap.com',
    userRole: 'Mentor',
    category: 'Bug Report',
    priority: 'Low',
    status: 'In Progress',
    lastUpdated: '6 hours ago',
    linkedRef: {
      referenceId: 'ACC-1042',
      type: 'Account',
      skill: 'Figma UI/UX',
      date: 'Dec 07, 2026',
      creditsInvolved: 0,
    },
    messages: [
      {
        id: 'm-9',
        senderRole: 'user',
        senderName: 'Elena Rostova',
        timestamp: 'Yesterday',
        body: 'Sometimes the header bell stays at 1 unread until I reload the page.',
      },
    ],
  },
  {
    id: '#SUP-1034',
    subject: 'Verified Mentor badge unlock confirmation',
    userName: 'Sarah Chen',
    userEmail: 'sarah@skillswap.com',
    userRole: 'Learner + Mentor',
    category: 'Account & Billing',
    priority: 'Low',
    status: 'Resolved',
    lastUpdated: '1 day ago',
    linkedRef: {
      referenceId: 'ACC-5076',
      type: 'Account',
      skill: 'Python & Data Analysis',
      date: 'Dec 06, 2026',
      creditsInvolved: 25,
    },
    messages: [
      {
        id: 'm-10',
        senderRole: 'user',
        senderName: 'Sarah Chen',
        timestamp: 'Dec 06',
        body: 'I redeemed 25 credits for the Verified Mentor perk — how long until it displays?',
      },
      {
        id: 'm-11',
        senderRole: 'support',
        senderName: 'SkillSwap Support',
        timestamp: 'Dec 06',
        body: 'Your Verified Mentor badge is now active on your public profile!',
      },
    ],
  },
];

const PRIORITY_BADGE_MAP: Record<TicketPriority, string> = {
  High: 'bg-rose-50 text-rose-700 border border-rose-200/80',
  Medium: 'bg-[#FEF3C7] text-[#D9822B] border border-[#D9822B]/25',
  Low: 'bg-slate-100 text-slate-600 border border-[#E2E8F0]',
};

const STATUS_PILL_MAP: Record<TicketStatus, string> = {
  Open: 'bg-[#FEF3C7] text-[#D9822B]',
  'In Progress': 'bg-blue-50 text-blue-700',
  Resolved: 'bg-[#DCFCE7] text-[#16A34A]',
};

const STATUS_OPTIONS: StatusFilter[] = ['All', 'Open', 'In Progress', 'Resolved'];

export const AdminSupportPage: React.FC = () => {
  const toast = useToast();

  const [tickets, setTickets] = useState<SupportTicket[]>(INITIAL_TICKETS);
  const [selectedId, setSelectedId] = useState<string>(INITIAL_TICKETS[0].id);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [categoryFilter, setCategoryFilter] =
    useState<CategoryFilter>('All Categories');

  const [replyText, setReplyText] = useState<string>('');
  const [selectedCanned, setSelectedCanned] = useState<string>('');

  const openTicketsCount = useMemo(
    () => tickets.filter((t) => t.status !== 'Resolved').length,
    [tickets]
  );
  const highPriorityCount = useMemo(
    () =>
      tickets.filter((t) => t.status !== 'Resolved' && t.priority === 'High')
        .length,
    [tickets]
  );

  const filteredTickets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (categoryFilter !== 'All Categories' && t.category !== categoryFilter) {
        return false;
      }
      if (q) {
        const hit =
          t.id.toLowerCase().includes(q) ||
          t.userName.toLowerCase().includes(q) ||
          t.userEmail.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [tickets, searchTerm, statusFilter, categoryFilter]);

  const activeTicket =
    tickets.find((t) => t.id === selectedId) || filteredTickets[0] || tickets[0];

  const handleSelectCanned = (label: string) => {
    setSelectedCanned(label);
    const found = CANNED_RESPONSES.find((c) => c.label === label);
    if (found) {
      setReplyText(found.text);
    }
  };

  const handleSendReply = (markResolved: boolean) => {
    if (!activeTicket) return;
    const trimmed = replyText.trim();
    if (!trimmed) {
      toast.error('Please enter a reply message before sending.');
      return;
    }

    const nextStatus: TicketStatus = markResolved
      ? 'Resolved'
      : activeTicket.status === 'Open'
      ? 'In Progress'
      : activeTicket.status;

    const newMsg: TicketMessage = {
      id: `msg-${Date.now()}`,
      senderRole: 'support',
      senderName: 'Admin Support',
      timestamp: 'Just now',
      body: trimmed,
    };

    setTickets((prev) =>
      prev.map((t) =>
        t.id === activeTicket.id
          ? {
              ...t,
              status: nextStatus,
              lastUpdated: 'Just now',
              messages: [...t.messages, newMsg],
            }
          : t
      )
    );

    setReplyText('');
    setSelectedCanned('');

    if (markResolved) {
      toast.success(
        `Reply sent and ${activeTicket.id} marked Resolved.`,
        'Ticket Resolved'
      );
    } else {
      toast.info(`Reply sent to ${activeTicket.userName}.`, 'Reply Sent');
    }
  };

  const renderInspectorContent = (ticket: SupportTicket) => (
    <div className="flex flex-col h-full">
      {/* Inspector Header */}
      <div className="p-5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-[#D9822B]">
              {ticket.id}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                PRIORITY_BADGE_MAP[ticket.priority]
              }`}
            >
              {ticket.priority}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                STATUS_PILL_MAP[ticket.status]
              }`}
            >
              {ticket.status}
            </span>
          </div>
          <h3 className="text-base font-bold text-[#0F172A] mt-2 leading-snug font-['Plus_Jakarta_Sans']">
            {ticket.subject}
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            {ticket.userName} ({ticket.userRole}) • {ticket.userEmail} •{' '}
            <span className="font-medium text-[#0F172A]">{ticket.category}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setMobileDrawerOpen(false)}
          aria-label="Close ticket inspector"
          className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-200/70 lg:hidden"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Linked Session / Exchange Metadata Card */}
      <div className="px-5 pt-4">
        <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <Link2 className="w-3 h-3" /> {ticket.linkedRef.type} ID
            </span>
            <p className="font-mono font-bold text-[#0F172A] mt-0.5">
              {ticket.linkedRef.referenceId}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-slate-400 block">Skill Topic</span>
            <p className="font-semibold text-[#0F172A] mt-0.5 truncate">
              {ticket.linkedRef.skill}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-slate-400 block">Schedule / Date</span>
            <p className="font-medium text-slate-600 mt-0.5 truncate">
              {ticket.linkedRef.date}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-slate-400 block">Credits Involved</span>
            <p className="font-bold text-[#D9822B] mt-0.5 tabular-nums">
              {ticket.linkedRef.creditsInvolved} CR
            </p>
          </div>
        </div>
      </div>

      {/* Message History */}
      <div className="flex-1 overflow-y-auto p-5 space-y-3 max-h-[340px]">
        {ticket.messages.map((msg) => {
          const isSupport = msg.senderRole === 'support';
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${
                isSupport ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                  isSupport
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A]'
                }`}
              >
                <div className="flex items-center justify-between gap-4 mb-1">
                  <span
                    className={`font-bold text-[11px] ${
                      isSupport ? 'text-[#D9822B]' : 'text-[#0F172A]'
                    }`}
                  >
                    {msg.senderName}
                  </span>
                  <span
                    className={`text-[10px] ${
                      isSupport ? 'text-slate-400' : 'text-slate-400'
                    }`}
                  >
                    {msg.timestamp}
                  </span>
                </div>
                <p>{msg.body}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Reply Composer */}
      <div className="p-5 border-t border-[#E2E8F0] bg-[#F8FAFC] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <label
            htmlFor="support-canned-response"
            className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#D9822B]" />
            Quick Canned Response
          </label>

          <select
            id="support-canned-response"
            value={selectedCanned}
            onChange={(e) => handleSelectCanned(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#D9822B]"
          >
            <option value="">Insert template...</option>
            {CANNED_RESPONSES.map((c) => (
              <option key={c.label} value={c.label}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <textarea
          rows={3}
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder={`Reply to ${ticket.userName}...`}
          aria-label="Ticket reply message"
          className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs text-[#0F172A] placeholder-slate-400 focus:outline-none focus:border-[#D9822B] focus:ring-2 focus:ring-[#D9822B]/20"
        />

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => handleSendReply(false)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] hover:bg-slate-50 text-xs font-semibold text-[#0F172A] transition-colors"
          >
            <Send className="w-3.5 h-3.5 text-slate-500" />
            Send Reply
          </button>
          <button
            type="button"
            onClick={() => handleSendReply(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D9822B] hover:bg-[#B8691D] text-white text-xs font-semibold shadow-2xs transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Send Reply &amp; Mark Resolved
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <AdminHeader
        title="Support & Help Desk"
        subtitle="Respond to user inquiries, resolve session disputes, and track ticket SLA status"
      />

      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        {/* Page Header & Compact Summary Strip */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight font-['Plus_Jakarta_Sans']">
              Support &amp; Help Desk
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Respond to user inquiries, resolve session disputes, and track ticket SLA status
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FEF3C7] text-[#D9822B] border border-[#D9822B]/25 text-xs font-bold">
              <LifeBuoy className="w-3.5 h-3.5" />
              {openTicketsCount} Open Tickets
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold">
              <AlertCircle className="w-3.5 h-3.5" />
              {highPriorityCount} High Priority
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#DCFCE7] text-[#16A34A] border border-[#16A34A]/20 text-xs font-bold">
              <Clock className="w-3.5 h-3.5" />
              Avg Response: 1h 40m
            </span>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by ticket ID, user, or subject..."
              aria-label="Search support tickets"
              className="w-full pl-10 pr-4 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs text-[#0F172A] placeholder-slate-400 focus:outline-none focus:border-[#D9822B] focus:ring-2 focus:ring-[#D9822B]/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 justify-between lg:justify-end">
            <div
              role="group"
              aria-label="Filter by ticket status"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]"
            >
              {STATUS_OPTIONS.map((opt) => {
                const active = statusFilter === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(opt)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      active
                        ? 'bg-[#FEF3C7] text-[#D9822B] border border-[#D9822B]/30 font-bold'
                        : 'text-slate-600 hover:text-[#0F172A] border border-transparent'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as CategoryFilter)
              }
              aria-label="Filter by ticket category"
              className="px-3.5 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#D9822B]"
            >
              <option value="All Categories">All Categories</option>
              <option value="Credit Dispute">Credit Dispute</option>
              <option value="Session Issue">Session Issue</option>
              <option value="Account & Billing">Account &amp; Billing</option>
              <option value="Bug Report">Bug Report</option>
            </select>
          </div>
        </div>

        {/* Split-View Help Desk Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Ticket Queue */}
          <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden">
            <div className="px-4 py-3.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between text-xs">
              <span className="font-bold text-[#0F172A]">Ticket Queue</span>
              <span className="text-slate-500 font-medium">
                {filteredTickets.length} tickets
              </span>
            </div>

            {filteredTickets.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No tickets match the current search or filters.
              </div>
            ) : (
              <ul className="divide-y divide-[#E2E8F0] max-h-[680px] overflow-y-auto">
                {filteredTickets.map((ticket) => {
                  const isSelected = activeTicket?.id === ticket.id;
                  return (
                    <li key={ticket.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(ticket.id);
                          setMobileDrawerOpen(true);
                        }}
                        className={`w-full text-left p-4 transition-colors hover:bg-[#F8FAFC] ${
                          isSelected
                            ? 'bg-[#FEF3C7]/25 border-l-4 border-l-[#D9822B]'
                            : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#D9822B]">
                              {ticket.id}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                PRIORITY_BADGE_MAP[ticket.priority]
                              }`}
                            >
                              {ticket.priority}
                            </span>
                          </div>

                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              STATUS_PILL_MAP[ticket.status]
                            }`}
                          >
                            {ticket.status}
                          </span>
                        </div>

                        <p className="text-xs sm:text-sm font-bold text-[#0F172A] mt-2 line-clamp-1">
                          {ticket.subject}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-[11px] text-slate-500">
                          <span className="truncate">
                            <strong className="text-[#0F172A]">{ticket.userName}</strong>{' '}
                            • {ticket.userRole}
                          </span>
                          <span className="inline-flex items-center gap-1 shrink-0">
                            <Clock className="w-3 h-3" />
                            {ticket.lastUpdated}
                          </span>
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          <span className="px-2 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[10px] font-semibold text-slate-600">
                            {ticket.category}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                            <MessageSquare className="w-3 h-3" />
                            {ticket.messages.length}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Right Panel: Ticket Thread Inspector (Desktop) */}
          <div className="hidden lg:block lg:col-span-7 bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden sticky top-24">
            {activeTicket ? (
              renderInspectorContent(activeTicket)
            ) : (
              <div className="p-12 text-center text-xs text-slate-400">
                Select a ticket from the queue to inspect its thread.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Slide-Over Ticket Thread Drawer */}
      {mobileDrawerOpen && activeTicket && (
        <div className="fixed inset-0 z-50 flex justify-end lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            aria-label="Support Ticket Inspector Drawer"
            className="relative z-10 w-full max-w-md bg-[#FFFFFF] h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col overflow-hidden"
          >
            {renderInspectorContent(activeTicket)}
          </aside>
        </div>
      )}
    </div>
  );
};

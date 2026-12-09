import React, { useMemo, useState } from 'react';
import {
  Coins,
  Lock,
  Sparkles,
  SlidersHorizontal,
  Search,
  Eye,
  Plus,
  Clock,
  Hash,
  UserCheck,
  Link2,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { useToast } from '../../context/ToastContext';

type LedgerTxType =
  | 'Session Reward'
  | 'Escrow Lock'
  | 'Escrow Release'
  | 'Welcome Bonus'
  | 'Admin Adjustment';

type TypeFilterValue = 'all' | LedgerTxType;
type DateRangeValue = '7d' | '30d' | 'all';

interface LedgerTransaction {
  id: string;
  timestamp: string;
  daysAgo: number;
  userName: string;
  userRole: 'Mentor' | 'Learner' | 'Learner + Mentor';
  userEmail: string;
  type: LedgerTxType;
  amount: number;
  balanceAfter: number;
  reason: string;
  linkedReferenceId: string;
  linkedReferenceType: 'Session' | 'Exchange' | 'Onboarding' | 'Admin Action';
  metadata: Record<string, unknown>;
}

const INITIAL_TRANSACTIONS: LedgerTransaction[] = [
  {
    id: 'TX-90481',
    timestamp: 'Dec 9, 2026, 09:45 AM',
    daysAgo: 0,
    userName: 'Elena Rostova',
    userRole: 'Mentor',
    userEmail: 'elena@skillswap.com',
    type: 'Session Reward',
    amount: 10,
    balanceAfter: 255,
    reason: 'Completed 60m Figma UI/UX mentorship session',
    linkedReferenceId: 'SESS-4821',
    linkedReferenceType: 'Session',
    metadata: { sessionDurationMin: 60, learner: 'Marcus Vance', rating: 5.0 },
  },
  {
    id: 'TX-90479',
    timestamp: 'Dec 8, 2026, 06:15 PM',
    daysAgo: 1,
    userName: 'Marcus Vance',
    userRole: 'Learner',
    userEmail: 'marcus@skillswap.com',
    type: 'Escrow Lock',
    amount: -20,
    balanceAfter: 60,
    reason: 'Reserved credits for upcoming React & TypeScript swap',
    linkedReferenceId: 'EXCH-3194',
    linkedReferenceType: 'Exchange',
    metadata: { partner: 'Elena Rostova', escrowHoldHours: 48 },
  },
  {
    id: 'TX-90472',
    timestamp: 'Dec 7, 2026, 04:30 PM',
    daysAgo: 2,
    userName: 'Sarah Chen',
    userRole: 'Learner + Mentor',
    userEmail: 'sarah@skillswap.com',
    type: 'Escrow Release',
    amount: 20,
    balanceAfter: 185,
    reason: 'Escrow released after verified Python & Pandas session',
    linkedReferenceId: 'EXCH-3162',
    linkedReferenceType: 'Exchange',
    metadata: { releasedFrom: 'EXCH-3162', verifiedByBoth: true },
  },
  {
    id: 'TX-90465',
    timestamp: 'Dec 6, 2026, 11:10 AM',
    daysAgo: 3,
    userName: 'Devon Brooks',
    userRole: 'Learner',
    userEmail: 'devon.brooks@example.com',
    type: 'Welcome Bonus',
    amount: 30,
    balanceAfter: 30,
    reason: 'New member signup welcome learning credits',
    linkedReferenceId: 'ONB-7712',
    linkedReferenceType: 'Onboarding',
    metadata: { campaign: 'DEFAULT_WELCOME_30', verifiedEmail: true },
  },
  {
    id: 'TX-90451',
    timestamp: 'Dec 4, 2026, 02:22 PM',
    daysAgo: 5,
    userName: 'Priya Nair',
    userRole: 'Mentor',
    userEmail: 'priya.nair@example.com',
    type: 'Admin Adjustment',
    amount: 50,
    balanceAfter: 180,
    reason: 'Compensation for platform downtime during live workshop',
    linkedReferenceId: 'ADM-2041',
    linkedReferenceType: 'Admin Action',
    metadata: { actor: 'admin@skillswap.com', ticketId: 'SUP-884' },
  },
  {
    id: 'TX-90398',
    timestamp: 'Nov 24, 2026, 05:40 PM',
    daysAgo: 15,
    userName: 'Liam Carter',
    userRole: 'Mentor',
    userEmail: 'liam.carter@example.com',
    type: 'Admin Adjustment',
    amount: -15,
    balanceAfter: 15,
    reason: 'Policy adjustment for verified session no-show refund',
    linkedReferenceId: 'ADM-1988',
    linkedReferenceType: 'Admin Action',
    metadata: { actor: 'admin@skillswap.com', reportId: 'rep-104' },
  },
  {
    id: 'TX-90211',
    timestamp: 'Oct 29, 2026, 01:05 PM',
    daysAgo: 41,
    userName: 'Alex Rivera',
    userRole: 'Learner + Mentor',
    userEmail: 'test@skillswap.com',
    type: 'Session Reward',
    amount: 10,
    balanceAfter: 40,
    reason: 'Completed TypeScript generics peer coaching session',
    linkedReferenceId: 'SESS-4102',
    linkedReferenceType: 'Session',
    metadata: { sessionDurationMin: 60, learner: 'Devon Brooks', rating: 4.9 },
  },
];

const TYPE_BADGE_MAP: Record<LedgerTxType, string> = {
  'Session Reward': 'bg-[#DCFCE7] text-[#16A34A] border border-[#16A34A]/20',
  'Escrow Lock': 'bg-slate-100 text-slate-700 border border-[#E2E8F0]',
  'Escrow Release': 'bg-blue-50 text-blue-700 border border-blue-200/80',
  'Welcome Bonus': 'bg-indigo-50 text-indigo-700 border border-indigo-200/80',
  'Admin Adjustment': 'bg-[#FEF3C7] text-[#D9822B] border border-[#D9822B]/25',
};

const TYPE_FILTER_PILLS: Array<{ value: TypeFilterValue; label: string }> = [
  { value: 'all', label: 'All Types' },
  { value: 'Session Reward', label: 'Session Reward' },
  { value: 'Escrow Lock', label: 'Escrow Lock' },
  { value: 'Escrow Release', label: 'Escrow Release' },
  { value: 'Welcome Bonus', label: 'Welcome Bonus' },
  { value: 'Admin Adjustment', label: 'Admin Adjustment' },
];

const USER_DIRECTORY: Array<{
  name: string;
  role: 'Mentor' | 'Learner' | 'Learner + Mentor';
  email: string;
  balance: number;
}> = [
  { name: 'Elena Rostova', role: 'Mentor', email: 'elena@skillswap.com', balance: 255 },
  { name: 'Marcus Vance', role: 'Learner', email: 'marcus@skillswap.com', balance: 60 },
  { name: 'Sarah Chen', role: 'Learner + Mentor', email: 'sarah@skillswap.com', balance: 185 },
  { name: 'Priya Nair', role: 'Mentor', email: 'priya.nair@example.com', balance: 180 },
  { name: 'Devon Brooks', role: 'Learner', email: 'devon.brooks@example.com', balance: 30 },
  { name: 'Alex Rivera', role: 'Learner + Mentor', email: 'test@skillswap.com', balance: 40 },
];

const PAGE_SIZE = 6;

export const AdminCreditsLedgerPage: React.FC = () => {
  const toast = useToast();

  const [transactions, setTransactions] =
    useState<LedgerTransaction[]>(INITIAL_TRANSACTIONS);
  const [totalCirculation, setTotalCirculation] = useState<number>(126340);
  const [escrowedActive] = useState<number>(4280);
  const [rewardsIssued30d] = useState<number>(18950);
  const [manualAdjustments30d, setManualAdjustments30d] = useState<number>(640);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<TypeFilterValue>('all');
  const [dateRange, setDateRange] = useState<DateRangeValue>('30d');
  const [page, setPage] = useState<number>(1);

  const [selectedTx, setSelectedTx] = useState<LedgerTransaction | null>(null);

  // Adjust Credits Modal state
  const [adjustOpen, setAdjustOpen] = useState<boolean>(false);
  const [targetEmail, setTargetEmail] = useState<string>(USER_DIRECTORY[0].email);
  const [adjustDirection, setAdjustDirection] = useState<'grant' | 'deduct'>('grant');
  const [adjustAmount, setAdjustAmount] = useState<string>('25');
  const [adjustReason, setAdjustReason] = useState<string>('');
  const [adjustError, setAdjustError] = useState<string | null>(null);

  const filteredTransactions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (dateRange === '7d' && tx.daysAgo > 7) return false;
      if (dateRange === '30d' && tx.daysAgo > 30) return false;

      if (q) {
        const hit =
          tx.id.toLowerCase().includes(q) ||
          tx.userName.toLowerCase().includes(q) ||
          tx.userEmail.toLowerCase().includes(q) ||
          tx.reason.toLowerCase().includes(q) ||
          tx.linkedReferenceId.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [transactions, searchTerm, typeFilter, dateRange]);

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedTransactions = filteredTransactions.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAdjustError(null);

    const numericAmount = Math.floor(Number(adjustAmount));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setAdjustError('Please enter a positive whole credit amount greater than 0.');
      return;
    }

    const trimmedReason = adjustReason.trim();
    if (trimmedReason.length < 4) {
      setAdjustError('A mandatory reason note (at least 4 characters) is required.');
      return;
    }

    const userEntry =
      USER_DIRECTORY.find((u) => u.email === targetEmail) || USER_DIRECTORY[0];
    const latestUserTx = transactions.find((t) => t.userEmail === userEntry.email);
    const currentBalance = latestUserTx ? latestUserTx.balanceAfter : userEntry.balance;

    const delta = adjustDirection === 'grant' ? numericAmount : -numericAmount;
    const nextBalance = Math.max(0, currentBalance + delta);
    const actualDelta = nextBalance - currentBalance;

    const newTx: LedgerTransaction = {
      id: `TX-${Math.floor(90500 + Math.random() * 9000)}`,
      timestamp: 'Just now',
      daysAgo: 0,
      userName: userEntry.name,
      userRole: userEntry.role,
      userEmail: userEntry.email,
      type: 'Admin Adjustment',
      amount: actualDelta,
      balanceAfter: nextBalance,
      reason: trimmedReason,
      linkedReferenceId: `ADM-${Math.floor(2100 + Math.random() * 800)}`,
      linkedReferenceType: 'Admin Action',
      metadata: {
        actor: 'admin@skillswap.com',
        direction: adjustDirection,
        requestedAmount: numericAmount,
        balanceBefore: currentBalance,
        balanceAfter: nextBalance,
      },
    };

    setTransactions((prev) => [newTx, ...prev]);
    setTotalCirculation((prev) => Math.max(0, prev + actualDelta));
    setManualAdjustments30d((prev) => prev + Math.abs(actualDelta));
    setPage(1);
    setAdjustOpen(false);
    setAdjustReason('');
    setAdjustAmount('25');

    toast.success(
      `${actualDelta >= 0 ? '+' : ''}${actualDelta} credits applied to ${userEntry.name}.`,
      'Credits Adjusted'
    );
  };

  const summaryMetrics = [
    {
      id: 'circulation',
      label: 'Total Credits in Circulation',
      value: totalCirculation.toLocaleString('en-US'),
      icon: <Coins className="w-5 h-5" />,
    },
    {
      id: 'escrow',
      label: 'Escrowed in Active Exchanges',
      value: escrowedActive.toLocaleString('en-US'),
      icon: <Lock className="w-5 h-5" />,
    },
    {
      id: 'rewards',
      label: 'Session Rewards Issued (30D)',
      value: rewardsIssued30d.toLocaleString('en-US'),
      icon: <Sparkles className="w-5 h-5" />,
    },
    {
      id: 'adjustments',
      label: 'Manual Adjustments (30D)',
      value: manualAdjustments30d.toLocaleString('en-US'),
      icon: <SlidersHorizontal className="w-5 h-5" />,
    },
  ];

  const startIndex =
    filteredTransactions.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(safePage * PAGE_SIZE, filteredTransactions.length);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <AdminHeader
        title="Credit Economy & Ledger"
        subtitle="Track credit circulation, escrow balances, session rewards, and manual adjustments"
      />

      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        {/* Page Header & Top Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight font-['Plus_Jakarta_Sans']">
              Credit Economy &amp; Ledger
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Track credit circulation, escrow balances, session rewards, and manual adjustments
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setAdjustError(null);
              setAdjustOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D9822B] hover:bg-[#B8691D] text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>+ Adjust Credits</span>
          </button>
        </div>

        {/* Summary Metric Strip (4 Compact Cards) */}
        <section
          aria-label="Credit economy metrics"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5"
        >
          {summaryMetrics.map((metric) => (
            <div
              key={metric.id}
              className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 shadow-sm flex items-center gap-4"
            >
              <div className="w-11 h-11 rounded-xl bg-[#FEF3C7] text-[#D9822B] flex items-center justify-center shrink-0">
                {metric.icon}
              </div>
              <div className="min-w-0">
                <div className="text-xl sm:text-2xl font-extrabold text-[#0F172A] tabular-nums leading-tight font-['Plus_Jakarta_Sans']">
                  {metric.value}
                </div>
                <p className="text-xs font-medium text-slate-500 mt-0.5 truncate">
                  {metric.label}
                </p>
              </div>
            </div>
          ))}
        </section>

        {/* Filter & Search Toolbar */}
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-4 space-y-3.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by transaction ID, user, or reason..."
                aria-label="Search credit transactions"
                className="w-full pl-10 pr-4 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs text-[#0F172A] placeholder-slate-400 focus:outline-none focus:border-[#D9822B] focus:ring-2 focus:ring-[#D9822B]/20"
              />
            </div>

            <select
              value={dateRange}
              onChange={(e) => {
                setDateRange(e.target.value as DateRangeValue);
                setPage(1);
              }}
              aria-label="Filter by date range"
              className="px-3.5 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#D9822B] focus:ring-2 focus:ring-[#D9822B]/20 self-start md:self-auto"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="all">All Time</option>
            </select>
          </div>

          <div
            role="group"
            aria-label="Filter by transaction type"
            className="flex flex-wrap items-center gap-1.5"
          >
            {TYPE_FILTER_PILLS.map((pill) => {
              const active = typeFilter === pill.value;
              return (
                <button
                  key={pill.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setTypeFilter(pill.value);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#FEF3C7] text-[#D9822B] border border-[#D9822B]/30 font-bold'
                      : 'bg-[#F8FAFC] text-slate-600 border border-[#E2E8F0] hover:text-[#0F172A]'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Credit Transactions Table */}
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th scope="col" className="py-3.5 px-5">
                    Transaction ID
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Timestamp
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    User
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Type
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Amount
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Balance After
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Reason / Reference
                  </th>
                  <th scope="col" className="py-3.5 px-5 text-right">
                    Details
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {paginatedTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      No credit transactions match the current search or filters.
                    </td>
                  </tr>
                ) : (
                  paginatedTransactions.map((tx) => {
                    const isPositive = tx.amount >= 0;
                    return (
                      <tr
                        key={tx.id}
                        tabIndex={0}
                        onClick={() => setSelectedTx(tx)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedTx(tx);
                          }
                        }}
                        className="hover:bg-[#F8FAFC] focus:bg-[#F8FAFC] focus:outline-none cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 px-5 font-mono font-semibold text-[#0F172A] whitespace-nowrap">
                          {tx.id}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap tabular-nums">
                          {tx.timestamp}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-semibold text-[#0F172A]">
                            {tx.userName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {tx.userRole}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              TYPE_BADGE_MAP[tx.type]
                            }`}
                          >
                            {tx.type}
                          </span>
                        </td>
                        <td
                          className={`py-3.5 px-4 font-extrabold tabular-nums whitespace-nowrap ${
                            isPositive ? 'text-[#16A34A]' : 'text-rose-600'
                          }`}
                        >
                          {isPositive ? `+${tx.amount}` : tx.amount} CR
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                          {tx.balanceAfter.toLocaleString('en-US')} CR
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate">
                          {tx.reason}
                        </td>
                        <td
                          className="py-3.5 px-5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedTx(tx)}
                            aria-label={`Inspect transaction ${tx.id}`}
                            className="p-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-slate-600 hover:text-[#D9822B] transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Showing <strong className="text-[#0F172A]">{startIndex}</strong>–
              <strong className="text-[#0F172A]">{endIndex}</strong> of{' '}
              <strong className="text-[#0F172A]">{filteredTransactions.length}</strong>{' '}
              transactions
            </span>

            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          </div>
        </div>
      </div>

      {/* Manual Credit Adjustment Modal */}
      <Modal
        isOpen={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="Manual Credit Adjustment"
        maxWidth="md"
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-4">
          {adjustError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {adjustError}
            </div>
          )}

          <div>
            <label
              htmlFor="ledger-adjust-user"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Target User
            </label>
            <select
              id="ledger-adjust-user"
              value={targetEmail}
              onChange={(e) => setTargetEmail(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] bg-white focus:outline-none focus:border-[#D9822B]"
            >
              {USER_DIRECTORY.map((u) => (
                <option key={u.email} value={u.email}>
                  {u.name} ({u.role}) — {u.email}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Operation
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setAdjustDirection('grant')}
                  className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                    adjustDirection === 'grant'
                      ? 'bg-[#DCFCE7] text-[#16A34A] border-[#16A34A]/30'
                      : 'bg-white text-slate-600 border-[#E2E8F0]'
                  }`}
                >
                  + Grant
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustDirection('deduct')}
                  className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                    adjustDirection === 'deduct'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-white text-slate-600 border-[#E2E8F0]'
                  }`}
                >
                  - Deduct
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="ledger-adjust-amount"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Amount (Credits)
              </label>
              <input
                id="ledger-adjust-amount"
                type="number"
                min={1}
                required
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#D9822B]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="ledger-adjust-reason"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Reason Note (Mandatory)
            </label>
            <textarea
              id="ledger-adjust-reason"
              rows={3}
              required
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
              placeholder="Explain why credits are being granted or deducted..."
              className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#D9822B] focus:ring-2 focus:ring-[#D9822B]/20"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setAdjustOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#D9822B] hover:bg-[#B8691D] text-white text-xs font-semibold"
            >
              Apply Adjustment
            </button>
          </div>
        </form>
      </Modal>

      {/* Transaction Details Inspector Modal */}
      <Modal
        isOpen={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title={selectedTx ? `Transaction Details: ${selectedTx.id}` : 'Transaction Details'}
        maxWidth="md"
      >
        {selectedTx && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  TYPE_BADGE_MAP[selectedTx.type]
                }`}
              >
                {selectedTx.type}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <Clock className="w-3.5 h-3.5" />
                {selectedTx.timestamp}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl border border-[#E2E8F0] bg-white">
                <span className="inline-flex items-center gap-1 text-slate-400 mb-1">
                  <UserCheck className="w-3.5 h-3.5" /> Account
                </span>
                <p className="font-bold text-[#0F172A]">{selectedTx.userName}</p>
                <p className="text-[11px] text-slate-500">{selectedTx.userEmail}</p>
              </div>
              <div className="p-3 rounded-xl border border-[#E2E8F0] bg-white">
                <span className="inline-flex items-center gap-1 text-slate-400 mb-1">
                  <Hash className="w-3.5 h-3.5" /> Delta &amp; Balance
                </span>
                <p
                  className={`text-sm font-extrabold tabular-nums ${
                    selectedTx.amount >= 0 ? 'text-[#16A34A]' : 'text-rose-600'
                  }`}
                >
                  {selectedTx.amount >= 0 ? `+${selectedTx.amount}` : selectedTx.amount} CR
                </p>
                <p className="text-[11px] text-slate-500">
                  Balance After: {selectedTx.balanceAfter} CR
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl border border-[#E2E8F0] bg-white text-xs space-y-1">
              <span className="inline-flex items-center gap-1 text-slate-400">
                <Link2 className="w-3.5 h-3.5" /> Linked {selectedTx.linkedReferenceType} ID
              </span>
              <p className="font-mono font-bold text-[#0F172A]">
                {selectedTx.linkedReferenceId}
              </p>
              <p className="text-slate-600 pt-1">{selectedTx.reason}</p>
            </div>

            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Transaction Metadata
              </h4>
              <pre className="text-[11px] font-mono bg-[#0F172A] text-slate-100 p-3.5 rounded-xl overflow-x-auto">
                {JSON.stringify(selectedTx.metadata, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

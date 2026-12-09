import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Flag,
  MessageSquare,
  User,
  FileText,
  Clock,
  CheckCircle2,
  ShieldBan,
  XCircle,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { useToast } from '../../context/ToastContext';

export type ModerationItemType = 'message' | 'profile' | 'listing';
export type ModerationActionType = 'approve' | 'suspend' | 'dismiss' | 'ignore';

export interface ModerationQueueItem {
  id: string;
  type: ModerationItemType;
  title: string;
  reason: string;
  reportedBy: string;
  relativeTime: string;
  targetId: string;
  details: string;
}

export interface ModerationQueueCardProps {
  /** Initial list of flagged items; defaults to the 3 SkillSwap moderation queue items. */
  items?: ModerationQueueItem[];
  /** Initial pending badge count displayed in the header (defaults to 6). */
  initialPendingCount?: number;
  /** Route for the "View All →" link (defaults to "/admin/moderation"). */
  viewAllPath?: string;
  /** Optional callback fired whenever an item is reviewed or ignored. */
  onAction?: (itemId: string, action: ModerationActionType, notes?: string) => void;
  /** Loading skeleton state. */
  loading?: boolean;
  /** Optional wrapper classes. */
  className?: string;
}

export const DEFAULT_MODERATION_ITEMS: ModerationQueueItem[] = [
  {
    id: 'mod-1',
    type: 'message',
    title: 'Reported Message',
    reason: 'Inappropriate content',
    reportedBy: 'user_4287',
    relativeTime: '12 min ago',
    targetId: 'msg_98412',
    details:
      'Flagged direct message sent during session coordination containing abusive language and off-platform solicitation.',
  },
  {
    id: 'mod-2',
    type: 'profile',
    title: 'User Profile',
    reason: 'Suspicious information',
    reportedBy: 'user_3921',
    relativeTime: '28 min ago',
    targetId: 'usr_3921',
    details:
      'Profile bio contains unverified external payment links and conflicting credential claims flagged by automated trust rules.',
  },
  {
    id: 'mod-3',
    type: 'listing',
    title: 'Skill Listing',
    reason: 'Invalid or duplicate skill',
    reportedBy: 'user_5076',
    relativeTime: '43 min ago',
    targetId: 'skl_5076',
    details:
      'Submitted skill offering duplicates an existing verified catalog entry with misleading prerequisite descriptions.',
  },
];

const ITEM_ICON_MAP: Record<ModerationItemType, React.ReactNode> = {
  message: <MessageSquare className="w-4 h-4" />,
  profile: <User className="w-4 h-4" />,
  listing: <FileText className="w-4 h-4" />,
};

export const ModerationQueueCard: React.FC<ModerationQueueCardProps> = ({
  items: initialItems = DEFAULT_MODERATION_ITEMS,
  initialPendingCount = 6,
  viewAllPath = '/admin/moderation',
  onAction,
  loading = false,
  className = '',
}) => {
  const [queueItems, setQueueItems] = useState<ModerationQueueItem[]>(initialItems);
  const [pendingCount, setPendingCount] = useState<number>(initialPendingCount);
  const [selectedItem, setSelectedItem] = useState<ModerationQueueItem | null>(null);
  const [reviewNotes, setReviewNotes] = useState<string>('');

  const toast = useToast();

  const removeItemAndDecrement = (itemId: string) => {
    setQueueItems((prev) => prev.filter((item) => item.id !== itemId));
    setPendingCount((prev) => Math.max(0, prev - 1));
  };

  const handleIgnore = (item: ModerationQueueItem) => {
    removeItemAndDecrement(item.id);
    onAction?.(item.id, 'ignore');
    toast.info(
      `${item.title} (${item.reportedBy}) was dismissed from the queue.`,
      'Item Ignored'
    );
  };

  const handleOpenReview = (item: ModerationQueueItem) => {
    setSelectedItem(item);
    setReviewNotes('');
  };

  const handleCloseReview = () => {
    setSelectedItem(null);
    setReviewNotes('');
  };

  const handleDecision = (action: 'approve' | 'suspend' | 'dismiss') => {
    if (!selectedItem) return;
    const item = selectedItem;
    const notes = reviewNotes.trim();

    removeItemAndDecrement(item.id);
    onAction?.(item.id, action, notes || undefined);
    handleCloseReview();

    if (action === 'approve') {
      toast.success(
        `${item.title} approved and cleared from moderation queue.`,
        'Content Approved'
      );
    } else if (action === 'suspend') {
      toast.warning(
        `Action enforced for ${item.reportedBy}; item removed from queue.`,
        'Account / Item Suspended'
      );
    } else {
      toast.info(
        `Report for ${item.title} (${item.reportedBy}) has been dismissed.`,
        'Report Dismissed'
      );
    }
  };

  if (loading) {
    return (
      <section
        aria-label="Loading moderation queue"
        className={`bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6 ${className}`}
      >
        <div className="flex items-center justify-between gap-3 mb-5 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100/70" />
            <div className="h-5 w-40 rounded bg-slate-200/80" />
            <div className="h-5 w-20 rounded-full bg-amber-100/70" />
          </div>
          <div className="h-4 w-20 rounded bg-amber-100/70" />
        </div>
        <div className="divide-y divide-[#E2E8F0] animate-pulse">
          {[0, 1, 2].map((i) => (
            <div key={i} className="py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-100" />
                <div className="space-y-2">
                  <div className="h-4 w-32 rounded bg-slate-200/80" />
                  <div className="h-3 w-48 rounded bg-slate-100" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-8 w-16 rounded-lg bg-amber-100/70" />
                <div className="h-8 w-16 rounded-lg bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <>
      <section
        aria-label="Moderation Queue"
        className={`bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6 flex flex-col justify-between ${className}`}
      >
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#D9822B] flex items-center justify-center shrink-0">
              <Flag className="w-5 h-5" />
            </div>
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-[#0F172A] leading-tight font-['Plus_Jakarta_Sans']">
                Moderation Queue
              </h3>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#D9822B] border border-[#D9822B]/25 text-xs font-bold whitespace-nowrap">
                {pendingCount} Pending
              </span>
            </div>
          </div>

          <Link
            to={viewAllPath}
            className="text-xs sm:text-sm font-semibold text-[#D9822B] hover:text-[#B8691D] transition-colors whitespace-nowrap shrink-0"
          >
            View All →
          </Link>
        </div>

        {/* Flagged Items List */}
        {queueItems.length === 0 ? (
          <div className="py-8 text-center">
            <div className="w-11 h-11 rounded-2xl bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold text-[#0F172A]">All flagged items reviewed</p>
            <p className="text-xs text-slate-500 mt-1">
              No pending items remain in this quick queue.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#E2E8F0]" aria-label="Flagged items list">
            {queueItems.map((item) => (
              <li
                key={item.id}
                className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-slate-600 flex items-center justify-center shrink-0">
                    {ITEM_ICON_MAP[item.type]}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs sm:text-sm font-semibold text-[#0F172A]">
                        {item.title}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                        <Clock className="w-3 h-3" />
                        {item.relativeTime}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {item.reason} • by {item.reportedBy}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => handleOpenReview(item)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#D9822B] hover:bg-[#B8691D] text-white text-xs font-semibold shadow-2xs transition-colors"
                  >
                    Review
                  </button>
                  <button
                    type="button"
                    onClick={() => handleIgnore(item)}
                    className="px-3.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:bg-slate-50 text-slate-600 hover:text-[#0F172A] text-xs font-semibold transition-colors"
                  >
                    Ignore
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Quick Inspection Modal */}
      <Modal
        isOpen={Boolean(selectedItem)}
        onClose={handleCloseReview}
        title={selectedItem ? `Inspect ${selectedItem.title}` : 'Moderation Review'}
        maxWidth="md"
      >
        {selectedItem && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#D9822B] text-[11px] font-bold">
                  {selectedItem.reason}
                </span>
                <span className="text-xs text-slate-500">
                  {selectedItem.relativeTime}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                <div>
                  <span className="text-slate-400 block">Reported Account</span>
                  <span className="font-semibold text-[#0F172A]">
                    {selectedItem.reportedBy}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Reference ID</span>
                  <span className="font-mono font-semibold text-[#0F172A]">
                    {selectedItem.targetId}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Report Details
              </h4>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-white p-3.5 rounded-xl border border-[#E2E8F0]">
                {selectedItem.details}
              </p>
            </div>

            <div>
              <label
                htmlFor="moderation-quick-notes"
                className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5"
              >
                Moderator Notes (Optional)
              </label>
              <textarea
                id="moderation-quick-notes"
                rows={2}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Add resolution context for the audit trail..."
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-slate-400 focus:outline-none focus:border-[#D9822B] focus:ring-2 focus:ring-[#D9822B]/20"
              />
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-end gap-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => handleDecision('dismiss')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
              >
                <XCircle className="w-3.5 h-3.5 text-slate-500" />
                Dismiss
              </button>
              <button
                type="button"
                onClick={() => handleDecision('suspend')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors"
              >
                <ShieldBan className="w-3.5 h-3.5" />
                Suspend
              </button>
              <button
                type="button"
                onClick={() => handleDecision('approve')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Approve
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};

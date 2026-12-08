import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  MessageSquare,
  Coins,
  Star,
  ArrowRight,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { Card } from '../../../components/common/Card';
import { Badge } from '../../../components/common/Badge';
import { Avatar } from '../../../components/common/Avatar';
import { SkeletonRow } from '../../../components/common/Skeleton';
import { useAuth } from '../../../context/AuthContext';
import { api } from '../../../services/api';

interface EnrolledSkillItem {
  id: string;
  skillName: string;
  mentorName: string;
  progress: number;
  status: 'Completed' | 'In Progress' | 'Enrolled';
}

interface ConversationPreview {
  partnerId: string;
  partnerName: string;
  partnerAvatar?: string;
  lastMessage: string;
  unreadCount: number;
  updatedAt?: string;
}

interface CreditTransactionPreview {
  _id: string;
  type: 'earned' | 'spent' | 'bonus' | 'refund';
  amount: number;
  description: string;
  createdAt: string;
}

interface ReviewPreview {
  _id: string;
  rating: number;
  comment: string;
  createdAt: string;
  reviewer?: { name?: string };
}

export const LearnerOverviewPanels: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [enrolledSkills, setEnrolledSkills] = useState<EnrolledSkillItem[]>([]);
  const [conversations, setConversations] = useState<ConversationPreview[]>([]);
  const [creditBalance, setCreditBalance] = useState<number>(user?.credits ?? 0);
  const [transactions, setTransactions] = useState<CreditTransactionPreview[]>([]);
  const [reviews, setReviews] = useState<ReviewPreview[]>([]);
  const [avgRating, setAvgRating] = useState<number>(0);

  const loadPanels = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [exRes, sessRes, msgRes, credRes, revRes] = await Promise.all([
        api.get('/exchanges').catch(() => null),
        api.get('/sessions').catch(() => null),
        api.get('/messages/conversations').catch(() => null),
        api.get('/credits/balance').catch(() => null),
        user?._id ? api.get(`/reviews/user/${user._id}`).catch(() => null) : Promise.resolve(null),
      ]);

      // 1. Derive Enrolled Skills from accepted/completed exchanges and sessions
      const exchanges = Array.isArray(exRes?.data?.exchanges) ? exRes.data.exchanges : [];
      const sessions = Array.isArray(sessRes?.data?.sessions) ? sessRes.data.sessions : [];

      const skillMap = new Map<string, EnrolledSkillItem>();
      for (const ex of exchanges) {
        if (ex.status === 'accepted' || ex.status === 'completed') {
          const skillName = ex.skillWanted || ex.skillOffered || 'Skill Exchange';
          const mentorName = ex.receiver?.name || ex.sender?.name || 'Mentor';
          const isCompleted = ex.status === 'completed';
          skillMap.set(skillName, {
            id: ex._id,
            skillName,
            mentorName,
            progress: isCompleted ? 100 : 50,
            status: isCompleted ? 'Completed' : 'In Progress',
          });
        }
      }
      for (const s of sessions) {
        const key = s.skill || s.topic;
        if (!key) continue;
        const isCompleted = s.status === 'completed';
        const existing = skillMap.get(key);
        if (!existing) {
          skillMap.set(key, {
            id: s._id,
            skillName: key,
            mentorName: s.mentor?.name || 'Mentor',
            progress: isCompleted ? 100 : 40,
            status: isCompleted ? 'Completed' : 'In Progress',
          });
        } else if (isCompleted && existing.progress < 100) {
          existing.progress = 100;
          existing.status = 'Completed';
        }
      }
      setEnrolledSkills(Array.from(skillMap.values()).slice(0, 4));

      // 2. Conversations preview
      const rawConvs = Array.isArray(msgRes?.data?.conversations) ? msgRes.data.conversations : [];
      setConversations(
        rawConvs.slice(0, 4).map((c: any) => ({
          partnerId: c.partner?._id || c.partnerId || c._id,
          partnerName: c.partner?.name || c.partnerName || 'Partner',
          partnerAvatar: c.partner?.avatar,
          lastMessage: c.lastMessage?.content || c.lastMessage || 'No messages yet',
          unreadCount: Number(c.unreadCount) || 0,
          updatedAt: c.lastMessage?.createdAt || c.updatedAt,
        }))
      );

      // 3. Credits & recent transactions
      if (credRes?.data?.success) {
        setCreditBalance(Number(credRes.data.credits ?? user?.credits ?? 0));
        setTransactions(
          Array.isArray(credRes.data.transactions) ? credRes.data.transactions.slice(0, 3) : []
        );
      }

      // 4. Reviews & Ratings
      if (revRes?.data?.success && Array.isArray(revRes.data.reviews)) {
        const revList = revRes.data.reviews as ReviewPreview[];
        setReviews(revList.slice(0, 3));
        if (revList.length > 0) {
          const sum = revList.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
          setAvgRating(Number((sum / revList.length).toFixed(1)));
        } else {
          setAvgRating(0);
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load dashboard overview panels.');
    } finally {
      setLoading(false);
    }
  }, [user?._id, user?.credits]);

  useEffect(() => {
    void loadPanels();
  }, [loadPanels]);

  if (error) {
    return (
      <Card className="p-5 bg-white border border-rose-200 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-rose-700 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={() => void loadPanels()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-semibold"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </button>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
      {/* D. Enrolled Skills */}
      <Card className="p-5 sm:p-6 bg-white">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-orange-600" />
            <h3 className="text-base font-bold text-stone-900">Enrolled Skills</h3>
          </div>
          <Link to="/my-sessions" className="text-xs font-semibold text-orange-600 hover:underline flex items-center gap-1">
            View Details <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3"><SkeletonRow /><SkeletonRow /></div>
        ) : enrolledSkills.length === 0 ? (
          <p className="text-xs text-stone-500 py-6 text-center">
            No enrolled skills yet. Accept an exchange or book a session to start learning!
          </p>
        ) : (
          <div className="space-y-3">
            {enrolledSkills.map((item) => (
              <div key={item.id} className="p-3.5 rounded-xl bg-[#FAF6EF]/70 border border-stone-200/70">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-stone-900">{item.skillName}</p>
                    <p className="text-[11px] text-stone-500">Mentor: {item.mentorName}</p>
                  </div>
                  <Badge variant={item.status === 'Completed' ? 'forest' : 'amber'} size="sm">
                    {item.status}
                  </Badge>
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <div className="flex-1 h-2 rounded-full bg-stone-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-orange-500 transition-all"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-bold text-stone-700 tabular-nums">
                    {item.progress}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* G. Messages Preview */}
      <Card className="p-5 sm:p-6 bg-white">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-orange-600" />
            <h3 className="text-base font-bold text-stone-900">Messages Preview</h3>
          </div>
          <Link to="/chat" className="text-xs font-semibold text-orange-600 hover:underline flex items-center gap-1">
            Open Chat <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3"><SkeletonRow /><SkeletonRow /></div>
        ) : conversations.length === 0 ? (
          <p className="text-xs text-stone-500 py-6 text-center">
            No conversations yet. Connect with a mentor to start chatting.
          </p>
        ) : (
          <div className="space-y-2.5">
            {conversations.map((conv) => (
              <Link
                key={conv.partnerId}
                to={`/chat?partnerId=${conv.partnerId}`}
                className="p-3 rounded-xl bg-[#FAF6EF]/60 border border-stone-200/70 hover:bg-white transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar src={conv.partnerAvatar} name={conv.partnerName} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-stone-900 truncate">{conv.partnerName}</p>
                    <p className="text-[11px] text-stone-500 truncate">{conv.lastMessage}</p>
                  </div>
                </div>
                {conv.unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-orange-500 text-white text-[10px] font-bold shrink-0">
                    {conv.unreadCount}
                  </span>
                )}
              </Link>
            ))}
          </div>
        )}
      </Card>

      {/* H. Credits and Rewards */}
      <Card className="p-5 sm:p-6 bg-white">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-orange-600" />
            <h3 className="text-base font-bold text-stone-900">Credits & Rewards</h3>
          </div>
          <Link to="/credits" className="text-xs font-semibold text-orange-600 hover:underline flex items-center gap-1">
            View History <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="p-4 rounded-xl bg-[#FAF6EF] border border-orange-200/70 mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold text-stone-600">Available Credit Balance</span>
          <span className="text-xl font-extrabold text-stone-900 tabular-nums">{creditBalance}</span>
        </div>

        {loading ? (
          <SkeletonRow />
        ) : transactions.length === 0 ? (
          <p className="text-xs text-stone-500 py-3 text-center">No recent credit transactions.</p>
        ) : (
          <div className="space-y-2">
            {transactions.map((tx) => (
              <div
                key={tx._id}
                className="p-2.5 rounded-lg border border-stone-100 flex items-center justify-between text-xs"
              >
                <span className="text-stone-700 truncate pr-2">{tx.description}</span>
                <span
                  className={`font-bold tabular-nums shrink-0 ${
                    tx.type === 'spent' ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {tx.type === 'spent' ? `-${tx.amount}` : `+${tx.amount}`}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* I. Reviews and Ratings */}
      <Card className="p-5 sm:p-6 bg-white">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-orange-500" />
            <h3 className="text-base font-bold text-stone-900">Reviews & Ratings</h3>
          </div>
          <Link to="/reviews" className="text-xs font-semibold text-orange-600 hover:underline flex items-center gap-1">
            Review History <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="p-4 rounded-xl bg-[#FAF6EF] border border-stone-200/70 mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold text-stone-600">Average Rating</span>
          <span className="text-xl font-extrabold text-stone-900 tabular-nums">
            {avgRating > 0 ? `${avgRating} ★` : 'No ratings yet'}
          </span>
        </div>

        {loading ? (
          <SkeletonRow />
        ) : reviews.length === 0 ? (
          <p className="text-xs text-stone-500 py-3 text-center">No reviews recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {reviews.map((rev) => (
              <div key={rev._id} className="p-2.5 rounded-lg border border-stone-100 text-xs">
                <div className="flex items-center justify-between font-semibold text-stone-900">
                  <span>{rev.reviewer?.name || 'Peer'}</span>
                  <span className="text-orange-600">{rev.rating} ★</span>
                </div>
                <p className="text-stone-500 text-[11px] mt-0.5 line-clamp-1">{rev.comment}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

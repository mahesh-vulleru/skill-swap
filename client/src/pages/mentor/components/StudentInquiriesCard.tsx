import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CalendarPlus,
  Check,
  MessageSquare,
  RefreshCw,
  X,
} from 'lucide-react';
import { Card } from '../../../components/common/Card';
import { Button } from '../../../components/common/Button';
import { Badge } from '../../../components/common/Badge';
import { Avatar } from '../../../components/common/Avatar';
import { EmptyState } from '../../../components/common/EmptyState';
import { SkeletonRow } from '../../../components/common/Skeleton';
import { ConfirmationDialog } from '../../../components/common/ConfirmationDialog';
import { useToast } from '../../../context/ToastContext';
import { api } from '../../../services/api';
import { IExchangeRequest } from '../../../types';

interface StudentInquiriesCardProps {
  inquiries: IExchangeRequest[];
  totalPendingCount: number;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onInquiryResolved: (exchangeId: string, newStatus: 'accepted' | 'rejected') => void;
}

interface AcceptedBannerState {
  partnerId: string;
  partnerName: string;
  skill: string;
}

export const StudentInquiriesCard: React.FC<StudentInquiriesCardProps> = ({
  inquiries,
  totalPendingCount,
  loading,
  error,
  onRetry,
  onInquiryResolved,
}) => {
  const { success, info, error: toastError } = useToast();

  const [processingId, setProcessingId] = useState<string | null>(null);
  const [processingAction, setProcessingAction] = useState<'accepted' | 'rejected' | null>(null);
  const [declineTarget, setDeclineTarget] = useState<IExchangeRequest | null>(null);
  const [acceptedBanner, setAcceptedBanner] = useState<AcceptedBannerState | null>(null);

  const handleUpdateStatus = async (
    inquiry: IExchangeRequest,
    newStatus: 'accepted' | 'rejected'
  ) => {
    setProcessingId(inquiry._id);
    setProcessingAction(newStatus);

    try {
      const res = await api.put(`/exchanges/${inquiry._id}/status`, { status: newStatus });
      if (res.data?.success) {
        onInquiryResolved(inquiry._id, newStatus);

        if (newStatus === 'accepted') {
          success(`Accepted ${inquiry.sender.name}'s mentorship request!`);
          setAcceptedBanner({
            partnerId: inquiry.sender._id,
            partnerName: inquiry.sender.name,
            skill: inquiry.skillWanted,
          });
        } else {
          info(`Declined mentorship request from ${inquiry.sender.name}.`);
          setDeclineTarget(null);
        }
      } else {
        toastError(res.data?.message || 'Unable to update mentorship request.');
      }
    } catch (err: any) {
      toastError(err?.message || 'Failed to update mentorship request.');
    } finally {
      setProcessingId(null);
      setProcessingAction(null);
    }
  };

  return (
    <>
      <Card>
        <div className="flex items-center justify-between pb-4 border-b border-stone-100 gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-stone-900">Student Mentorship Inquiries</h3>
              {totalPendingCount > 0 && (
                <Badge variant="orange" size="sm">
                  {totalPendingCount} Pending
                </Badge>
              )}
            </div>
            <p className="text-xs text-stone-500">
              Learners requesting 1-on-1 knowledge exchange with you
            </p>
          </div>
          <Link to="/exchange-requests">
            <Button variant="ghost" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
              View All ({totalPendingCount})
            </Button>
          </Link>
        </div>

        {acceptedBanner && (
          <div className="mt-4 p-3.5 rounded-xl bg-forest-50 border border-forest-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-forest-900">
              Accepted <strong className="font-bold">{acceptedBanner.partnerName}</strong> for{' '}
              <strong className="font-bold">{acceptedBanner.skill}</strong>. Ready to set a time?
            </div>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <Link
                to={`/schedule?partnerId=${encodeURIComponent(acceptedBanner.partnerId)}&skill=${encodeURIComponent(acceptedBanner.skill)}`}
              >
                <Button variant="primary" size="sm" leftIcon={<CalendarPlus className="w-3.5 h-3.5" />}>
                  Schedule Session
                </Button>
              </Link>
              <button
                type="button"
                onClick={() => setAcceptedBanner(null)}
                className="p-1.5 rounded-lg text-forest-700 hover:bg-forest-100 transition-colors"
                aria-label="Dismiss accepted notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="mt-4 space-y-3">
            <SkeletonRow />
            <SkeletonRow />
          </div>
        ) : error ? (
          <div className="mt-4 p-5 rounded-xl bg-rose-50/70 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-rose-800">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-bold">Could not load student inquiries</p>
                <p className="text-[11px] text-rose-700 mt-0.5">{error}</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={onRetry}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              className="self-end sm:self-auto"
            >
              Retry
            </Button>
          </div>
        ) : inquiries.length === 0 ? (
          <EmptyState
            title="No Pending Inquiries"
            description="When students request learning sessions from your teaching profile, they will appear here for your review."
            className="mt-4"
          />
        ) : (
          <div className="mt-4 space-y-3">
            {inquiries.map((req) => {
              const isRowBusy = processingId === req._id;

              return (
                <div
                  key={req._id}
                  className="p-4 rounded-xl bg-stone-50 border border-stone-200/80 flex flex-col gap-3 hover:bg-white transition-all"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <Avatar src={req.sender.avatar} name={req.sender.name} size="sm" />
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-stone-900 truncate">
                          {req.sender.name}
                        </h4>
                        <p className="text-[11px] text-stone-500 mt-0.5">
                          Wants to learn:{' '}
                          <strong className="text-forest-700">{req.skillWanted}</strong>
                          {req.skillOffered && (
                            <>
                              {' '}
                              • Offers:{' '}
                              <span className="font-semibold text-stone-700">{req.skillOffered}</span>
                            </>
                          )}
                        </p>
                        {req.message && (
                          <p className="text-[11px] text-stone-500 italic mt-1 line-clamp-2">
                            "{req.message}"
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-end sm:self-center flex-shrink-0">
                      <Link to={`/chat/${req.sender._id}`}>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isRowBusy}
                          leftIcon={<MessageSquare className="w-3.5 h-3.5" />}
                        >
                          Message
                        </Button>
                      </Link>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isRowBusy}
                        isLoading={isRowBusy && processingAction === 'rejected'}
                        onClick={() => setDeclineTarget(req)}
                        leftIcon={<X className="w-3.5 h-3.5 text-rose-500" />}
                        className="hover:border-rose-300 hover:text-rose-600"
                      >
                        Decline
                      </Button>
                      <Button
                        variant="forest"
                        size="sm"
                        disabled={isRowBusy}
                        isLoading={isRowBusy && processingAction === 'accepted'}
                        onClick={() => handleUpdateStatus(req, 'accepted')}
                        leftIcon={<Check className="w-3.5 h-3.5" />}
                      >
                        Accept
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <ConfirmationDialog
        isOpen={Boolean(declineTarget)}
        title="Decline Mentorship Inquiry"
        message={
          declineTarget
            ? `Are you sure you want to decline ${declineTarget.sender.name}'s request to learn "${declineTarget.skillWanted}"?`
            : ''
        }
        confirmText="Decline Request"
        cancelText="Keep Pending"
        variant="danger"
        isLoading={Boolean(declineTarget && processingId === declineTarget._id && processingAction === 'rejected')}
        onConfirm={() => {
          if (declineTarget) {
            handleUpdateStatus(declineTarget, 'rejected');
          }
        }}
        onCancel={() => {
          if (!processingId) {
            setDeclineTarget(null);
          }
        }}
      />
    </>
  );
};

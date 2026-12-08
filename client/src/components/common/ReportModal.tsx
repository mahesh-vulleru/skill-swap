import React, { useState, useEffect } from 'react';
import { Flag } from 'lucide-react';
import { Modal } from './Modal';
import { Select } from './Select';
import { Textarea } from './Textarea';
import { Button } from './Button';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { ReportReason, ReportTargetType } from '../../types';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: ReportTargetType;
  targetId: string;
  targetLabel?: string;
}

const REASON_OPTIONS: Array<{ value: ReportReason; label: string }> = [
  { value: 'harassment', label: 'Harassment or Abusive Behavior' },
  { value: 'spam', label: 'Spam or Unsolicited Promotion' },
  { value: 'inappropriate_content', label: 'Inappropriate Content' },
  { value: 'no_show', label: 'Session No-Show / Unresponsive' },
  { value: 'scam', label: 'Suspected Scam or Fraud' },
  { value: 'safety_concern', label: 'Safety Concern' },
  { value: 'other', label: 'Other (Please specify)' },
];

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetLabel,
}) => {
  const { success, error: toastError } = useToast();
  const [reason, setReason] = useState<ReportReason>('harassment');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setReason(targetType === 'session' ? 'no_show' : 'harassment');
      setDetails('');
    }
  }, [isOpen, targetType, targetId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetId) return;

    if (reason === 'other' && details.trim().length < 5) {
      toastError('Please provide at least 5 characters explaining the issue.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/reports', {
        targetType,
        targetId,
        reason,
        details: details.trim(),
      });

      if (res.data?.success) {
        success('Your report has been submitted for moderator review.');
        onClose();
      }
    } catch (err: any) {
      toastError(err.message || 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  const targetTypeLabel =
    targetType === 'user' ? 'User' : targetType === 'session' ? 'Session' : 'Message';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Report ${targetTypeLabel}`}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {targetLabel && (
          <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/80 text-xs text-stone-600 flex items-center gap-2">
            <Flag className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span className="truncate">
              Reporting {targetType}: <strong className="text-stone-900">{targetLabel}</strong>
            </span>
          </div>
        )}

        <Select
          label="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value as ReportReason)}
          options={REASON_OPTIONS}
        />

        <Textarea
          label={reason === 'other' ? 'Details (Required)' : 'Additional Context (Optional)'}
          placeholder="Describe what happened without sharing unnecessary sensitive details..."
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          maxLength={1000}
          showCount
          rows={4}
          required={reason === 'other'}
        />

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" size="sm" isLoading={submitting}>
            Submit Report
          </Button>
        </div>
      </form>
    </Modal>
  );
};

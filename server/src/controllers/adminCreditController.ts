import { randomUUID } from 'crypto';
import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/authMiddleware';
import { isInMemoryMode } from '../config/db';
import {
  adjustMemoryCredits,
  getMemoryCreditLedger,
} from '../config/memoryStore';
import { CreditTransaction } from '../models/CreditTransaction';
import { User } from '../models/User';
import {
  adjustCreditsAtomically,
  LedgerError,
} from '../services/creditLedgerService';
import { extractRequestIp, recordAuditEvent } from '../services/auditService';

const roleLabel = (role: string) =>
  role === 'learner_mentor'
    ? 'Learner + Mentor'
    : `${role.charAt(0).toUpperCase()}${role.slice(1)}`;

const transactionLabel = (tx: any) => {
  if (String(tx.referenceId || '').startsWith('ADM-')) return 'Admin Adjustment';
  if (tx.type === 'earned') return 'Session Reward';
  if (tx.type === 'spent') return 'Escrow Lock';
  if (tx.type === 'refund') return 'Escrow Release';
  return 'Welcome Bonus';
};

const referenceLabel = (referenceId?: string) => {
  if (referenceId?.startsWith('ADM-')) return 'Admin Action';
  if (referenceId?.startsWith('SESS-')) return 'Session';
  if (referenceId?.startsWith('EXCH-')) return 'Exchange';
  return 'Onboarding';
};

export const getAdminCreditLedger = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (isInMemoryMode()) {
      res.status(200).json({ success: true, ...getMemoryCreditLedger() });
      return;
    }

    const [users, transactions] = await Promise.all([
      User.find().select('_id name email role credits').sort({ createdAt: -1 }).lean(),
      CreditTransaction.find()
        .populate('user', 'name email role')
        .sort({ createdAt: -1 })
        .limit(500)
        .lean(),
    ]);

    const balanceByUser = new Map(
      users.map((user) => [String(user._id), Number(user.credits) || 0])
    );
    const now = Date.now();
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;

    const mappedTransactions = transactions.map((tx: any) => {
      const userId = String(tx.user?._id || tx.user || '');
      const user = tx.user && typeof tx.user === 'object' ? tx.user : null;
      const balanceAfter = balanceByUser.get(userId) ?? 0;
      balanceByUser.set(userId, balanceAfter - Number(tx.amount || 0));
      const createdAt = new Date(tx.createdAt);

      return {
        id: String(tx._id),
        timestamp: createdAt.toLocaleString('en-US', {
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
        daysAgo: Math.max(
          0,
          Math.floor((now - createdAt.getTime()) / (24 * 60 * 60 * 1000))
        ),
        userName: user?.name || 'Unknown User',
        userRole: roleLabel(user?.role || 'learner'),
        userEmail: user?.email || '',
        type: transactionLabel(tx),
        amount: Number(tx.amount || 0),
        balanceAfter,
        reason: tx.description,
        linkedReferenceId: tx.referenceId || String(tx._id),
        linkedReferenceType: referenceLabel(tx.referenceId),
        metadata: { source: tx.type },
      };
    });

    const summary = {
      totalCirculation: users.reduce((sum, user) => sum + (Number(user.credits) || 0), 0),
      escrowedActive: 0,
      rewardsIssued30d: transactions
        .filter(
          (tx: any) =>
            tx.type === 'earned' && new Date(tx.createdAt).getTime() >= thirtyDaysAgo
        )
        .reduce((sum: number, tx: any) => sum + (Number(tx.amount) || 0), 0),
      manualAdjustments30d: transactions
        .filter(
          (tx: any) =>
            String(tx.referenceId || '').startsWith('ADM-') &&
            new Date(tx.createdAt).getTime() >= thirtyDaysAgo
        )
        .reduce((sum: number, tx: any) => sum + Math.abs(Number(tx.amount) || 0), 0),
    };

    res.status(200).json({
      success: true,
      summary,
      users: users.map((user) => ({
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        balance: Number(user.credits) || 0,
      })),
      transactions: mappedTransactions,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching credit ledger.',
    });
  }
};

export const adjustAdminCredits = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { userId, direction, amount, reason, idempotencyKey } = req.body ?? {};
    if (!mongoose.Types.ObjectId.isValid(String(userId || ''))) {
      res.status(400).json({ success: false, message: 'A valid user ID is required.' });
      return;
    }
    if (direction !== 'grant' && direction !== 'deduct') {
      res.status(400).json({ success: false, message: 'Direction must be grant or deduct.' });
      return;
    }
    if (!Number.isInteger(amount) || amount <= 0 || amount > 100000) {
      res.status(400).json({
        success: false,
        message: 'Amount must be a positive whole number no greater than 100000.',
      });
      return;
    }
    if (typeof reason !== 'string' || reason.trim().length < 4 || reason.trim().length > 500) {
      res.status(400).json({
        success: false,
        message: 'Reason must be between 4 and 500 characters.',
      });
      return;
    }

    const headerKey = req.headers['idempotency-key'];
    const resolvedKey =
      typeof idempotencyKey === 'string'
        ? idempotencyKey.trim()
        : typeof headerKey === 'string'
          ? headerKey.trim()
          : randomUUID();
    if (!resolvedKey || resolvedKey.length > 200) {
      res.status(400).json({ success: false, message: 'Invalid idempotency key.' });
      return;
    }

    const referenceId = `ADM-${randomUUID()}`;
    let result: any;
    if (isInMemoryMode()) {
      result = adjustMemoryCredits({
        userId: String(userId),
        amount,
        direction,
        reason: reason.trim(),
        referenceId,
        idempotencyKey: resolvedKey,
      });
    } else {
      result = await adjustCreditsAtomically({
        userId: String(userId),
        amount,
        direction,
        reason: reason.trim(),
        referenceId,
        idempotencyKey: resolvedKey,
      });
    }

    await recordAuditEvent({
      action: 'ADMIN_CREDIT_ADJUSTMENT',
      category: 'user_management',
      actorId: req.user?._id?.toString() || null,
      actorName: req.user?.name || 'Admin',
      actorRole: req.user?.role || 'admin',
      targetType: 'User',
      targetId: String(userId),
      targetLabel: result.user?.email || String(userId),
      status: 'SUCCESS',
      details: {
        direction,
        amount,
        reason: reason.trim(),
        referenceId,
        balanceAfter: result.user?.credits,
      },
      ipAddress: extractRequestIp(req),
    });

    res.status(200).json({
      success: true,
      message: `${direction === 'grant' ? '+' : '-'}${amount} credits applied.`,
      userId: String(userId),
      balanceAfter: result.user?.credits,
      transactionId: result.transaction?._id,
      referenceId,
    });
  } catch (error: any) {
    if (error instanceof LedgerError) {
      res.status(error.statusCode).json({
        success: false,
        code: error.code,
        message: error.message,
      });
      return;
    }
    if (error?.code === 11000) {
      res.status(409).json({
        success: false,
        code: 'DUPLICATE_ADJUSTMENT',
        message: 'This credit adjustment has already been applied.',
      });
      return;
    }
    res.status(error?.statusCode || 500).json({
      success: false,
      message: error.message || 'Error adjusting credits.',
    });
  }
};

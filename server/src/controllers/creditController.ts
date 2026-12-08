import { Response } from 'express';
import { CreditTransaction } from '../models/CreditTransaction';
import { User } from '../models/User';
import { AuthRequest } from '../middleware/authMiddleware';
import { LedgerError, redeemCreditsAtomically } from '../services/creditLedgerService';
import { createAndEmitNotification } from '../services/notificationService';
import { PERK_CATALOG } from '../utils/security';
import { isInMemoryMode } from '../config/db';
import { getMemoryCredits } from '../config/memoryStore';

export const getBalance = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?._id;
    if (isInMemoryMode()) {
      const data = getMemoryCredits(String(userId));
      res.status(200).json({ success: true, ...data });
      return;
    }
    const user = await User.findById(userId).select('credits reputationScore badges');
    const transactions = await CreditTransaction.find({ user: userId }).sort({ createdAt: -1 });

    const totalEarned = transactions
      .filter((t) => t.type === 'earned' || t.type === 'bonus' || t.type === 'refund')
      .reduce((sum, t) => sum + t.amount, 0);

    const totalSpent = transactions
      .filter((t) => t.type === 'spent')
      .reduce((sum, t) => sum + t.amount, 0);

    res.status(200).json({
      success: true,
      balance: user?.credits || 0,
      reputationScore: user?.reputationScore || 100,
      badges: user?.badges || [],
      totalEarned,
      totalSpent,
      transactions,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching credits.' });
  }
};

export const redeemCredits = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const { perkName, referenceId, idempotencyKey } = req.body;
    if (typeof perkName !== 'string' || !PERK_CATALOG[perkName.trim()]) {
      res.status(400).json({ success: false, message: 'Invalid perk name.' });
      return;
    }

    const perk = PERK_CATALOG[perkName.trim()];
    const headerIdempotencyKey = req.headers['idempotency-key'];
    const resolvedIdempotencyKey =
      typeof idempotencyKey === 'string'
        ? idempotencyKey
        : typeof headerIdempotencyKey === 'string'
        ? headerIdempotencyKey
        : undefined;

    const result = await redeemCreditsAtomically({
      userId: String(userId),
      perkName: perk.title,
      cost: perk.cost,
      referenceId: typeof referenceId === 'string' ? referenceId : undefined,
      idempotencyKey: resolvedIdempotencyKey,
    });

    await createAndEmitNotification({
      user: userId,
      title: 'Perk Redeemed',
      message: `Successfully redeemed '${perk.title}' for ${perk.cost} credits.`,
      type: 'credits_awarded',
      link: '/credits',
    });

    res.status(200).json({
      success: true,
      message: `Successfully redeemed '${perk.title}'!`,
      credits: result.credits,
      badges: result.badges,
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
    res.status(500).json({ success: false, message: error.message || 'Error redeeming credits.' });
  }
};

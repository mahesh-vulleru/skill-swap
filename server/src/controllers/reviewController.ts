import { Request, Response } from 'express';
import { Review } from '../models/Review';
import { User } from '../models/User';
import { Session } from '../models/Session';
import { ExchangeRequest } from '../models/ExchangeRequest';
import { CreditTransaction } from '../models/CreditTransaction';
import { AuthRequest } from '../middleware/authMiddleware';
import { createAndEmitNotification } from '../services/notificationService';
import { getEffectivePlatformSettings } from '../services/settingsService';
import { isValidObjectId } from '../utils/security';

export const getReviewsForUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId } = req.params;
    if (!isValidObjectId(userId)) {
      res.status(400).json({ success: false, message: 'Invalid user ID format.' });
      return;
    }
    const reviews = await Review.find({ reviewee: userId })
      .populate('reviewer', 'name avatar role location')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: reviews.length, reviews });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching reviews.' });
  }
};

export const createReview = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const reviewerId = req.user?._id;
    const { revieweeId, rating, feedback, skillSwapped, sessionId } = req.body;

    if (!revieweeId || rating === undefined || !feedback) {
      res.status(400).json({ success: false, message: 'Reviewee, rating, and feedback are required.' });
      return;
    }

    if (!isValidObjectId(revieweeId)) {
      res.status(400).json({ success: false, message: 'Invalid reviewee user ID format.' });
      return;
    }

    if (reviewerId && reviewerId.toString() === revieweeId.toString()) {
      res.status(400).json({ success: false, message: 'Cannot submit a peer review for yourself.' });
      return;
    }

    const numericRating = Math.round(Number(rating));
    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      res.status(400).json({ success: false, message: 'Rating must be an integer between 1 and 5.' });
      return;
    }

    const targetUser = await User.findById(revieweeId).select('status');
    if (!targetUser || targetUser.status === 'inactive') {
      res.status(404).json({ success: false, message: 'Reviewee user not found or inactive.' });
      return;
    }

    if (sessionId) {
      if (!isValidObjectId(sessionId)) {
        res.status(400).json({ success: false, message: 'Invalid session ID format.' });
        return;
      }
      const session = await Session.findById(sessionId);
      if (!session) {
        res.status(404).json({ success: false, message: 'Associated session not found.' });
        return;
      }
      if (session.status !== 'completed') {
        res.status(400).json({ success: false, message: 'Reviews may only be submitted for completed sessions.' });
        return;
      }
      const isParticipant =
        (session.mentor.toString() === reviewerId?.toString() && session.learner.toString() === revieweeId.toString()) ||
        (session.learner.toString() === reviewerId?.toString() && session.mentor.toString() === revieweeId.toString());
      if (!isParticipant) {
        res.status(403).json({ success: false, message: 'You were not a participant in the specified session.' });
        return;
      }

      const existing = await Review.findOne({ reviewer: reviewerId, sessionId });
      if (existing) {
        res.status(400).json({
          success: false,
          message: 'You have already submitted a review for this session.',
        });
        return;
      }
    } else {
      const hasCompletedSession = await Session.exists({
        status: 'completed',
        $or: [
          { mentor: reviewerId, learner: revieweeId },
          { learner: reviewerId, mentor: revieweeId },
        ],
      });
      const hasCompletedExchange = await ExchangeRequest.exists({
        status: 'completed',
        $or: [
          { sender: reviewerId, receiver: revieweeId },
          { receiver: reviewerId, sender: revieweeId },
        ],
      });
      if (!hasCompletedSession && !hasCompletedExchange) {
        res.status(403).json({
          success: false,
          message: 'You can only review partners with whom you completed a session or skill exchange.',
        });
        return;
      }
    }

    const cleanFeedback = String(feedback).trim();
    if (cleanFeedback.length < 5) {
      res.status(400).json({ success: false, message: 'Feedback must be at least 5 characters long.' });
      return;
    }

    const review = await Review.create({
      reviewer: reviewerId,
      reviewee: revieweeId,
      rating: numericRating,
      feedback: cleanFeedback,
      skillSwapped: skillSwapped ? String(skillSwapped).trim() : 'Skill Exchange',
      sessionId: sessionId || undefined,
    });

    // Update reviewee's average rating and reputation
    const allUserReviews = await Review.find({ reviewee: revieweeId });
    const avgRating = allUserReviews.length > 0
      ? allUserReviews.reduce((sum, r) => sum + r.rating, 0) / allUserReviews.length
      : numericRating;

    await User.findByIdAndUpdate(revieweeId, {
      $set: { rating: Number(avgRating.toFixed(1)) },
      $inc: { reviewCount: 1, reputationScore: numericRating * 5 },
    });

    const settings = await getEffectivePlatformSettings();
    const reviewBonus = settings.reviewBonusCredits;

    // Award configured bonus credits to the reviewer for contributing feedback to the platform
    if (reviewerId && reviewBonus > 0) {
      await User.findByIdAndUpdate(reviewerId, {
        $inc: { credits: reviewBonus, reputationScore: reviewBonus },
      });

      await CreditTransaction.create({
        user: reviewerId,
        amount: reviewBonus,
        type: 'bonus',
        description: `Review bonus for evaluating session partner`,
        referenceId: review._id.toString(),
      });
    }

    // Notify reviewee and reviewer (non-blocking)
    await createAndEmitNotification({
      user: revieweeId,
      title: `New ${numericRating}-Star Review`,
      message: `${req.user?.name || 'A peer'} left a review for your '${skillSwapped || 'Skill Exchange'}' session.`,
      type: 'review_received',
      link: '/reviews',
    });

    if (reviewerId) {
      await createAndEmitNotification({
        user: reviewerId,
        title: 'Review Bonus (+2 Credits)',
        message: 'You earned +2 bonus credits for submitting a verified peer review!',
        type: 'credits_awarded',
        link: '/credits',
      });
    }

    const populated = await Review.findById(review._id).populate('reviewer', 'name avatar role');
    const bonusSuffix = reviewBonus > 0 ? ` (+${reviewBonus} bonus credits earned)` : '';
    res.status(201).json({
      success: true,
      message: `Review submitted successfully!${bonusSuffix}`,
      review: populated,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error submitting review.' });
  }
};

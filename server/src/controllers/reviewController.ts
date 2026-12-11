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
import { Skill } from '../models/Skill';
import { extractRequestIp, recordAuditEvent } from '../services/auditService';

export const getReviewsForUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId } = req.params;
    if (!isValidObjectId(userId)) {
      res.status(400).json({ success: false, message: 'Invalid user ID format.' });
      return;
    }

    const reviews = await Review.find({ reviewee: userId, status: { $ne: 'Hidden' } })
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

    if (!reviewerId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    if (!revieweeId || rating === undefined || !feedback) {
      res.status(400).json({ success: false, message: 'Reviewee, rating, and feedback are required.' });
      return;
    }

    if (!isValidObjectId(revieweeId)) {
      res.status(400).json({ success: false, message: 'Invalid reviewee user ID format.' });
      return;
    }
    if (reviewerId.toString() === revieweeId.toString()) {
      res.status(400).json({ success: false, message: 'Cannot submit a peer review for yourself.' });
      return;
    }

    const numericRating = Math.round(Number(rating));
    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      res.status(400).json({ success: false, message: 'Rating must be an integer between 1 and 5.' });
      return;
    }
    const cleanFeedback = String(feedback).trim();
    if (cleanFeedback.length < 5) {
      res.status(400).json({ success: false, message: 'Feedback must be at least 5 characters long.' });
      return;
    }
    const targetUser = await User.findById(revieweeId);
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
      const isParticipant =
        (session.mentor.toString() === reviewerId.toString() && session.learner.toString() === revieweeId) ||
        (session.learner.toString() === reviewerId.toString() && session.mentor.toString() === revieweeId);
      if (session.status !== 'completed' || !isParticipant) {
        res.status(403).json({ success: false, message: 'A completed session with this user is required to review them.' });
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
          message: 'You can only review partners with whom you have completed a session or skill exchange.',
        });
        return;
      }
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
    const avgRating = allUserReviews.reduce((sum, r) => sum + r.rating, 0) / allUserReviews.length;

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
      title: `New ${Number(rating)}-Star Review`,
      message: `${req.user?.name || 'A peer'} left a review for your '${skillSwapped || 'Skill Exchange'}' session.`,
      type: 'review_received',
      link: '/reviews',
    });

    if (reviewerId) {
      await createAndEmitNotification({
        user: reviewerId,
        title: reviewBonus > 0 ? `Review Bonus (+${reviewBonus} Credits)` : 'Review Submitted',
        message:
          reviewBonus > 0
            ? `You earned +${reviewBonus} bonus credits for submitting a verified peer review!`
            : 'Your verified peer review was submitted successfully.',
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
    if (error?.code === 11000) {
      res.status(409).json({
        success: false,
        message: 'You have already submitted a review for this session.',
      });
      return;
    }
    res.status(500).json({ success: false, message: error.message || 'Error submitting review.' });
  }
};

const serializeAdminReview = (review: any) => {
  const reviewer = review.reviewer && typeof review.reviewer === 'object'
    ? review.reviewer
    : null;
  const reviewee = review.reviewee && typeof review.reviewee === 'object'
    ? review.reviewee
    : null;
  const session = review.sessionId && typeof review.sessionId === 'object'
    ? review.sessionId
    : null;
  return {
    id: String(review._id),
    sessionId: session ? String(session._id) : '',
    sessionDate: session?.updatedAt
      ? new Date(session.updatedAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : new Date(review.createdAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
    mentorName: reviewee?.name || 'Unknown Mentor',
    mentorVerified: reviewee?.badges?.includes('Verified Mentor') || false,
    learnerName: reviewer?.name || 'Unknown Learner',
    category: review.category || 'Technology',
    skillTopic: session?.skill || review.skillSwapped,
    rating: review.rating,
    snippet: review.feedback.length > 120 ? `${review.feedback.slice(0, 117)}...` : review.feedback,
    fullText: review.feedback,
    status: review.status || 'Published',
    sessionDuration: session?.durationMinutes ? `${session.durationMinutes} min` : 'N/A',
    exchangeContext: session?.topic || 'Verified completed session',
    creditsExchanged: session?.creditsExchanged || 0,
    mentorResponse: review.mentorResponse,
    flagReason: review.flagReason,
  };
};

export const getAdminReviews = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const reviews = await Review.find()
      .populate('reviewer', 'name email role badges')
      .populate('reviewee', 'name email role badges')
      .populate('sessionId', 'skill topic durationMinutes updatedAt')
      .sort({ createdAt: -1 })
      .lean();
    const skills = await Skill.find({
      title: { $in: reviews.map((review) => review.skillSwapped).filter(Boolean) },
    }).select('title category').lean();
    const categoryByTitle = new Map(
      skills.map((skill) => [String(skill.title), String(skill.category)])
    );
    const enriched = reviews.map((review: any) => ({
      ...review,
      category: categoryByTitle.get(String(review.skillSwapped)) || 'Technology',
    }));
    const published = enriched.filter((review) => review.status !== 'Hidden');
    const average =
      published.length === 0
        ? 0
        : published.reduce((sum, review) => sum + review.rating, 0) / published.length;
    const fiveStarRate =
      published.length === 0
        ? 0
        : (published.filter((review) => review.rating === 5).length / published.length) * 100;

    res.status(200).json({
      success: true,
      metrics: {
        averageRating: Number(average.toFixed(2)),
        totalReviews: published.length,
        fiveStarRate: Number(fiveStarRate.toFixed(1)),
        flaggedReviews: enriched.filter((review) => review.status === 'Flagged').length,
      },
      reviews: enriched.map(serializeAdminReview),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching session reviews.',
    });
  }
};

export const updateAdminReview = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!isValidObjectId(id)) {
      res.status(400).json({ success: false, message: 'Invalid review ID.' });
      return;
    }
    const { status, flagReason } = req.body ?? {};
    if (status !== undefined && !['Published', 'Flagged', 'Hidden'].includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid review status.' });
      return;
    }
    if (flagReason !== undefined && (typeof flagReason !== 'string' || flagReason.length > 1000)) {
      res.status(400).json({ success: false, message: 'Flag reason must be a string up to 1000 characters.' });
      return;
    }
    const review = await Review.findById(id);
    if (!review) {
      res.status(404).json({ success: false, message: 'Review not found.' });
      return;
    }
    if (status !== undefined) review.status = status;
    if (flagReason !== undefined) review.flagReason = flagReason.trim() || undefined;
    if (status === 'Published') review.flagReason = undefined;
    await review.save();

    await recordAuditEvent({
      action: 'REVIEW_STATUS_UPDATED',
      category: 'moderation',
      actorId: req.user?._id,
      actorName: req.user?.name,
      actorRole: req.user?.role,
      targetType: 'Review',
      targetId: review._id.toString(),
      targetLabel: `Session ${review.sessionId || 'unknown'}`,
      status: review.status.toUpperCase(),
      details: { status: review.status, flagReason: review.flagReason || null },
      ipAddress: extractRequestIp(req),
    });

    res.status(200).json({ success: true, review: serializeAdminReview(review) });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error updating review.',
    });
  }
};

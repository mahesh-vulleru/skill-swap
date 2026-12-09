import { Router } from 'express';
import {
  createReview,
  getAdminReviews,
  getReviewsForUser,
  updateAdminReview,
} from '../controllers/reviewController';
import { authenticate, requireRole } from '../middleware/authMiddleware';

const router = Router();

router.get('/user/:userId', getReviewsForUser);
router.post('/', authenticate, createReview);
router.get('/admin', authenticate, requireRole(['admin']), getAdminReviews);
router.patch('/admin/:id', authenticate, requireRole(['admin']), updateAdminReview);

export default router;


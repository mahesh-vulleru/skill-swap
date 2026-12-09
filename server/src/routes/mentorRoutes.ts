import { Router } from 'express';
import {
  getMyAvailability,
  updateMyAvailability,
  getPublicMentorAvailability,
} from '../controllers/mentorAvailabilityController';
import { authenticate, requireRole } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticate);

// Student-accessible mentor availability lookup
router.get('/:mentorId/availability', getPublicMentorAvailability);

router.use(requireRole(['mentor', 'learner_mentor']));

router.get('/availability', getMyAvailability);
router.put('/availability', updateMyAvailability);

export default router;

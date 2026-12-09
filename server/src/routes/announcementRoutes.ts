import { Router } from 'express';
import {
  getActiveAnnouncement,
  recordAnnouncementEngagement,
} from '../controllers/announcementController';
import { authenticate } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticate);
router.get('/active', getActiveAnnouncement);
router.post('/:id/:action(view|click)', recordAnnouncementEngagement);

export default router;

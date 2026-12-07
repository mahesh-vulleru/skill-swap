import { Router } from 'express';
import {
  createReport,
  getReportsAdmin,
  updateReportAdmin,
} from '../controllers/reportController';
import { authenticate, requireRole } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticate);

// Any authenticated active user can submit a report
router.post('/', createReport);

// Admin-only report moderation endpoints
router.get('/', requireRole(['admin']), getReportsAdmin);
router.put('/:id', requireRole(['admin']), updateReportAdmin);
router.patch('/:id', requireRole(['admin']), updateReportAdmin);

export default router;

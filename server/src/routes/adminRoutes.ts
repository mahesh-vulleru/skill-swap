import { Router } from 'express';
import { getAllUsersAdmin, updateUserStatusAdmin, deleteUserAdmin } from '../controllers/adminController';
import { getReportsAdmin, updateReportAdmin } from '../controllers/reportController';
import { getPlatformSettingsAdmin, updatePlatformSettingsAdmin } from '../controllers/settingsController';
import { authenticate, requireRole } from '../middleware/authMiddleware';

const router = Router();

// Enforce authentication and administrative privilege on all admin routes
router.use(authenticate);
router.use(requireRole(['admin']));

router.get('/users', getAllUsersAdmin);
router.put('/users/:id', updateUserStatusAdmin);
router.delete('/users/:id', deleteUserAdmin);

router.get('/reports', getReportsAdmin);
router.put('/reports/:id', updateReportAdmin);
router.patch('/reports/:id', updateReportAdmin);

router.get('/settings', getPlatformSettingsAdmin);
router.put('/settings', updatePlatformSettingsAdmin);

export default router;

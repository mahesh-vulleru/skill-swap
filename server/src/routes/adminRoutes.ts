import { Router } from 'express';
import {
  getAllUsersAdmin,
  createUserAdmin,
  updateUserStatusAdmin,
  deleteUserAdmin,
  getModerationReportsAdmin,
  updateModerationReportAdmin,
  getSystemHealthAdmin,
} from '../controllers/adminController';
import { getReportsAdmin, updateReportAdmin } from '../controllers/reportController';
import { getPlatformSettingsAdmin, updatePlatformSettingsAdmin } from '../controllers/settingsController';
import { getAuditLogsAdmin } from '../controllers/auditController';
import {
  adjustAdminCredits,
  getAdminCreditLedger,
} from '../controllers/adminCreditController';
import {
  createAdminReportExport,
  downloadAdminReportExport,
  listAdminReportExports,
} from '../controllers/adminReportExportController';
import {
  createAnnouncementAdmin,
  listAnnouncementsAdmin,
  updateAnnouncementAdmin,
  updateAnnouncementStateAdmin,
} from '../controllers/announcementController';
import {
  checkIntegrationHealthAdmin,
  createWebhookAdmin,
  deleteWebhookAdmin,
  getIntegrationsAdmin,
  retryWebhookDeliveryAdmin,
  testWebhookAdmin,
  updateIntegrationAdmin,
  updateWebhookAdmin,
} from '../controllers/integrationController';
import { authenticate, requireRole } from '../middleware/authMiddleware';

const router = Router();

// Enforce authentication and administrative privilege on all admin routes
router.use(authenticate);
router.use(requireRole(['admin']));

router.get('/users', getAllUsersAdmin);
router.post('/users', createUserAdmin);
router.put('/users/:id', updateUserStatusAdmin);
router.delete('/users/:id', deleteUserAdmin);

router.get('/health', getSystemHealthAdmin);

router.get('/reports', getReportsAdmin);
router.put('/reports/:id', updateReportAdmin);
router.patch('/reports/:id', updateReportAdmin);
router.get('/reports/exports', listAdminReportExports);
router.post('/reports/exports', createAdminReportExport);
router.get('/reports/exports/:id/download', downloadAdminReportExport);

router.get('/moderation', getModerationReportsAdmin);
router.put('/moderation/:id', updateModerationReportAdmin);

router.get('/settings', getPlatformSettingsAdmin);
router.put('/settings', updatePlatformSettingsAdmin);

router.get('/audit-logs', getAuditLogsAdmin);
router.get('/credits/ledger', getAdminCreditLedger);
router.post('/credits/adjust', adjustAdminCredits);
router.get('/announcements', listAnnouncementsAdmin);
router.post('/announcements', createAnnouncementAdmin);
router.put('/announcements/:id', updateAnnouncementAdmin);
router.patch('/announcements/:id/state', updateAnnouncementStateAdmin);
router.get('/integrations', getIntegrationsAdmin);
router.put('/integrations/:key', updateIntegrationAdmin);
router.post('/integrations/:key/health', checkIntegrationHealthAdmin);
router.post('/integrations/webhooks', createWebhookAdmin);
router.patch('/integrations/webhooks/:id', updateWebhookAdmin);
router.delete('/integrations/webhooks/:id', deleteWebhookAdmin);
router.post('/integrations/webhooks/:id/test', testWebhookAdmin);
router.post('/integrations/deliveries/:id/retry', retryWebhookDeliveryAdmin);

export default router;

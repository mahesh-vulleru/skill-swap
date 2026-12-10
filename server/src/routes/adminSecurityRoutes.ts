import { Router } from 'express';
import { authenticate } from '../middleware/authMiddleware';
import {
  beginTwoFactorSetup,
  changeAdminPassword,
  disableTwoFactor,
  getAdminSecurity,
  revokeAdminSession,
  revokeOtherAdminSessions,
  updateAdminProfile,
  verifyTwoFactorSetup,
} from '../controllers/adminSecurityController';

const router = Router();

router.use(authenticate);
router.get('/profile', getAdminSecurity);
router.put('/profile', updateAdminProfile);
router.put('/password', changeAdminPassword);
router.post('/2fa/setup', beginTwoFactorSetup);
router.post('/2fa/verify', verifyTwoFactorSetup);
router.post('/2fa/disable', disableTwoFactor);
router.delete('/sessions/:id', revokeAdminSession);
router.delete('/sessions', revokeOtherAdminSessions);

export default router;

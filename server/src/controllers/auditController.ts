import { Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import { listAuditLogs } from '../services/auditService';

export const getAuditLogsAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    if (req.user.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: `Access denied. This action requires one of the following roles: [admin]. Current role: '${req.user.role}'.`,
        code: 'FORBIDDEN_ROLE',
      });
      return;
    }

    const page = req.query.page ? Number(req.query.page) : 1;
    const limit = req.query.limit ? Number(req.query.limit) : 20;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const action = typeof req.query.action === 'string' ? req.query.action : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;

    const result = await listAuditLogs({ page, limit, category, action, search });

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching audit logs.',
    });
  }
};

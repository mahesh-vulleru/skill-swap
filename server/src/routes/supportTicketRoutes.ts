import { Router } from 'express';
import {
  addSupportTicketReply,
  createSupportTicket,
  getSupportTicket,
  listSupportTickets,
  updateSupportTicket,
} from '../controllers/supportTicketController';
import { authenticate } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticate);
router.get('/', listSupportTickets);
router.post('/', createSupportTicket);
router.get('/:id', getSupportTicket);
router.post('/:id/replies', addSupportTicketReply);
router.patch('/:id', updateSupportTicket);

export default router;

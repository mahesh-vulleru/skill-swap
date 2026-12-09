import { Router } from 'express';
import {
  listMentorStudentsProgress,
  getMentorStudentProgressById,
  updateStudentGoals,
  addStudentMilestone,
  toggleStudentMilestone,
  addMentorNote,
} from '../controllers/studentProgressController';
import { authenticate, requireRole } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticate);
router.use(requireRole(['mentor', 'learner_mentor']));

router.get('/students/progress', listMentorStudentsProgress);
router.get('/students/:studentId/progress', getMentorStudentProgressById);
router.put('/students/:studentId/goals', updateStudentGoals);
router.post('/students/:studentId/milestones', addStudentMilestone);
router.patch('/students/:studentId/milestones/:milestoneId', toggleStudentMilestone);
router.post('/students/:studentId/notes', addMentorNote);

export default router;

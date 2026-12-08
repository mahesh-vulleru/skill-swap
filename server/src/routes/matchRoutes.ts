import { Router } from 'express';
import { getMatches } from '../controllers/matchController';
import { optionalAuthenticate } from '../middleware/authMiddleware';

const router = Router();

// Allow optional auth header extraction for personalized matching without blocking public callers
router.get('/', optionalAuthenticate, getMatches);

export default router;


import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { config } from './config/env';
import { errorHandler } from './middleware/errorMiddleware';
import { maintenanceMiddleware } from './middleware/maintenanceMiddleware';

// Route imports
import healthRoutes from './routes/healthRoutes';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import skillRoutes from './routes/skillRoutes';
import categoryRoutes from './routes/categoryRoutes';
import matchRoutes from './routes/matchRoutes';
import exchangeRoutes from './routes/exchangeRoutes';
import sessionRoutes from './routes/sessionRoutes';
import messageRoutes from './routes/messageRoutes';
import reviewRoutes from './routes/reviewRoutes';
import creditRoutes from './routes/creditRoutes';
import notificationRoutes from './routes/notificationRoutes';
import adminRoutes from './routes/adminRoutes';
import analyticsRoutes from './routes/analyticsRoutes';
import reportRoutes from './routes/reportRoutes';
import mentorRoutes from './routes/mentorRoutes';
import announcementRoutes from './routes/announcementRoutes';
import supportTicketRoutes from './routes/supportTicketRoutes';
import adminSecurityRoutes from './routes/adminSecurityRoutes';

const ALLOWED_ORIGINS = new Set([
  config.clientUrl.replace(/\/+$/, ''),
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]);

export const isAllowedCorsOrigin = (origin?: string): boolean => {
  if (!origin) return true;
  const normalized = origin.replace(/\/+$/, '');
  if (ALLOWED_ORIGINS.has(normalized)) return true;
  if (config.nodeEnv !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized)) {
    return true;
  }
  return false;
};

export const createApp = (): Application => {
  const app = express();

  // Middlewares
  app.use(
    cors({
      origin: (origin, callback) => {
        if (isAllowedCorsOrigin(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} not allowed by CORS`));
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  if (config.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  // Maintenance mode gate (allows health, auth login/me, and admin routes)
  app.use(maintenanceMiddleware);

  // API Routes
  app.use('/api', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/skills', skillRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/matches', matchRoutes);
  app.use('/api/exchanges', exchangeRoutes);
  app.use('/api/sessions', sessionRoutes);
  app.use('/api/messages', messageRoutes);
  app.use('/api/reviews', reviewRoutes);
  app.use('/api/credits', creditRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/announcements', announcementRoutes);
  app.use('/api/support-tickets', supportTicketRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/admin/security', adminSecurityRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/mentor', mentorRoutes);

  // 404 Handler
  app.use((req: Request, res: Response) => {
    res.status(404).json({ success: false, message: `Cannot ${req.method} ${req.originalUrl}` });
  });

  // Centralized Error Handler
  app.use(errorHandler);

  return app;
};

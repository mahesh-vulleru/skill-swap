import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { createApp, isAllowedCorsOrigin } from './app';
import { config } from './config/env';
import { connectDB, isInMemoryMode } from './config/db';
import { seedInMemoryStore } from './config/memoryStore';
import { setupSocket } from './sockets/chatSocket';
import { seedDatabase } from './utils/seedData';

const startServer = async () => {
  const app = createApp();
  const server = http.createServer(app);

  // Setup Socket.IO
  const io = new SocketIOServer(server, {
    cors: {
      origin: (origin, callback) => {
        if (isAllowedCorsOrigin(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} not allowed by Socket.IO CORS`));
        }
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  app.set('io', io);
  setupSocket(io);

  // Connect to MongoDB (falls back to in-memory store if unreachable)
  await connectDB();

  // Auto-seed if database is fresh or in-memory fallback is active
  try {
    if (isInMemoryMode()) {
      await seedInMemoryStore();
    } else if (config.nodeEnv !== 'production' || process.env.ALLOW_PROD_SEED) {
      await seedDatabase();
    }
  } catch (err) {
    console.warn('[Server] Seed check finished:', err);
  }

  // Start listening
  server.listen(config.port, () => {
    console.log(`=================================================`);
    console.log(`🚀 SkillSwap Backend API running on port ${config.port}`);
    console.log(`📡 Environment: ${config.nodeEnv}`);
    console.log(`💾 Database mode: ${isInMemoryMode() ? 'in-memory fallback' : 'MongoDB'}`);
    console.log(`🩺 Health check: http://localhost:${config.port}/api/health`);
    console.log(`=================================================`);
  });
};

startServer().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});

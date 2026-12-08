import mongoose from 'mongoose';
import { config } from './env';

/**
 * Establishes the MongoDB connection.
 *
 * Concurrency & Transactions Note:
 * Multi-document MongoDB ACID transactions (used in `sessionBookingService` and `creditLedgerService`)
 * require MongoDB running as a replica set (e.g., MongoDB Atlas or local `mongod --replSet rs0` +
 * `rs.initiate()`). When connected to a standalone local `mongod` instance, booking operations fall
 * back to sorted per-participant mutex serialization + MongoDB partial unique indexes, and ledger
 * operations fall back to atomic conditional transitions + reverse-ordered compensation rollbacks.
 */
export const connectDB = async (): Promise<void> => {
  try {
    const conn = await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[MongoDB] Connected successfully to host: ${conn.connection.host}, database: ${conn.connection.name}`);
  } catch (error) {
    console.error('[MongoDB] Connection error with primary URI:', error);

    // If primary URI fails in development, attempt local instance fallback
    if (config.nodeEnv !== 'production') {
      const localUri = 'mongodb://127.0.0.1:27017/skillswap';
      if (config.mongoUri !== localUri) {
        try {
          console.log('[MongoDB] Attempting fallback to local instance (127.0.0.1:27017)...');
          const localConn = await mongoose.connect(localUri, {
            serverSelectionTimeoutMS: 3000,
          });
          console.log(`[MongoDB] Connected successfully to local fallback: ${localConn.connection.host}, database: ${localConn.connection.name}`);
          return;
        } catch (fallbackError) {
          console.error('[MongoDB] Local fallback also failed:', fallbackError);
        }
      }
    }

    // Fail safely and prevent application from silently running in disconnected state
    throw new Error(`[MongoDB] Critical: Unable to establish database connection. ${(error as any)?.message || error}`);
  }
};

export const getDatabaseStatus = (): 'connected' | 'connecting' | 'disconnecting' | 'disconnected' => {
  switch (mongoose.connection.readyState) {
    case 1:
      return 'connected';
    case 2:
      return 'connecting';
    case 3:
      return 'disconnecting';
    default:
      return 'disconnected';
  }
};

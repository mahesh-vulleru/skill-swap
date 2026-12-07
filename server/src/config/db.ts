import mongoose from 'mongoose';
import { config } from './env';

/**
 * Connects to MongoDB.
 *
 * Replica-Set & Transaction Note:
 * Multi-document ACID transactions in `creditLedgerService` require MongoDB running as a
 * replica set (e.g., MongoDB Atlas or local `mongod --replSet rs0`). When connected to a
 * standalone local `mongod` instance, ledger operations automatically fall back to atomic
 * conditional transitions + reverse-ordered compensation rollbacks + unique partial indexes.
 */
export const connectDB = async (): Promise<void> => {
  try {
    const conn = await mongoose.connect(config.mongoUri);
    console.log(`[MongoDB] Connected successfully to host: ${conn.connection.host}, database: ${conn.connection.name}`);
  } catch (error) {
    console.error('[MongoDB] Connection error with primary URI:', error);
    // If primary URI fails (e.g. DNS SRV failure or offline), attempt local instance fallback
    const localUri = 'mongodb://127.0.0.1:27017/skillswap';
    if (config.mongoUri !== localUri) {
      try {
        console.log('[MongoDB] Attempting fallback to local instance (127.0.0.1:27017)...');
        const localConn = await mongoose.connect(localUri);
        console.log(`[MongoDB] Connected successfully to local fallback: ${localConn.connection.host}, database: ${localConn.connection.name}`);
      } catch (fallbackError) {
        console.error('[MongoDB] Local fallback also failed:', fallbackError);
      }
    }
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

import mongoose from 'mongoose';
import { config } from './env';

let inMemoryMode = false;

export const isInMemoryMode = (): boolean =>
  inMemoryMode && mongoose.connection.readyState !== 1;

export const setInMemoryModeForTests = (enabled: boolean): void => {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('In-memory test mode is only available during tests.');
  }
  inMemoryMode = enabled;
};

/**
 * Establishes the MongoDB connection.
 *
 * Concurrency & Transactions Note:
 * Multi-document MongoDB ACID transactions (used in `sessionBookingService` and `creditLedgerService`)
 * require MongoDB running as a replica set (e.g., MongoDB Atlas or local `mongod --replSet rs0` +
 * `rs.initiate()`). When connected to a standalone local `mongod` instance, booking operations fall
 * back to sorted per-participant mutex serialization + MongoDB partial unique indexes, and ledger
 * operations fall back to atomic conditional transitions + reverse-ordered compensation rollbacks.
 *
 * If neither the configured URI nor a local `127.0.0.1:27017` MongoDB instance is reachable,
 * the server automatically activates an in-memory fallback store so local development and auth
 * work out of the box without connection-refused or buffering-timeout errors.
 */
export const connectDB = async (): Promise<void> => {
  const connectOptions = {
    serverSelectionTimeoutMS: 3000,
    connectTimeoutMS: 3000,
  };

  try {
    const conn = await mongoose.connect(config.mongoUri, connectOptions);
    inMemoryMode = false;
    console.log(`[MongoDB] Connected successfully to host: ${conn.connection.host}, database: ${conn.connection.name}`);
    return;
  } catch (error) {
    console.warn('[MongoDB] Primary URI connection failed:', (error as Error).message);
  }

  const localUri = 'mongodb://127.0.0.1:27017/skillswap';
  if (config.mongoUri !== localUri) {
    try {
      console.log('[MongoDB] Attempting fallback to local instance (127.0.0.1:27017)...');
      const localConn = await mongoose.connect(localUri, connectOptions);
      inMemoryMode = false;
      console.log(`[MongoDB] Connected successfully to local fallback: ${localConn.connection.host}, database: ${localConn.connection.name}`);
      return;
    } catch (fallbackError) {
      console.warn('[MongoDB] Local fallback failed:', (fallbackError as Error).message);
    }
  }

  inMemoryMode = true;
  mongoose.set('bufferCommands', false);
  console.warn('[MongoDB] No reachable MongoDB instance found. Running with in-memory fallback store.');
};

export const getDatabaseStatus = ():
  | 'connected'
  | 'connecting'
  | 'disconnecting'
  | 'disconnected'
  | 'in-memory' => {
  switch (mongoose.connection.readyState) {
    case 1:
      return 'connected';
    case 2:
      return 'connecting';
    case 3:
      return 'disconnecting';
    default:
      return inMemoryMode ? 'in-memory' : 'disconnected';
  }
};

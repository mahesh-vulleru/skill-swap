import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { Message } from '../models/Message';
import { User } from '../models/User';
import { config } from '../config/env';
import { isValidObjectId } from '../utils/security';

let activeIo: Server | null = null;
const onlineUsers = new Map<string, Set<string>>(); // userId -> Set<socketId>

export const setSocketServer = (io: Server | null): void => {
  activeIo = io;
  if (!io) {
    onlineUsers.clear();
  }
};

export const isUserOnline = (userId: string): boolean => {
  const cleanId = String(userId || '').trim();
  if (!cleanId) return false;
  if ((onlineUsers.get(cleanId)?.size ?? 0) > 0) return true;
  const room = activeIo?.sockets?.adapter?.rooms?.get(`user:${cleanId}`);
  return Boolean(room && room.size > 0);
};

/**
 * Emits a `notification_received` event to the target user's Socket.IO room if online.
 * Never throws so HTTP workflows remain resilient if sockets are unavailable.
 */
export const emitNotificationToUser = (userId: string, notification: unknown): boolean => {
  try {
    const cleanId = String(userId || '').trim();
    if (!cleanId || !activeIo || !isUserOnline(cleanId)) {
      return false;
    }

    activeIo.to(`user:${cleanId}`).emit('notification_received', notification);
    return true;
  } catch (err) {
    console.warn('[Socket.IO] Non-blocking notification emit failed:', err);
    return false;
  }
};

export const setupSocket = (io: Server): void => {
  setSocketServer(io);

  io.use(async (socket, next) => {
    try {
      let token = socket.handshake.auth?.token;
      if (!token && socket.handshake.headers.authorization) {
        const [scheme, value] = socket.handshake.headers.authorization.split(' ');
        if (scheme === 'Bearer') token = value;
      }
      if (typeof token !== 'string' || !token.trim()) {
        return next(new Error('Authentication error: Missing token'));
      }

      const decoded = jwt.verify(token.trim(), config.jwtSecret) as { id: string };
      if (!isValidObjectId(decoded.id)) {
        return next(new Error('Authentication error: Invalid user ID'));
      }
      const user = await User.findById(decoded.id).select('-password');
      if (!user || user.status === 'inactive') {
        return next(new Error('Authentication error: User not found or inactive'));
      }
      socket.data.user = user;
      next();
    } catch {
      next(new Error('Authentication error: Invalid or expired token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user;
    if (!user) {
      socket.disconnect(true);
      return;
    }
    const userId = user._id.toString();
    let sockets = onlineUsers.get(userId);
    if (!sockets) {
      sockets = new Set<string>();
      onlineUsers.set(userId, sockets);
    }
    sockets.add(socket.id);
    socket.join(`user:${userId}`);
    io.emit('online_users', Array.from(onlineUsers.keys()));

    socket.on('send_message', async (data: { receiverId: string; content: string }) => {
      try {
        const { receiverId, content } = data;
        const senderId = user._id;
        if (!isValidObjectId(receiverId)) {
          socket.emit('message_error', { message: 'Invalid receiver ID format.' });
          return;
        }
        if (senderId.toString() === receiverId) {
          socket.emit('message_error', { message: 'Cannot send a message to yourself.' });
          return;
        }
        const cleanContent = typeof content === 'string' ? content.trim() : '';
        if (!cleanContent || cleanContent.length > 5000) {
          socket.emit('message_error', { message: 'Message content must be between 1 and 5000 characters.' });
          return;
        }
        const receiver = await User.findById(receiverId).select('status');
        if (!receiver || receiver.status === 'inactive') {
          socket.emit('message_error', { message: 'Receiver not found or inactive.' });
          return;
        }
        const msg = await Message.create({
          sender: senderId,
          receiver: receiverId,
          content: cleanContent,
          read: false,
        });

        const populated = await Message.findById(msg._id)
          .populate('sender', 'name avatar')
          .populate('receiver', 'name avatar');

        // Emit to sender
        socket.emit('message_sent', populated);

        // Emit to receiver's private room
        io.to(`user:${receiverId}`).emit('receive_message', populated);
      } catch (err) {
        console.error('[Socket.IO] Message error:', err);
      }
    });

    socket.on('typing', ({ receiverId }: { receiverId: string }) => {
      if (isValidObjectId(receiverId)) {
        io.to(`user:${receiverId}`).emit('user_typing', { senderId: userId });
      }
    });

    socket.on('stop_typing', ({ receiverId }: { receiverId: string }) => {
      if (isValidObjectId(receiverId)) {
        io.to(`user:${receiverId}`).emit('user_stopped_typing', { senderId: userId });
      }
    });

    socket.on('disconnect', () => {
      for (const [userId, sockets] of onlineUsers.entries()) {
        if (sockets.has(socket.id)) {
          sockets.delete(socket.id);
          if (sockets.size === 0) {
            onlineUsers.delete(userId);
          }
          break;
        }
      }
      io.emit('online_users', Array.from(onlineUsers.keys()));
      console.log(`[Socket.IO] Client disconnected: ${socket.id} (User: ${userId})`);
    });
  });
};

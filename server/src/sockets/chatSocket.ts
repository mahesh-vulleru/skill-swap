import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { Message } from '../models/Message';
import { User } from '../models/User';
import { config } from '../config/env';
import { isValidObjectId } from '../utils/security';

let activeIo: Server | null = null;
const onlineUsers = new Map<string, Set<string>>();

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

  io.use(async (socket: Socket, next) => {
    try {
      let token = socket.handshake.auth?.token;

      if (!token && socket.handshake.headers?.authorization) {
        const parts = socket.handshake.headers.authorization.split(' ');
        if (parts.length === 2 && parts[0] === 'Bearer') {
          token = parts[1];
        }
      }

      if (!token || typeof token !== 'string' || token.trim() === '') {
        return next(new Error('Authentication error: Missing token'));
      }

      const decoded = jwt.verify(token.trim(), config.jwtSecret) as { id: string; role: string };
      const user = await User.findById(decoded.id).select('-password');
      if (!user || user.status === 'inactive') {
        return next(new Error('Authentication error: User not found or inactive'));
      }

      socket.data.user = user;
      next();
    } catch (err: any) {
      console.warn(`[Socket.IO] Auth rejected for socket ${socket.id}: ${err.message}`);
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
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId)!.add(socket.id);
    socket.join(`user:${userId}`);
    io.emit('online_users', Array.from(onlineUsers.keys()));

    socket.on('send_message', async (data: { receiverId: string; content: string }) => {
      try {
        const { receiverId, content } = data;
        if (!receiverId || !content) {
          socket.emit('message_error', { message: 'Receiver and content are required.' });
          return;
        }
        if (!isValidObjectId(receiverId)) {
          socket.emit('message_error', { message: 'Invalid receiver ID format.' });
          return;
        }
        if (userId === receiverId) {
          socket.emit('message_error', { message: 'Cannot send message to yourself.' });
          return;
        }

        const cleanContent = String(content).trim();
        if (!cleanContent || cleanContent.length > 5000) {
          socket.emit('message_error', { message: 'Message content must be between 1 and 5000 characters.' });
          return;
        }

        const receiver = await User.findById(receiverId);
        if (!receiver || receiver.status === 'inactive') {
          socket.emit('message_error', { message: 'Receiver not found or inactive.' });
          return;
        }

        const msg = await Message.create({
          sender: user._id,
          receiver: receiverId,
          content: cleanContent,
          read: false,
        });
        const populated = await Message.findById(msg._id)
          .populate('sender', 'name avatar')
          .populate('receiver', 'name avatar');

        socket.emit('message_sent', populated);
        io.to(`user:${receiverId}`).emit('receive_message', populated);
      } catch (err: any) {
        console.error('[Socket.IO] send_message error:', err);
        socket.emit('message_error', { message: 'Server error processing message.' });
      }
    });

    socket.on('typing', ({ receiverId }: { receiverId: string }) => {
      if (receiverId && isValidObjectId(receiverId)) {
        io.to(`user:${receiverId}`).emit('user_typing', { senderId: userId });
      }
    });

    socket.on('stop_typing', ({ receiverId }: { receiverId: string }) => {
      if (receiverId && isValidObjectId(receiverId)) {
        io.to(`user:${receiverId}`).emit('user_stopped_typing', { senderId: userId });
      }
    });

    socket.on('disconnect', () => {
      const userSockets = onlineUsers.get(userId);
      if (userSockets) {
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          onlineUsers.delete(userId);
        }
      }
      io.emit('online_users', Array.from(onlineUsers.keys()));
    });
  });
};

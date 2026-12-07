import { Server, Socket } from 'socket.io';
import { Message } from '../models/Message';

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

  io.on('connection', (socket: Socket) => {
    console.log(`[Socket.IO] Client connected: ${socket.id}`);

    socket.on('user_connected', (userId: string) => {
      const cleanId = String(userId || '').trim();
      if (!cleanId) return;

      let sockets = onlineUsers.get(cleanId);
      if (!sockets) {
        sockets = new Set<string>();
        onlineUsers.set(cleanId, sockets);
      }
      sockets.add(socket.id);

      socket.join(`user:${cleanId}`);
      io.emit('online_users', Array.from(onlineUsers.keys()));
      console.log(`[Socket.IO] User registered online: ${cleanId}`);
    });

    socket.on('join_chat', (chatRoom: string) => {
      socket.join(chatRoom);
    });

    socket.on('send_message', async (data: { senderId: string; receiverId: string; content: string }) => {
      try {
        const { senderId, receiverId, content } = data;
        if (!senderId || !receiverId || !content?.trim() || senderId === receiverId) {
          return;
        }
        const msg = await Message.create({
          sender: senderId,
          receiver: receiverId,
          content: content.trim(),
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

    socket.on('typing', ({ senderId, receiverId }) => {
      io.to(`user:${receiverId}`).emit('user_typing', { senderId });
    });

    socket.on('stop_typing', ({ senderId, receiverId }) => {
      io.to(`user:${receiverId}`).emit('user_stopped_typing', { senderId });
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
      console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
    });
  });
};


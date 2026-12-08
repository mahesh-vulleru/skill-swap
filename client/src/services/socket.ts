import { io, Socket } from 'socket.io-client';

const SOCKET_URL = import.meta.env?.VITE_SOCKET_URL || undefined;

let socket: Socket | null = null;
let activeUserId: string | undefined;
let lastRegisteredUserId: string | undefined;

export const getSocket = (userId?: string): Socket => {
  if (userId) {
    activeUserId = userId;
  }

  if (!socket) {
    const socketOptions = {
      autoConnect: true,
      transports: ['websocket', 'polling'] as string[],
    };
    socket = SOCKET_URL ? io(SOCKET_URL, socketOptions) : io(socketOptions);

    socket.on('connect', () => {
      console.log('[Socket] Connected to server:', socket?.id);
      if (activeUserId) {
        socket?.emit('user_connected', activeUserId);
        lastRegisteredUserId = activeUserId;
      }
    });

    socket.on('disconnect', () => {
      lastRegisteredUserId = undefined;
    });
  }

  if (userId && socket.connected && lastRegisteredUserId !== userId) {
    socket.emit('user_connected', userId);
    lastRegisteredUserId = userId;
  }

  return socket;
};

import { io, Socket } from 'socket.io-client';

const SOCKET_URL = import.meta.env?.VITE_SOCKET_URL || undefined;

let socket: Socket | null = null;

export const getSocket = (_userId?: string): Socket => {
  const token = localStorage.getItem('skillswap_token');
  if (!socket) {
    const socketOptions = {
      autoConnect: false,
      transports: ['websocket', 'polling'] as string[],
      auth: { token: token || '' },
    };
    socket = SOCKET_URL ? io(SOCKET_URL, socketOptions) : io(socketOptions);

    socket.on('connect', () => {
      console.log('[Socket] Connected to server with authenticated ID:', socket?.id);
    });

    socket.on('connect_error', (err) => {
      console.warn('[Socket] Connection auth error:', err.message);
    });
  }

  socket.auth = { token: token || '' };
  if (token && !socket.connected) {
    socket.connect();
  }

  return socket;
};

export const disconnectSocket = (): void => {
  socket?.disconnect();
  socket = null;
};

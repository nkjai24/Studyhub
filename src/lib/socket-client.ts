import { Socket } from 'socket.io-client';
import { socketService } from '@/sockets/socket';

export const getSocket = (): Socket => {
  let socket = socketService.getSocket();
  if (!socket) {
    const token = localStorage.getItem('token') || '';
    socket = socketService.connect(token);
  }
  return socket;
};

export const disconnectSocket = () => {
  socketService.disconnect();
};

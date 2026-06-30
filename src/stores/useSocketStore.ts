import { create } from 'zustand';
import { socketService } from '@/sockets/socket';

interface SocketState {
  isConnected: boolean;
  setConnected: (status: boolean) => void;
  emit: (event: string, data: any) => void;
  on: (event: string, callback: (...args: any[]) => void) => void;
  off: (event: string, callback: (...args: any[]) => void) => void;
}

export const useSocketStore = create<SocketState>((set) => ({
  isConnected: false,
  setConnected: (status) => set({ isConnected: status }),

  emit: (event, data) => {
    const socket = socketService.getSocket();
    if (socket) {
      socket.emit(event, data);
    }
  },

  on: (event, callback) => {
    const socket = socketService.getSocket();
    if (socket) {
      socket.on(event, callback);
    }
  },

  off: (event, callback) => {
    const socket = socketService.getSocket();
    if (socket) {
      socket.off(event, callback);
    }
  },
}));

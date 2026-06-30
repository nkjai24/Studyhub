import { create } from 'zustand';

interface Room {
  _id: string;
  name: string;
  description?: string;
  category: string;
}

interface Member {
  userId: string;
  displayName: string;
  status: string;
  avatarUrl?: string;
}

interface RoomState {
  currentRoom: Room | null;
  members: Member[];
  setCurrentRoom: (room: Room | null) => void;
  setMembers: (members: Member[]) => void;
  updateMemberStatus: (userId: string, status: string) => void;
}

export const useRoomStore = create<RoomState>((set) => ({
  currentRoom: null,
  members: [],
  setCurrentRoom: (room) => set({ currentRoom: room }),
  setMembers: (members) => set({ members }),
  updateMemberStatus: (userId, status) => set((state) => ({
    members: state.members.map(m => m.userId === userId ? { ...m, status } : m)
  })),
}));

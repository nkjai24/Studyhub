import { create } from 'zustand';

type UserStatus = 'online' | 'idle' | 'studying' | 'in-meeting' | 'screen-sharing' | 'offline';

interface PresenceState {
  userStatuses: Record<string, UserStatus>;
  updateStatus: (userId: string, status: UserStatus) => void;
  bulkUpdateStatuses: (statuses: Record<string, UserStatus>) => void;
}

export const usePresenceStore = create<PresenceState>((set) => ({
  userStatuses: {},
  updateStatus: (userId, status) => set((state) => ({
    userStatuses: { ...state.userStatuses, [userId]: status }
  })),
  bulkUpdateStatuses: (userStatuses) => set({ userStatuses }),
}));

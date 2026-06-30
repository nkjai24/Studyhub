import { create } from 'zustand';

interface Participant {
  userId: string;
  displayName: string;
  avatarUrl?: string;
  isHost: boolean;
  isVideoOff: boolean;
  isMuted: boolean;
  isSharing: boolean;
}

interface MeetingState {
  activeMeeting: {
    code: string;
    roomId: string;
    isHost: boolean;
  } | null;
  participants: Participant[];
  joinRequests: any[];
  isLobbyOpen: boolean;
  
  setMeeting: (meeting: any) => void;
  clearMeeting: () => void;
  setParticipants: (participants: Participant[]) => void;
  addParticipant: (participant: Participant) => void;
  removeParticipant: (userId: string) => void;
  updateParticipant: (userId: string, updates: Partial<Participant>) => void;
  addJoinRequest: (request: any) => void;
  removeJoinRequest: (requestId: string) => void;
}

export const useMeetingStore = create<MeetingState>((set) => ({
  activeMeeting: null,
  participants: [],
  joinRequests: [],
  isLobbyOpen: false,

  setMeeting: (meeting) => set({ activeMeeting: meeting }),
  clearMeeting: () => set({ activeMeeting: null, participants: [], joinRequests: [] }),
  
  setParticipants: (participants) => set({ participants }),
  
  addParticipant: (participant) => set((state) => ({
    participants: [...state.participants.filter(p => p.userId !== participant.userId), participant]
  })),

  removeParticipant: (userId) => set((state) => ({
    participants: state.participants.filter(p => p.userId !== userId)
  })),

  updateParticipant: (userId, updates) => set((state) => ({
    participants: state.participants.map(p => p.userId === userId ? { ...p, ...updates } : p)
  })),

  addJoinRequest: (request) => set((state) => ({
    joinRequests: [...state.joinRequests, request]
  })),

  removeJoinRequest: (requestId) => set((state) => ({
    joinRequests: state.joinRequests.filter(r => r.id !== requestId)
  }))
}));

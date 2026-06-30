import { create } from 'zustand';

interface Participant {
  userId: string;
  displayName: string;
  isMuted: boolean;
  isCameraOff?: boolean;
  isSharing?: boolean;
  stream?: MediaStream;
}

interface MediaState {
  localStream: MediaStream | null;
  remoteParticipants: Map<string, Participant>;
  activeSpeakerId: string | null;
  layoutMode: 'grid' | 'speaker';
  isMicOn: boolean;
  isCamOn: boolean;
  isScreenSharing: boolean;
  
  setLocalStream: (stream: MediaStream | null) => void;
  updateParticipant: (userId: string, updates: Partial<Participant>) => void;
  removeParticipant: (userId: string) => void;
  setActiveSpeaker: (userId: string | null) => void;
  setLayoutMode: (mode: 'grid' | 'speaker') => void;
  setMicStatus: (status: boolean) => void;
  setCamStatus: (status: boolean) => void;
  setScreenSharing: (status: boolean) => void;
}

export const useMediaStore = create<MediaState>((set) => ({
  localStream: null,
  remoteParticipants: new Map(),
  activeSpeakerId: null,
  layoutMode: 'grid',
  isMicOn: true,
  isCamOn: true,
  isScreenSharing: false,

  setLocalStream: (localStream) => set({ localStream }),
  
  updateParticipant: (userId, updates) => set((state) => {
    const next = new Map(state.remoteParticipants);
    const existing = next.get(userId) || { userId, displayName: 'Unknown', isMuted: false };
    next.set(userId, { ...existing, ...updates });
    return { remoteParticipants: next };
  }),

  removeParticipant: (userId) => set((state) => {
    const next = new Map(state.remoteParticipants);
    next.delete(userId);
    return { remoteParticipants: next };
  }),

  setActiveSpeaker: (activeSpeakerId) => set({ activeSpeakerId }),
  setLayoutMode: (layoutMode) => set({ layoutMode }),
  setMicStatus: (isMicOn) => set({ isMicOn }),
  setCamStatus: (isCamOn) => set({ isCamOn }),
  setScreenSharing: (isScreenSharing) => set({ isScreenSharing }),
}));

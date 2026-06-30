import { create } from 'zustand';

type ModalType = 'invite' | 'profile' | 'friendRequest' | 'resourcePreview' | 'meetingParticipants' | 'editProfile' | null;

interface ModalState {
  type: ModalType;
  data: any;
  isOpen: boolean;
  openModal: (type: ModalType, data?: any) => void;
  closeModal: () => void;
}

export const useModalStore = create<ModalState>((set) => ({
  type: null,
  data: null,
  isOpen: false,
  openModal: (type, data = null) => set({ type, data, isOpen: true }),
  closeModal: () => set({ type: null, data: null, isOpen: false }),
}));

import React from 'react';
import { useModalStore } from '@/store/useModalStore';
import { InviteModal } from './InviteModal';
import { ProfileModal } from './ProfileModal';
// Import other modals as they are created

export function ModalProvider() {
  const { type, isOpen, closeModal } = useModalStore();

  if (!isOpen) return null;

  return (
    <>
      {type === 'invite' && <InviteModal />}
      {type === 'profile' && <ProfileModal />}
      {/* Add other modal components here */}
    </>
  );
}

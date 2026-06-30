export interface Participant {
  userId: string;
  displayName: string;
  socketId: string;
  isMuted: boolean;
  isCameraOff: boolean;
  isSharing: boolean;
  role: 'host' | 'participant';
  isHandRaised?: boolean;
}

export interface ChatMsg {
  id: string;
  userId: string;
  displayName: string;
  content: string;
  ts: string;
}

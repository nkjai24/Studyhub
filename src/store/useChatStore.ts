import { create } from 'zustand';

interface Message {
  _id: string;
  roomId?: string;
  conversationId?: string;
  senderId: {
    _id: string;
    displayName: string;
    avatarUrl?: string;
  };
  senderName: string;
  content: string;
  type: 'text' | 'image' | 'video' | 'audio' | 'document';
  reactions: any[];
  replyTo?: any;
  mentions: string[];
  attachments: any[];
  edited: boolean;
  pinned: boolean;
  createdAt: string;
}

interface ChatState {
  messages: Message[];
  pinnedMessages: Message[];
  activeThread: Message | null;
  setMessages: (messages: Message[]) => void;
  addMessage: (message: Message) => void;
  updateMessage: (messageId: string, updates: Partial<Message>) => void;
  setPinnedMessages: (messages: Message[]) => void;
  setActiveThread: (message: Message | null) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  messages: [],
  pinnedMessages: [],
  activeThread: null,
  setMessages: (messages) => set({ messages }),
  addMessage: (message) => set((state) => ({ 
    messages: [...state.messages, message] 
  })),
  updateMessage: (messageId, updates) => set((state) => ({
    messages: state.messages.map(m => m._id === messageId ? { ...m, ...updates } : m),
    pinnedMessages: state.pinnedMessages.map(m => m._id === messageId ? { ...m, ...updates } : m)
  })),
  setPinnedMessages: (pinnedMessages) => set({ pinnedMessages }),
  setActiveThread: (activeThread) => set({ activeThread }),
}));

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from '@/services/api';
import { toast } from 'sonner';

interface User {
  bio: string;
  id: string;
  _id?: string;
  displayName: string;
  email: string;
  avatarUrl?: string;
  target_group: 'school' | 'college';
  level: number;
  xp: number;
  streak: number;
  role?: 'admin' | 'user';
  isAdmin?: boolean;
  bannerUrl: string;
  achievements?: { title: string; description?: string; icon?: string; unlockedAt?: string }[];
  skills?: string[];
  // Statistics counters
  messagesSent?: number;
  filesShared?: number;
  meetingsAttended?: number;
  friendsCount?: number;
  // Activity feed
  activities?: { description: string; timestamp: string }[];
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setAuth: (user: User, token: string) => void;
  logout: () => void;
  updateUser: (updates: Partial<User>) => void;
  refreshUser: () => Promise<void>;
  initAuth: () => Promise<void>;
  activeVoiceRoom: { id: string; name: string } | null;
  setActiveVoiceRoom: (room: { id: string; name: string } | null) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: localStorage.getItem('token'),
      isAuthenticated: !!localStorage.getItem('token'),
      isLoading: false,
      
      setAuth: (user, token) => {
        localStorage.setItem('token', token);
        set({ user, token, isAuthenticated: true });
      },

      logout: async () => {
        try {
          await api.post('/auth/logout');
        } catch (err) {
          console.error('logout error:', err);
        }
        localStorage.removeItem('token');
        set({ user: null, token: null, isAuthenticated: false });
      },

      updateUser: (updates) => {
        set((state) => ({
          user: state.user ? { ...state.user, ...updates } : null
        }));
      },

      refreshUser: async () => {
        try {
          set({ isLoading: true });
          const { data } = await api.get('/auth/me');
          set({ user: data.user, isAuthenticated: true });
        } catch (err) {
          get().logout();
        } finally {
          set({ isLoading: false });
        }
      },

      // Called once on app startup to restore session after refresh
      initAuth: async () => {
        const { token } = get();
        if (token) {
          try {
            set({ isLoading: true });
            const { data } = await api.get('/auth/me');
            
            // Proactively display daily login toast if it is a new login day
            if (data.dailyLoginAwarded) {
              const streak = data.streak || 0;
              toast.info(`Daily Login Bonus! +25 XP. Streak: ${streak} days 🔥`);
            }
            
            set({ user: data.user, isAuthenticated: true });
          } catch (err) {
            // Token is expired or invalid — clean up
            localStorage.removeItem('token');
            set({ user: null, token: null, isAuthenticated: false });
          } finally {
            set({ isLoading: false });
          }
        }
      },

      activeVoiceRoom: null,
      setActiveVoiceRoom: (activeVoiceRoom) => set({ activeVoiceRoom }),
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ token: state.token, user: state.user }), // Persist both token and user
    }
  )
);

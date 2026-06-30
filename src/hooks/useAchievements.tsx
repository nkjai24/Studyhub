import { useEffect, useRef } from 'react';
import { getSocket } from '@/lib/socket-client';
import { useAuthStore } from '@/stores/useAuthStore';
import { toast } from 'sonner';
import { Zap, Star, Trophy, Flame } from 'lucide-react';

interface AchievementToast {
  type: 'xp' | 'level_up' | 'achievement' | 'streak';
  amount?: number;
  level?: number;
  title?: string;
  description?: string;
  streak?: number;
}

export function useAchievements() {
  const socket = getSocket();
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    const handleXPGained = (data: {
      amount: number;
      reason?: string;
      xp?: number;
      level?: number;
      messagesSent?: number;
      filesShared?: number;
      meetingsAttended?: number;
    }) => {
      // Immediately sync Zustand store with latest values from server
      const updates: Partial<any> = {};
      if (data.xp !== undefined) updates.xp = data.xp;
      if (data.level !== undefined) updates.level = data.level;
      if (data.messagesSent !== undefined) updates.messagesSent = data.messagesSent;
      if (data.filesShared !== undefined) updates.filesShared = data.filesShared;
      if (data.meetingsAttended !== undefined) updates.meetingsAttended = data.meetingsAttended;

      if (Object.keys(updates).length > 0) {
        useAuthStore.getState().updateUser(updates);
      }

      toast.custom((t) => (
        <div className="flex items-center gap-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl px-4 py-3 shadow-xl backdrop-blur-xl">
          <div className="w-8 h-8 bg-amber-500/20 rounded-full flex items-center justify-center">
            <Zap className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <p className="text-xs font-black uppercase tracking-widest text-amber-400">+{data.amount} XP</p>
            {data.reason && <p className="text-[10px] text-slate-500 mt-0.5">{data.reason}</p>}
          </div>
        </div>
      ), { duration: 2500 });
    };

    const handleLevelUp = (data: { level: number }) => {
      toast.custom((t) => (
        <div className="flex items-center gap-3 bg-primary/10 border border-primary/30 rounded-2xl px-5 py-4 shadow-[0_0_40px_rgba(99,102,241,0.3)] backdrop-blur-xl">
          <div className="w-10 h-10 bg-primary/20 rounded-full flex items-center justify-center border border-primary/30">
            <Star className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="text-xs font-black uppercase tracking-widest text-primary">Level Up!</p>
            <p className="text-lg font-black text-white">You reached Level {data.level}</p>
          </div>
        </div>
      ), { duration: 5000 });
    };

    const handleAchievement = (data: { title: string; description: string }) => {
      toast.custom((t) => (
        <div className="flex items-center gap-3 bg-yellow-500/10 border border-yellow-500/30 rounded-2xl px-5 py-4 shadow-xl backdrop-blur-xl">
          <div className="w-10 h-10 bg-yellow-500/20 rounded-full flex items-center justify-center text-xl border border-yellow-500/30">
            🏆
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-yellow-500">Achievement Unlocked</p>
            <p className="text-sm font-black text-white">{data.title}</p>
            {data.description && <p className="text-[10px] text-slate-500 mt-0.5">{data.description}</p>}
          </div>
        </div>
      ), { duration: 6000 });
    };

    const handleStreakUpdate = (data: { streak: number }) => {
      if (data.streak > 0 && data.streak % 7 === 0) {
        toast.custom((t) => (
          <div className="flex items-center gap-3 bg-orange-500/10 border border-orange-500/30 rounded-2xl px-4 py-3 shadow-xl backdrop-blur-xl">
            <div className="w-8 h-8 bg-orange-500/20 rounded-full flex items-center justify-center">
              <Flame className="w-4 h-4 text-orange-400" />
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-orange-400">{data.streak} Day Streak! 🔥</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Keep it up!</p>
            </div>
          </div>
        ), { duration: 4000 });
      }
    };

    socket.on('xp:gained', handleXPGained);
    socket.on('xp:level-up', handleLevelUp);
    socket.on('achievement:unlocked', handleAchievement);
    socket.on('streak:updated', handleStreakUpdate);

    return () => {
      socket.off('xp:gained', handleXPGained);
      socket.off('xp:level-up', handleLevelUp);
      socket.off('achievement:unlocked', handleAchievement);
      socket.off('streak:updated', handleStreakUpdate);
      initialized.current = false;
    };
  }, [socket]);
}

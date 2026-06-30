import { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '@/stores/useAuthStore';
import { apiService } from '@/lib/api-service';
import { Trophy, Medal, Star, Zap, Flame, Target, Award } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

type Tab = 'xp' | 'exams' | 'streak';

interface LeaderUser {
  _id: string;
  displayName: string;
  avatarUrl?: string;
  xp: number;
  level: number;
  streak: number;
  score?: number;
  totalPoints?: number;
}

const MEDAL_COLORS = ['text-yellow-400', 'text-slate-300', 'text-amber-600'];
const MEDAL_BG    = ['bg-yellow-400/10 border-yellow-400/30', 'bg-slate-300/10 border-slate-300/30', 'bg-amber-600/10 border-amber-600/30'];

export default function Leaderboard() {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<Tab>('xp');
  const [leaders, setLeaders] = useState<LeaderUser[]>([]);
  const [examLeaders, setExamLeaders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await apiService.get('/users/leaderboard');
      setLeaders(data || []);
    } catch (err) {
      console.error('[Leaderboard] fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const myRank = leaders.findIndex(u => u._id === ((user as any)?._id || user?.id)) + 1;

  const displayList = activeTab === 'xp'
    ? [...leaders].sort((a, b) => b.xp - a.xp)
    : activeTab === 'streak'
    ? [...leaders].sort((a, b) => b.streak - a.streak)
    : leaders;

  return (
    <div className="flex flex-col h-full bg-[#020617] text-white overflow-hidden">

      {/* Hero Header */}
      <div className="relative px-8 pt-8 pb-0 flex-shrink-0 overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl translate-x-1/2 -translate-y-1/2 pointer-events-none" />
        <div className="relative max-w-5xl mx-auto">
          <div className="flex items-start justify-between mb-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-500 text-[9px] font-black uppercase tracking-widest mb-3">
                <Trophy className="w-3 h-3" /> Global Rankings
              </div>
              <h1 className="text-5xl font-black uppercase italic tracking-tight leading-none">
                Hall of <span className="text-amber-500">Fame</span>
              </h1>
              <p className="text-slate-500 mt-2 font-medium">Top performers across the platform</p>
            </div>
            {myRank > 0 && (
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 text-right">
                <p className="text-[9px] font-black uppercase tracking-widest text-slate-600 mb-1">Your Rank</p>
                <p className="text-4xl font-black text-primary">#{myRank}</p>
              </div>
            )}
          </div>

          {/* Top 3 podium */}
          {displayList.length >= 3 && !loading && (
            <div className="flex items-end justify-center gap-4 mb-0 pt-4">
              {/* 2nd */}
              <PodiumCard user={displayList[1]} rank={2} />
              {/* 1st */}
              <PodiumCard user={displayList[0]} rank={1} tall />
              {/* 3rd */}
              <PodiumCard user={displayList[2]} rank={3} />
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="max-w-5xl mx-auto w-full px-8 mt-6 flex-shrink-0">
        <div className="flex gap-1 bg-white/[0.03] border border-white/5 rounded-2xl p-1">
          {([
            { key: 'xp', label: 'XP Ranking', icon: Zap },
            { key: 'streak', label: 'Streak', icon: Flame },
          ] as const).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                activeTab === key
                  ? "bg-primary text-white shadow-[0_4px_12px_rgba(99,102,241,0.4)]"
                  : "text-slate-500 hover:text-white hover:bg-white/5"
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-8 py-4">
        <div className="max-w-5xl mx-auto space-y-2">
          {loading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-16 bg-white/[0.03] rounded-2xl animate-pulse" />
            ))
          ) : displayList.length === 0 ? (
            <div className="text-center py-24">
              <Star className="w-12 h-12 mx-auto mb-4 text-white/10" />
              <p className="font-black uppercase italic text-white/20">No rankings yet</p>
            </div>
          ) : (
            displayList.slice(3).map((entry, i) => {
              const rank = i + 4;
              const isMe = entry._id === ((user as any)?._id || user?.id);
              const value = activeTab === 'xp' ? `${entry.xp.toLocaleString()} XP` :
                            `${entry.streak} day streak`;

              return (
                <motion.div
                  key={entry._id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className={cn(
                    "flex items-center gap-4 p-4 rounded-2xl border transition-all",
                    isMe
                      ? "bg-primary/5 border-primary/20 shadow-[0_0_20px_-5px_rgba(99,102,241,0.2)]"
                      : "bg-white/[0.02] border-white/5 hover:bg-white/[0.04]"
                  )}
                >
                  <div className="w-10 text-center font-black text-slate-600 text-lg">#{rank}</div>

                  <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center font-black uppercase text-sm flex-shrink-0">
                    {entry.displayName?.charAt(0)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-black truncate">{entry.displayName}</span>
                      {isMe && <span className="px-1.5 py-0.5 bg-primary/20 text-primary rounded-full text-[8px] font-black uppercase tracking-widest">You</span>}
                    </div>
                    <p className="text-[9px] font-black uppercase tracking-widest text-slate-600">
                      Lv.{entry.level || 1} • {entry.streak || 0} day streak
                    </p>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <p className="font-black text-lg text-primary">{value}</p>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

function PodiumCard({ user, rank, tall = false }: { user: LeaderUser; rank: 1|2|3; tall?: boolean }) {
  const icons = ['🥇', '🥈', '🥉'];
  const heights = ['h-36', 'h-24', 'h-20'];
  const glow = rank === 1 ? 'shadow-[0_0_40px_rgba(250,204,21,0.2)]' : '';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: (3 - rank) * 0.1 }}
      className="flex flex-col items-center gap-2"
    >
      <div className="text-2xl font-black">{icons[rank - 1]}</div>
      <div className={cn("w-14 h-14 rounded-full bg-white/5 border-2 flex items-center justify-center font-black text-xl uppercase", MEDAL_BG[rank - 1], glow)}>
        {user.displayName?.charAt(0)}
      </div>
      <p className="text-[10px] font-black uppercase tracking-widest truncate max-w-[80px] text-center">{user.displayName}</p>
      <p className={cn("text-xs font-black", MEDAL_COLORS[rank - 1])}>{user.xp?.toLocaleString()} XP</p>
      <div className={cn("w-24 rounded-t-xl flex items-end justify-center pb-2 border-t border-x border-white/5", heights[rank - 1], rank === 1 ? 'bg-yellow-400/5' : rank === 2 ? 'bg-slate-400/5' : 'bg-amber-700/5')}>
        <span className={cn("text-2xl font-black", MEDAL_COLORS[rank - 1])}>#{rank}</span>
      </div>
    </motion.div>
  );
}

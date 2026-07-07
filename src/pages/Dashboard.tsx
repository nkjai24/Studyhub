import { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '@/stores/useAuthStore';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { 
  Hash, Trophy, Users, BookOpen, Flame, Zap, Target, 
  Clock, Coffee, FlaskConical, Video, ChevronRight, Star, TrendingUp
} from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface QuickStat { label: string; value: string | number; icon: any; color: string; }

export default function Dashboard() {
  const { user, isLoading } = useAuthStore();
  const _navigate = useNavigate();
  const navigate = (path: string, options?: any) => {
    _navigate(path, options);
  };

  const [rooms, setRooms] = useState<any[]>([]);
  const [recentExams, setRecentExams] = useState<any[]>([]);
  const [fetchLoading, setFetchLoading] = useState(true);

  const isAdmin = user?.role === 'admin' || user?.isAdmin;
  const xp = user?.xp || 0;
  const level = user?.level || 1;
  const streak = user?.streak || 0;
  const xpForNextLevel = level * 500;
  const xpProgress = Math.min((xp % 500) / 500 * 100, 100);

  const fetchData = useCallback(async () => {
    try {
      const [roomsRes, examsRes] = await Promise.all([
        api.get('/rooms'),
        api.get('/exams'),
      ]);
      setRooms((roomsRes.data || []).slice(0, 3));
      setRecentExams((examsRes.data || []).slice(0, 3));
    } catch (err) {
      console.error('[Dashboard] fetch error:', err);
    } finally {
      setFetchLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#020617]">
        <div className="animate-pulse text-primary font-display font-bold uppercase tracking-widest">
          Synchronizing...
        </div>
      </div>
    );
  }

  const quickStats: QuickStat[] = [
    { label: 'XP Points', value: xp.toLocaleString(), icon: Zap, color: 'text-amber-400' },
    { label: 'Level', value: level, icon: Star, color: 'text-primary' },
    { label: 'Day Streak', value: `${streak} 🔥`, icon: Flame, color: 'text-orange-400' },
    { label: 'Study Rooms', value: rooms.length, icon: Coffee, color: 'text-emerald-400' },
  ];

  const navCards = [
    { icon: Hash, label: 'Channels', desc: 'Chat with your study group', path: '/app/channel', color: 'from-primary/20 to-purple-500/10 border-primary/20' },
    { icon: Coffee, label: 'Study Rooms', desc: 'Join collaborative spaces', path: '/app/study-rooms', color: 'from-emerald-500/20 to-teal-500/10 border-emerald-500/20' },
    { icon: FlaskConical, label: 'Exam Zone', desc: 'Test your knowledge', path: '/app/exams', color: 'from-amber-500/20 to-orange-500/10 border-amber-500/20' },
    { icon: Trophy, label: 'Leaderboard', desc: 'See top performers', path: '/app/leaderboard', color: 'from-yellow-500/20 to-amber-500/10 border-yellow-500/20' },
  ];

  return (
    <div className="flex flex-col h-full bg-[#020617] text-white overflow-y-auto custom-scrollbar">
      {/* Hero Section */}
      <div className="relative px-6 pt-16 sm:pt-8 pb-6 overflow-hidden flex-shrink-0">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-purple-500/5 pointer-events-none" />
        <div className="relative max-w-5xl mx-auto">
          {/* Greeting */}
          <div className="flex items-start justify-between mb-8">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-600 mb-2">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
              </p>
              <h1 className="text-4xl sm:text-5xl font-black uppercase italic tracking-tight leading-none mb-2">
                Welcome back,
              </h1>
              <h2 className="text-4xl sm:text-5xl font-black uppercase italic tracking-tight leading-none text-primary">
                {user?.displayName || 'Scholar'}!
              </h2>
            </div>

            {/* XP Level Badge */}
            <div className="hidden sm:flex flex-col items-center gap-1 bg-white/5 border border-white/10 rounded-2xl p-4">
              <div className="w-14 h-14 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center">
                <span className="text-2xl font-black text-primary">{level}</span>
              </div>
              <p className="text-[9px] font-black uppercase tracking-widest text-slate-600">Level</p>
            </div>
          </div>

          {/* XP Progress Bar */}
          <div className="mb-8 bg-white/[0.03] border border-white/5 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400" />
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{xp.toLocaleString()} XP</span>
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-600">{xpForNextLevel} XP for Level {level + 1}</span>
            </div>
            <div className="h-3 bg-white/5 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${xpProgress}%` }}
                transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 }}
                className="h-full bg-gradient-to-r from-amber-500 to-primary rounded-full shadow-[0_0_10px_rgba(245,158,11,0.5)]"
              />
            </div>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
            {quickStats.map(({ label, value, icon: Icon, color }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07 }}
                className="bg-white/[0.03] border border-white/5 rounded-2xl p-4"
              >
                <Icon className={cn("w-5 h-5 mb-2", color)} />
                <p className="text-2xl font-black">{value}</p>
                <p className="text-[9px] font-black uppercase tracking-widest text-slate-600 mt-0.5">{label}</p>
              </motion.div>
            ))}
          </div>

          {/* Nav Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
            {navCards.map(({ icon: Icon, label, desc, path, color }, i) => (
              <motion.button
                key={label}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + i * 0.07 }}
                onClick={() => navigate(path)}
                className={cn(
                  "flex items-center gap-4 p-5 rounded-2xl bg-gradient-to-br border text-left group hover:scale-[1.02] transition-all active:scale-[0.99]",
                  color
                )}
              >
                <div className="w-12 h-12 rounded-xl bg-black/20 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-black uppercase italic text-base">{label}</p>
                  <p className="text-[11px] text-white/50 mt-0.5">{desc}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-white/30 group-hover:text-white/60 group-hover:translate-x-1 transition-all flex-shrink-0" />
              </motion.button>
            ))}
          </div>

          {/* Active Study Rooms */}
          {rooms.length > 0 && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-500">Active Study Rooms</h3>
                <button onClick={() => navigate('/app/study-rooms')} className="text-[9px] font-black uppercase tracking-widest text-primary hover:underline">View All</button>
              </div>
              <div className="space-y-2">
                {rooms.map(room => (
                  <button
                    key={room._id}
                    onClick={() => navigate(`/app/study-rooms/${room._id}`)}
                    className="w-full flex items-center gap-3 p-3 bg-white/[0.03] border border-white/5 rounded-xl hover:bg-white/[0.06] transition-all text-left group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                      <Coffee className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-black uppercase italic text-sm">{room.name}</p>
                      <p className="text-[9px] font-black uppercase tracking-widest text-slate-600">{room.members?.length || 0} members</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-700 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Admin Notice */}
          {isAdmin && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6 }}
              className="p-4 rounded-2xl bg-primary/5 border border-primary/20"
            >
              <div className="flex items-center gap-2 mb-1">
                <Star className="w-4 h-4 text-primary" />
                <p className="font-black uppercase text-[10px] tracking-widest text-primary">Admin Access Active</p>
              </div>
              <p className="text-xs text-slate-500">You have admin privileges. Manage users, channels, and exams from the Admin panel.</p>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}

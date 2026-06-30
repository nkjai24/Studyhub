import { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '@/stores/useAuthStore';
import api from '@/services/api';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { 
  BarChart3, Users, MessageSquare, Trophy, File, 
  TrendingUp, Flame, Star, Loader2, RefreshCw 
} from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

const PIE_COLORS = ['#6366f1', '#a855f7', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#ef4444'];

function StatCard({ icon: Icon, label, value, color = 'text-primary', delay = 0 }: any) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="bg-card border border-white/5 rounded-2xl p-5 flex flex-col gap-2"
    >
      <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center", `bg-${color}/10 border border-${color}/20`)}>
        <Icon className={cn("w-4 h-4", color)} />
      </div>
      <p className="text-2xl font-black">{value}</p>
      <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{label}</p>
    </motion.div>
  );
}

export default function AnalyticsDashboard() {
  const { user } = useAuthStore();
  const [tab, setTab] = useState<'personal' | 'global'>('personal');
  const [userData, setUserData] = useState<any>(null);
  const [globalData, setGlobalData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);

  const fetchUserAnalytics = useCallback(async () => {
    if (!user?.id && !(user as any)?._id) return;
    setIsLoading(true);
    try {
      const userId = user?.id || (user as any)?._id;
      const { data } = await api.get(`/analytics/user/${userId}`);
      setUserData(data);
    } catch (err) {
      console.error('[Analytics] user fetch error', err);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  const fetchGlobalAnalytics = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data } = await api.get('/analytics/global');
      setGlobalData(data);
    } catch (err) {
      console.error('[Analytics] global fetch error', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'personal') fetchUserAnalytics();
    else fetchGlobalAnalytics();
  }, [tab, fetchUserAnalytics, fetchGlobalAnalytics]);

  const refresh = () => {
    if (tab === 'personal') fetchUserAnalytics();
    else fetchGlobalAnalytics();
  };

  return (
    <div className="flex flex-col h-full bg-[#020617] overflow-y-auto text-white">
      {/* Header */}
      <div className="h-14 px-6 flex items-center gap-3 border-b border-white/5 bg-white/[0.02] flex-shrink-0">
        <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
          <BarChart3 className="w-4 h-4 text-primary" />
        </div>
        <h2 className="font-black text-lg uppercase tracking-tight italic">Analytics</h2>
        <div className="ml-auto flex items-center gap-3">
          {/* Tab Switcher */}
          <div className="flex border border-white/10 rounded-xl overflow-hidden text-[10px]">
            {(['personal', 'global'] as const).map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={cn(
                  "px-4 py-1.5 font-black uppercase tracking-widest transition-all",
                  tab === t ? "bg-primary text-white" : "text-slate-500 hover:text-white"
                )}
              >
                {t}
              </button>
            ))}
          </div>
          <button
            onClick={refresh}
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
          </button>
        </div>
      </div>

      <div className="flex-1 p-6 max-w-6xl mx-auto w-full space-y-8">
        {isLoading && (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        )}

        {/* ==================== PERSONAL ANALYTICS ==================== */}
        {!isLoading && tab === 'personal' && userData && (
          <>
            {/* User Header */}
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center font-black text-xl text-primary uppercase overflow-hidden">
                {userData.user?.avatarUrl
                  ? <img src={userData.user.avatarUrl} alt="" className="w-full h-full object-cover" />
                  : userData.user?.displayName?.charAt(0)
                }
              </div>
              <div>
                <h2 className="text-xl font-black">{userData.user?.displayName}</h2>
                <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                  <span className="flex items-center gap-1"><Star className="w-3 h-3 text-amber-400" /> Level {userData.user?.level}</span>
                  <span className="flex items-center gap-1"><Flame className="w-3 h-3 text-orange-400" /> {userData.user?.streak}d Streak</span>
                  <span className="flex items-center gap-1"><Trophy className="w-3 h-3 text-primary" /> {userData.user?.xp?.toLocaleString()} XP</span>
                </div>
              </div>
            </div>

            {/* Personal Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              <StatCard icon={Trophy} label="Exams Taken" value={userData.stats?.totalExams ?? 0} color="text-amber-400" delay={0.05} />
              <StatCard icon={Star} label="Avg Score" value={`${userData.stats?.avgScore ?? 0}%`} color="text-primary" delay={0.1} />
              <StatCard icon={MessageSquare} label="Messages Sent" value={userData.stats?.messagesSent ?? 0} color="text-pink-400" delay={0.15} />
              <StatCard icon={File} label="Files Uploaded" value={userData.stats?.filesUploaded ?? 0} color="text-yellow-400" delay={0.2} />
              <StatCard icon={Users} label="Meeting Sessions" value={userData.stats?.meetingsSessions ?? 0} color="text-emerald-400" delay={0.25} />
            </div>

            {/* XP Progression Line Chart */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="bg-card border border-white/5 rounded-3xl p-6"
            >
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" /> XP Activity — Last 7 Days
              </p>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={userData.xpHistory || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748b' }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748b' }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ background: '#0f172a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', fontSize: 11 }}
                    labelStyle={{ color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em' }}
                    itemStyle={{ color: '#6366f1' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="xp"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    dot={{ fill: '#6366f1', strokeWidth: 2, r: 4 }}
                    activeDot={{ r: 6, fill: '#a855f7' }}
                    name="XP Activity"
                  />
                </LineChart>
              </ResponsiveContainer>
            </motion.div>
          </>
        )}

        {/* ==================== GLOBAL ANALYTICS ==================== */}
        {!isLoading && tab === 'global' && globalData && (
          <>
            {/* Global Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              <StatCard icon={Users} label="Total Users" value={globalData.global?.totalUsers?.toLocaleString() ?? 0} color="text-primary" delay={0.05} />
              <StatCard icon={BarChart3} label="Total Rooms" value={globalData.global?.totalRooms?.toLocaleString() ?? 0} color="text-emerald-400" delay={0.1} />
              <StatCard icon={MessageSquare} label="Total Messages" value={globalData.global?.totalMessages?.toLocaleString() ?? 0} color="text-pink-400" delay={0.15} />
              <StatCard icon={File} label="Files Uploaded" value={globalData.global?.totalFiles?.toLocaleString() ?? 0} color="text-yellow-400" delay={0.2} />
              <StatCard icon={Trophy} label="Exam Submissions" value={globalData.global?.totalExams?.toLocaleString() ?? 0} color="text-amber-400" delay={0.25} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Top Users Bar Chart */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="bg-card border border-white/5 rounded-3xl p-6"
              >
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-4 flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" /> Top Users by XP
                </p>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={globalData.topUsers || []} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: '#64748b' }} tickLine={false} axisLine={false} />
                    <YAxis dataKey="displayName" type="category" tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }} tickLine={false} axisLine={false} width={90} />
                    <Tooltip
                      contentStyle={{ background: '#0f172a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', fontSize: 11 }}
                      labelStyle={{ color: '#94a3b8' }}
                      itemStyle={{ color: '#f59e0b' }}
                    />
                    <Bar dataKey="xp" fill="#f59e0b" radius={[0, 8, 8, 0]} name="XP" />
                  </BarChart>
                </ResponsiveContainer>
              </motion.div>

              {/* Most Active Rooms */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35 }}
                className="bg-card border border-white/5 rounded-3xl p-6"
              >
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-4 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-pink-400" /> Most Active Rooms
                </p>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={globalData.activeRooms || []} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: '#64748b' }} tickLine={false} axisLine={false} />
                    <YAxis dataKey="roomName" type="category" tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }} tickLine={false} axisLine={false} width={90} />
                    <Tooltip
                      contentStyle={{ background: '#0f172a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', fontSize: 11 }}
                      labelStyle={{ color: '#94a3b8' }}
                      itemStyle={{ color: '#ec4899' }}
                    />
                    <Bar dataKey="messageCount" fill="#ec4899" radius={[0, 8, 8, 0]} name="Messages" />
                  </BarChart>
                </ResponsiveContainer>
              </motion.div>
            </div>
          </>
        )}

        {/* Empty State */}
        {!isLoading && ((tab === 'personal' && !userData) || (tab === 'global' && !globalData)) && (
          <div className="flex flex-col items-center justify-center h-64 opacity-30">
            <BarChart3 className="w-14 h-14 mb-4 text-slate-500" />
            <p className="text-xs font-black uppercase tracking-widest text-slate-500">No analytics data available yet</p>
          </div>
        )}
      </div>
    </div>
  );
}

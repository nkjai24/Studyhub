import { useState, useEffect, useRef } from 'react';
import { useAuthStore } from '@/stores/useAuthStore';
import { apiService } from '@/lib/api-service';
import { useQuery } from '@tanstack/react-query';
import {
  User, Mail, Shield, BookOpen, Trophy,
  Camera, Edit2, Zap, Star, Flame,
  Save, X, MessageSquare, Share2, Video, Users,
  Sparkles, Award
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

export default function ProfilePage() {
  const { user, refreshUser } = useAuthStore();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Modal temporary state
  const [tempDisplayName, setTempDisplayName] = useState('');
  const [tempBio, setTempBio] = useState('');
  const [tempAvatarFile, setTempAvatarFile] = useState<File | null>(null);
  const [tempAvatarPreview, setTempAvatarPreview] = useState<string>('');
  const [tempBannerFile, setTempBannerFile] = useState<File | null>(null);
  const [tempBannerPreview, setTempBannerPreview] = useState<string>('');

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  // React Query Caching for profile stats
  const { data: stats, isLoading, refetch } = useQuery({
    queryKey: ['profile-stats', user?.id],
    queryFn: async () => {
      const res = await apiService.users.getStats();
      return res.data;
    },
    enabled: !!user?.id,
    staleTime: 60000, // Cache for 60 seconds
  });

  // Keep modal state in sync with latest user data when opened
  useEffect(() => {
    if (user) {
      setTempDisplayName(user.displayName || '');
      setTempBio(user.bio || '');
    }
  }, [user, isEditModalOpen]);

  if (!user) return null;

  // Clean up object URLs to prevent memory leaks
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (tempAvatarPreview) URL.revokeObjectURL(tempAvatarPreview);
      setTempAvatarFile(file);
      setTempAvatarPreview(URL.createObjectURL(file));
    }
  };

  const handleBannerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (tempBannerPreview) URL.revokeObjectURL(tempBannerPreview);
      setTempBannerFile(file);
      setTempBannerPreview(URL.createObjectURL(file));
    }
  };

  const handleSaveProfile = async () => {
    setLoading(true);
    try {
      // 1. Upload Avatar if changed
      if (tempAvatarFile) {
        await apiService.users.updateAvatar(tempAvatarFile);
      }

      // 2. Upload Banner if changed
      if (tempBannerFile) {
        await apiService.users.updateBanner(tempBannerFile);
      }

      // 3. Update Name & Bio
      await apiService.users.updateProfile({
        displayName: tempDisplayName,
        bio: tempBio,
      });

      // 4. Sync Auth Store & Query cache
      await refreshUser();
      await refetch();

      setIsEditModalOpen(false);
      setTempAvatarFile(null);
      setTempAvatarPreview('');
      setTempBannerFile(null);
      setTempBannerPreview('');
      toast.success("Profile updated successfully!");
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to update profile");
    } finally {
      setLoading(false);
    }
  };

  // Render Initials Avatar Fallback
  const renderInitialsAvatar = (name: string, sizeClass = "text-6xl") => {
    const initials = (name || 'U').charAt(0).toUpperCase();
    const colors = [
      'from-indigo-600 to-purple-600',
      'from-pink-600 to-rose-600',
      'from-blue-600 to-cyan-500',
      'from-teal-600 to-emerald-500',
      'from-amber-500 to-orange-600'
    ];
    const colorIndex = (name ? name.charCodeAt(0) : 0) % colors.length;
    const gradient = colors[colorIndex];

    return (
      <div className={cn("w-full h-full bg-gradient-to-br flex items-center justify-center font-black text-white select-none", gradient)}>
        {initials}
      </div>
    );
  };

  // Render Premium HSL Gradient Banner Fallback
  const renderGradientBanner = (name: string) => {
    const colors = [
      'from-[#6366f1] via-[#a855f7] to-[#ec4899]', // Indigo -> Purple -> Pink
      'from-[#06b6d4] via-[#3b82f6] to-[#6366f1]', // Cyan -> Blue -> Indigo
      'from-[#10b981] via-[#06b6d4] to-[#3b82f6]', // Emerald -> Cyan -> Blue
      'from-[#f59e0b] via-[#ef4444] to-[#ec4899]', // Amber -> Red -> Pink
    ];
    const colorIndex = (name ? name.charCodeAt(0) : 0) % colors.length;
    const gradient = colors[colorIndex];

    return (
      <div className={cn("w-full h-full bg-gradient-to-r relative", gradient)}>
        <div className="absolute inset-0 bg-black/10 backdrop-blur-[1px]" />
      </div>
    );
  };

  // Render loading skeleton
  if (isLoading) {
    return (
      <div className="flex flex-col h-full bg-[#020617] text-white overflow-y-auto custom-scrollbar animate-pulse">
        {/* Banner Skeleton */}
        <div className="h-64 relative flex-shrink-0 bg-[#0f172a]" />

        <div className="max-w-5xl mx-auto w-full px-8 -mt-20 relative z-10 pb-20">
          {/* Header Skeleton */}
          <div className="flex flex-col md:flex-row items-end gap-6 mb-12">
            <div className="w-40 h-40 rounded-[2.5rem] bg-[#1e293b] border-4 border-[#020617] flex-shrink-0" />
            <div className="flex-1 pb-4 space-y-3">
              <div className="h-8 bg-[#1e293b] rounded-lg w-48" />
              <div className="h-4 bg-[#1e293b] rounded-lg w-72" />
            </div>
            <div className="h-12 bg-[#1e293b] rounded-xl w-32 pb-4" />
          </div>

          {/* Grid Skeleton */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1 space-y-6">
              <div className="bg-white/[0.01] border border-white/5 rounded-3xl p-6 h-52" />
              <div className="bg-white/[0.01] border border-white/5 rounded-3xl p-6 h-64" />
            </div>
            <div className="lg:col-span-2 space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white/[0.01] border border-white/5 rounded-3xl p-6 h-48" />
                <div className="bg-white/[0.01] border border-white/5 rounded-3xl p-6 h-48" />
              </div>
              <div className="bg-white/[0.01] border border-white/5 rounded-3xl p-6 h-64" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Active stats variables fetched from DB
  const userXP = stats?.xp ?? 0;
  const userLevel = stats?.level ?? 1;
  const xpNeeded = userLevel * 500;
  const progressPercent = Math.min(((userXP % 500) / 500) * 100, 100);

  return (
    <div className="flex flex-col h-full bg-[#020617] text-white overflow-y-auto custom-scrollbar">
      {/* Banner */}
      <div className="h-64 relative flex-shrink-0">
        {user.bannerUrl || user.banner ? (
          <img
            src={user.bannerUrl || user.banner}
            className="w-full h-full object-cover"
            alt="Banner"
          />
        ) : (
          renderGradientBanner(user.displayName)
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#020617] via-transparent to-transparent" />
      </div>

      <div className="max-w-5xl mx-auto w-full px-8 -mt-20 relative z-10 pb-20">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row items-end gap-6 mb-12">
          <div className="relative group flex-shrink-0">
            <div className="w-40 h-40 rounded-[2.5rem] bg-[#0f172a] border-4 border-[#020617] overflow-hidden flex items-center justify-center shadow-2xl shadow-primary/20">
              {user.avatarUrl || user.avatar ? (
                <img
                  src={user.avatarUrl || user.avatar}
                  className="w-full h-full object-cover"
                  alt="Avatar"
                />
              ) : (
                renderInitialsAvatar(user.displayName)
              )}
            </div>
          </div>

          <div className="flex-1 pb-4">
            <div className="flex flex-wrap items-center gap-4 mb-2">
              <h1 className="text-4xl font-black uppercase italic tracking-tight">{user.displayName}</h1>
              <span className="px-4 py-1.5 bg-gradient-to-r from-primary/20 to-purple-600/20 border border-primary/30 text-primary text-[10px] font-black uppercase tracking-widest rounded-full flex items-center gap-1.5 shadow-[0_0_15px_rgba(99,102,241,0.2)]">
                <Sparkles className="w-3 h-3 text-primary animate-pulse" />
                Level {userLevel}
              </span>
            </div>
            <p className="text-slate-400 max-w-xl italic font-medium leading-relaxed">
              "{user.bio || 'No bio yet. Studying is the key to success!'}"
            </p>
          </div>

          <div className="pb-4">
            <Button
              onClick={() => setIsEditModalOpen(true)}
              className="h-12 px-6 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition-all font-black uppercase tracking-widest text-[10px] gap-2 shadow-lg"
            >
              <Edit2 className="w-4 h-4 text-primary" /> Edit Profile
            </Button>
          </div>
        </div>

        {/* Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Player Level & Progress Card */}
          <div className="lg:col-span-1 space-y-6">
            {/* XP Statistics */}
            <div className="bg-white/[0.02] backdrop-blur-md border border-white/5 rounded-3xl p-6 hover:border-white/10 transition-all duration-300 shadow-xl">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-6 flex items-center gap-2">
                <Zap className="w-3.5 h-3.5 text-amber-500" /> Player Stats
              </h3>

              <div className="space-y-6">
                <div>
                  <div className="flex justify-between text-[10px] font-black uppercase tracking-widest mb-2">
                    <span className="text-slate-400">XP Progress</span>
                    <span className="text-primary">{userXP % 500} / 500 XP</span>
                  </div>
                  <div className="h-3 bg-white/5 rounded-full overflow-hidden p-[2px] border border-white/5">
                    <div
                      className="h-full bg-gradient-to-r from-primary to-indigo-500 rounded-full shadow-[0_0_10px_rgba(99,102,241,0.6)] transition-all duration-500"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <p className="text-[9px] font-medium text-slate-500 mt-2 text-right">
                    Total XP: <span className="font-black text-slate-300">{userXP}</span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <StatBox icon={Flame} label="Streak" value={`${stats?.streak ?? 0} Days`} color="text-orange-500" />
                  <StatBox icon={Trophy} label="Rank" value="#12" color="text-amber-500" />
                </div>
              </div>
            </div>

            {/* Social Stats Card */}
            <div className="bg-white/[0.02] backdrop-blur-md border border-white/5 rounded-3xl p-6 hover:border-white/10 transition-all duration-300 shadow-xl">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-6 flex items-center gap-2">
                <Award className="w-3.5 h-3.5 text-emerald-500" /> Learning Statistics
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <MiniStatCard icon={MessageSquare} label="Messages" value={stats?.messagesSent ?? 0} />
                <MiniStatCard icon={Share2} label="Files Shared" value={stats?.filesShared ?? 0} />
                <MiniStatCard icon={Video} label="Meetings" value={stats?.meetingsAttended ?? 0} />
                <MiniStatCard icon={Users} label="Friends" value={stats?.friendsCount ?? 0} />
              </div>
              <div className="mt-4 pt-4 border-t border-white/5 flex justify-between items-center px-2">
                <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">Rooms Joined</span>
                <span className="text-sm font-black text-emerald-400">{stats?.studyRoomsJoined ?? 0}</span>
              </div>
            </div>
          </div>

          {/* Right Column: Achievements & Activity Feed */}
          <div className="lg:col-span-2 space-y-8">
            {/* Achievements */}
            <div className="bg-white/[0.02] backdrop-blur-md border border-white/5 rounded-3xl p-6 hover:border-white/10 transition-all duration-300 shadow-xl">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-6 flex items-center gap-2">
                <Star className="w-3.5 h-3.5 text-primary" /> Achievements Unlocked
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {stats?.achievements && stats.achievements.length > 0 ? (
                  stats.achievements.map((a: any, i: number) => (
                    <div
                      key={i}
                      title={a.description}
                      className="bg-black/30 border border-white/5 rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-help hover:border-primary/40 hover:bg-primary/5 transition-all group"
                    >
                      <span className="text-3xl mb-2 group-hover:scale-110 transition-transform">{a.icon || '🏆'}</span>
                      <p className="text-[10px] font-black uppercase tracking-tight truncate max-w-full text-slate-200">{a.title}</p>
                      <p className="text-[8px] text-slate-500 mt-1 line-clamp-1">{a.description}</p>
                    </div>
                  ))
                ) : (
                  <div className="col-span-full py-8 text-center text-slate-500 italic text-xs">
                    No achievements unlocked yet. Participate more to unlock.
                  </div>
                )}
              </div>
            </div>

            {/* User Activity Feed */}
            <div className="bg-white/[0.02] backdrop-blur-md border border-white/5 rounded-3xl p-6 hover:border-white/10 transition-all duration-300 shadow-xl">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-6 flex items-center gap-2">
                <BookOpen className="w-3.5 h-3.5 text-indigo-400" /> Recent Activity Log
              </h3>

              {stats?.activities && stats.activities.length > 0 ? (
                <div className="relative border-l border-white/10 ml-3 pl-6 space-y-6">
                  {stats.activities.map((act: any, idx: number) => (
                    <div key={idx} className="relative group">
                      <span className="absolute -left-[30px] top-1.5 w-2 h-2 rounded-full bg-primary ring-4 ring-[#020617] group-hover:scale-125 transition-transform" />
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
                        <p className="text-sm font-semibold text-slate-200">{act.description}</p>
                        <span className="text-[9px] font-bold text-slate-500">
                          {formatRelativeTime(act.timestamp)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-slate-500 italic text-xs">
                  No activity logged. Send a message, share a file, or join a meeting to begin!
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Edit Profile Modal */}
      <AnimatePresence>
        {isEditModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsEditModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />

            {/* Modal Body */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-2xl bg-[#0f172a]/95 border border-white/10 rounded-[2rem] p-8 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            >
              {/* Top Banner Selection Preview */}
              <div
                className="h-32 rounded-2xl relative overflow-hidden mb-6 flex-shrink-0 cursor-pointer group"
                onClick={() => bannerInputRef.current?.click()}
              >
                {tempBannerPreview ? (
                  <img src={tempBannerPreview} className="w-full h-full object-cover" alt="Banner Preview" />
                ) : user.bannerUrl || user.banner ? (
                  <img src={user.bannerUrl || user.banner} className="w-full h-full object-cover" alt="Current Banner" />
                ) : (
                  renderGradientBanner(tempDisplayName || user.displayName)
                )}
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                  <Camera className="w-6 h-6 text-white" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-white ml-2">Change Banner</span>
                </div>
                <input
                  type="file"
                  ref={bannerInputRef}
                  onChange={handleBannerChange}
                  accept="image/*"
                  className="hidden"
                />
              </div>

              {/* Avatar Overlap Preview */}
              <div className="relative -mt-20 ml-6 mb-6 flex-shrink-0 flex items-end gap-4">
                <div
                  className="w-24 h-24 rounded-2xl bg-[#0f172a] border-4 border-[#0f172a] relative overflow-hidden cursor-pointer group shadow-lg"
                  onClick={() => avatarInputRef.current?.click()}
                >
                  {tempAvatarPreview ? (
                    <img src={tempAvatarPreview} className="w-full h-full object-cover" alt="Avatar Preview" />
                  ) : user.avatarUrl || user.avatar ? (
                    <img src={user.avatarUrl || user.avatar} className="w-full h-full object-cover" alt="Current Avatar" />
                  ) : (
                    renderInitialsAvatar(tempDisplayName || user.displayName, "text-3xl")
                  )}
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <Camera className="w-5 h-5 text-white" />
                  </div>
                  <input
                    type="file"
                    ref={avatarInputRef}
                    onChange={handleAvatarChange}
                    accept="image/*"
                    className="hidden"
                  />
                </div>
                <div className="pb-2">
                  <p className="text-xs font-black uppercase tracking-widest text-slate-500">Avatar Image</p>
                  <p className="text-[10px] text-slate-600">Click to change avatar</p>
                </div>
              </div>

              {/* Edit Form */}
              <div className="space-y-6 overflow-y-auto pr-2 custom-scrollbar flex-1">
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Display Name</Label>
                  <Input
                    value={tempDisplayName}
                    onChange={(e) => setTempDisplayName(e.target.value)}
                    className="h-12 bg-black/40 border-white/5 rounded-xl font-bold focus:ring-primary focus:border-primary text-white"
                    placeholder="Enter your name"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">About Me / Bio</Label>
                  <textarea
                    value={tempBio}
                    onChange={(e) => setTempBio(e.target.value)}
                    rows={4}
                    className="w-full bg-black/40 border border-white/5 rounded-xl p-4 font-medium text-slate-300 focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-all text-sm resize-none"
                    placeholder="Tell other students about yourself..."
                  />
                </div>
              </div>

              {/* Actions Footer */}
              <div className="flex justify-end gap-3 mt-8 pt-4 border-t border-white/5 flex-shrink-0">
                <Button
                  variant="outline"
                  onClick={() => setIsEditModalOpen(false)}
                  disabled={loading}
                  className="h-11 px-5 rounded-xl border-white/10 hover:bg-white/5 text-[10px] font-black uppercase tracking-widest"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSaveProfile}
                  disabled={loading}
                  className="h-11 px-5 rounded-xl bg-primary hover:bg-primary/95 text-[10px] font-black uppercase tracking-widest shadow-lg shadow-primary/20 gap-2"
                >
                  {loading ? 'Saving...' : <>Save Changes <Save className="w-3.5 h-3.5" /></>}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatBox({ icon: Icon, label, value, color }: any) {
  return (
    <div className="bg-black/40 border border-white/5 rounded-2xl p-4 flex flex-col items-center justify-center text-center hover:border-white/10 transition-colors">
      <Icon className={cn("w-5 h-5 mb-2", color)} />
      <p className="text-xl font-black">{value}</p>
      <p className="text-[8px] font-black uppercase tracking-widest text-slate-600 mt-1">{label}</p>
    </div>
  );
}

function MiniStatCard({ icon: Icon, label, value }: { icon: any; label: string; value: number }) {
  return (
    <div className="bg-black/25 border border-white/5 rounded-2xl p-3 flex flex-col justify-between hover:border-white/10 transition-colors">
      <Icon className="w-4 h-4 text-slate-500 mb-2" />
      <div>
        <p className="text-xs font-black text-slate-600 uppercase tracking-widest">{label}</p>
        <p className="text-lg font-black text-white mt-0.5">{value}</p>
      </div>
    </div>
  );
}

function formatRelativeTime(dateString: string | Date) {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${diffDays}d ago`;
}


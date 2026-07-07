import { useEffect, useState } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { useAuthStore } from '@/stores/useAuthStore';
import { useSocketStore } from '@/stores/useSocketStore';
import { socketService } from '@/sockets/socket';
import api from '@/services/api';
import {
  Hash,
  BookOpen,
  LogOut,
  Trophy,
  ChevronDown,
  ChevronRight,
  Settings,
  BarChart3,
  Coffee,
  MessageCircle,
  Users,
  Calendar,
  Layers,
  X
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { NotificationBell } from './NotificationBell';
import { VoicePanel } from './VoicePanel';
import { GlobalSearch } from './GlobalSearch';

interface Channel {
  id: string;
  name: string;
  channel_group: 'school' | 'college';
}

interface UserProfile {
  _id: string;
  id?: string;
  displayName: string;
  email: string;
  avatarUrl?: string | null;
}

interface ChannelSidebarProps {
  onCloseMobile?: () => void;
}

export function ChannelSidebar({ onCloseMobile }: ChannelSidebarProps) {
  const { user, logout, token } = useAuthStore();
  const isAdmin = user?.role === 'admin' || user?.isAdmin;
  const profile = user;
  const { channelId, roomId, conversationId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const handleNavigate = (path: string) => {
    navigate(path);
    if (onCloseMobile) onCloseMobile();
  };

  const [channels, setChannels] = useState<Channel[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    school: true,
    college: true,
    dms: true
  });
  const [onlineUsers, setOnlineUsers] = useState<string[]>([]);
  const [pendingFriendsCount, setPendingFriendsCount] = useState(0);

  const fetchChannels = async () => {
    try {
      const { data } = await api.get('/rooms');
      if (data) setChannels(data.map((r: any) => ({ id: r._id || r.id, name: r.name, channel_group: r.target_group })));
    } catch (err) {
      console.error("Fetch channels error:", err);
    }
  };

  const fetchPendingCount = async () => {
    try {
      const { data } = await api.get('/friends/pending');
      setPendingFriendsCount(Array.isArray(data) ? data.length : 0);
    } catch { /* silently fail */ }
  };

  const fetchUsers = async () => {
    if (!user) return;
    try {
      const { data } = await api.get('/users');
      const usersArray = Array.isArray(data) ? data : (data?.users || []);

      const filtered = usersArray.filter((u: any) => {
        const uId = u._id || u.id;
        const curId = user.id;
        return uId && String(uId) !== String(curId);
      });
      setAllUsers(filtered);
    } catch (err) {
      console.error("Fetch users error:", err);
    }
  };

  useEffect(() => {
    fetchChannels();
    fetchUsers();
    fetchPendingCount();

    if (!token) return;
    const socket = socketService.getSocket();
    if (!socket) return;

    // Announce online status
    socket.emit('user-online', {
      userId: user?.id,
      displayName: user?.displayName,
      avatarUrl: user?.avatarUrl
    });

    const handleStatusChange = (data: { userId: string, status: string }) => {
      setOnlineUsers(prev => {
        if (data.status === 'online') {
          return Array.from(new Set([...prev, data.userId]));
        } else {
          return prev.filter(id => id !== data.userId);
        }
      });
    };

    const handleOnlineList = (list: string[]) => {
      setOnlineUsers(list);
    };

    const handleFriendsUpdated = () => {
      fetchPendingCount();
    };

    socket.on('user-status-change', handleStatusChange);
    socket.on('online-users-list', handleOnlineList);
    socket.on('friends:updated', handleFriendsUpdated);
    socket.on('notification-received', handleFriendsUpdated); // refresh pending badge on new notifications

    return () => {
      socket.off('user-status-change', handleStatusChange);
      socket.off('online-users-list', handleOnlineList);
      socket.off('friends:updated', handleFriendsUpdated);
      socket.off('notification-received', handleFriendsUpdated);
    };
  }, [user, token]);

  const toggleGroup = (group: string) => {
    setExpandedGroups(prev => ({ ...prev, [group]: !prev[group] }));
  };

  const groupedChannels = {
    school: channels.filter(c => c.channel_group === 'school'),
    college: channels.filter(c => c.channel_group === 'college'),
  };

  const handleStartDM = async (targetUserId: string) => {
    if (!targetUserId || !user) { toast.error('Invalid user'); return; }
    try {
      const { data } = await api.post('/messages/conversation', { recipientId: targetUserId });
      if (!data?.conversation?._id) { toast.error('Conversation error'); return; }
      handleNavigate(`/app/dm/${data.conversation._id}`);
    } catch (err: any) {
      toast.error('Failed to open conversation');
    }
  };

  const handleLogout = async () => {
    logout();
    navigate('/auth');
  };

  return (
    <div className="w-60 bg-card flex flex-col border-r border-border h-full">
      {/* Header */}
      <div className="h-12 px-4 flex items-center border-b border-border bg-[#020617]/20">
        <BookOpen className="w-5 h-5 text-primary mr-2" />
        <h1 className="font-display font-black text-foreground text-xs uppercase tracking-widest italic flex-1">StudyHub</h1>
        {onCloseMobile && (
          <button onClick={onCloseMobile} className="md:hidden text-muted-foreground hover:text-foreground p-1 mr-1 rounded-lg hover:bg-white/5" title="Close Menu">
            <X className="w-4 h-4" />
          </button>
        )}
        <NotificationBell />
      </div>

      {/* Search */}
      <div className="px-2 py-2 border-b border-border/50">
        <GlobalSearch />
      </div>

      {/* Channel list */}
      <div className="flex-1 overflow-y-auto py-2 px-2 space-y-1 custom-scrollbar">
        {Object.entries(groupedChannels).map(([group, chans]) => {
          const userGroup = profile?.target_group ?? null;
          if (!isAdmin && userGroup !== group) return null;
          const expanded = expandedGroups[group];
          return (
            <div key={group}>
              <button
                onClick={() => toggleGroup(group)}
                className="flex items-center gap-1 w-full px-2 py-1.5 text-[10px] font-display font-black uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
              >
                {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                {group} Channels
              </button>
              <AnimatePresence>
                {expanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="overflow-hidden"
                  >
                    {chans.map(channel => (
                      <button
                        key={channel.id}
                        onClick={() => handleNavigate(`/app/channel/${channel.id}`)}
                        className={cn(
                          'flex items-center gap-2 w-full px-2 py-1.5 rounded-md text-sm transition-colors',
                          channelId === channel.id
                            ? 'bg-primary/10 text-primary border border-primary/20'
                            : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                        )}
                      >
                        <Hash className="w-4 h-4 shrink-0 opacity-40" />
                        <span className="truncate font-bold uppercase tracking-tighter italic">{channel.name}</span>
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}

        {/* Study Rooms */}
        <div className="pt-2">
          <button
            onClick={() => handleNavigate('/app/study-rooms')}
            className={cn(
              'flex items-center gap-2 w-full px-2 py-1.5 rounded-md text-sm transition-colors',
              location.pathname.startsWith('/app/study-rooms')
                ? 'bg-primary/10 text-primary border border-primary/20'
                : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
            )}
          >
            <Coffee className="w-4 h-4 text-primary" />
            <span className="font-bold uppercase tracking-tighter italic">Study Rooms</span>
          </button>
        </div>

        {/* Direct Messages Section */}
        <div className="pt-4 space-y-1">
          <button
            onClick={() => toggleGroup('dms')}
            className="flex items-center gap-1 w-full px-2 py-1.5 text-[10px] font-display font-black uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
          >
            {expandedGroups.dms ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            Direct Messages
          </button>

          <AnimatePresence>
            {expandedGroups.dms && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="overflow-hidden space-y-0.5"
              >
                {allUsers.map(p => {
                  const uid = p._id || p.id;
                  return (
                    <button
                      key={uid}
                      onClick={() => handleStartDM(uid!)}
                      className={cn(
                        'flex items-center gap-2 w-full px-2 py-1.5 rounded-md text-sm transition-colors group',
                        'text-muted-foreground hover:text-foreground hover:bg-secondary'
                      )}
                    >
                      <div className="relative">
                        <div className="w-5 h-5 rounded-full bg-accent/20 flex items-center justify-center text-[10px] font-black text-accent/70 group-hover:text-accent">
                          {p.displayName?.charAt(0).toUpperCase() || '?'}
                        </div>
                        {uid && (
                          <div className={cn(
                            "absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-card transition-colors",
                            onlineUsers.includes(String(uid)) ? "bg-emerald-500" : "bg-slate-600"
                          )} />
                        )}
                      </div>
                      <span className="truncate font-bold uppercase tracking-tighter">{p.displayName || 'Anonymous'}</span>
                    </button>
                  );
                })}
                {allUsers.length === 0 && (
                  <p className="text-[10px] text-muted-foreground italic px-2 py-1 opacity-50">No other users yet</p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Other Tools */}
        <div className="pt-4 border-t border-border mt-4">
          <button
            onClick={() => handleNavigate('/app/friends')}
            className={cn(
              'flex items-center gap-2 w-full px-2 py-1.5 rounded-md text-sm transition-colors',
              location.pathname.startsWith('/app/friends')
                ? 'bg-primary/10 text-primary border border-primary/20'
                : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
            )}
          >
            <Users className="w-4 h-4 text-emerald-400" />
            <span className="font-bold uppercase tracking-tighter flex-1 text-left">Friends</span>
            {pendingFriendsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-primary/20 text-primary">{pendingFriendsCount}</span>
            )}
          </button>

          <button
            onClick={() => handleNavigate('/app/planner')}
            className={cn(
              'flex items-center gap-2 w-full px-2 py-1.5 rounded-md text-sm transition-colors mt-1',
              location.pathname.startsWith('/app/planner')
                ? 'bg-primary/10 text-primary border border-primary/20'
                : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
            )}
          >
            <Calendar className="w-4 h-4 text-blue-400" />
            <span className="font-bold uppercase tracking-tighter">Study Planner</span>
          </button>

          <button
            onClick={() => handleNavigate('/app/flashcards')}
            className={cn(
              'flex items-center gap-2 w-full px-2 py-1.5 rounded-md text-sm transition-colors mt-1',
              location.pathname.startsWith('/app/flashcards')
                ? 'bg-primary/10 text-primary border border-primary/20'
                : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
            )}
          >
            <Layers className="w-4 h-4 text-violet-400" />
            <span className="font-bold uppercase tracking-tighter">Flashcards</span>
          </button>

          <button
            onClick={() => handleNavigate('/app/exams')}
            className={cn(
              'flex items-center gap-2 w-full px-2 py-1.5 rounded-md text-sm transition-colors mt-1',
              location.pathname.startsWith('/app/exams')
                ? 'bg-primary/10 text-primary border border-primary/20'
                : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
            )}
          >
            <Trophy className="w-4 h-4 text-accent" />
            <span className="font-bold uppercase tracking-tighter">Exam Zone</span>
          </button>

          <button
            onClick={() => handleNavigate('/app/leaderboard')}
            className="flex items-center gap-2 w-full px-2 py-1.5 rounded-md text-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors mt-1"
          >
            <BarChart3 className="w-4 h-4 text-primary" />
            <span className="font-bold uppercase tracking-tighter">Leaderboard</span>
          </button>

          <button
            onClick={() => handleNavigate('/app/analytics')}
            className={cn(
              'flex items-center gap-2 w-full px-2 py-1.5 rounded-md text-sm transition-colors mt-1',
              location.pathname.startsWith('/app/analytics')
                ? 'bg-primary/10 text-primary border border-primary/20'
                : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
            )}
          >
            <Coffee className="w-4 h-4 text-purple-400" />
            <span className="font-bold uppercase tracking-tighter">Analytics</span>
          </button>
        </div>

        {/* Admin Dashboard */}
        {isAdmin && (
          <button
            onClick={() => handleNavigate('/app/admin')}
            className="flex items-center gap-2 w-full px-2 py-1.5 rounded-md text-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors mt-4 border-t border-border pt-3"
          >
            <Settings className="w-4 h-4 text-muted-foreground" />
            <span>Admin Tools</span>
          </button>
        )}
      </div>

      <div className="border-t border-border p-3 flex flex-col gap-2 bg-[#020617]/20">
        <div className="flex items-center gap-2">
          <div
            className="flex items-center gap-2 cursor-pointer hover:bg-white/5 p-1 rounded-lg transition-colors flex-1 min-w-0"
            onClick={() => handleNavigate('/app/profile')}
          >
            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-black shrink-0">
              {user?.displayName?.charAt(0)?.toUpperCase() || '?'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-black text-foreground truncate uppercase tracking-tighter">{user?.displayName || 'Anonymous'}</p>
              <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">
                {user?.target_group || 'Scholar'}
              </p>
            </div>
          </div>
          <button onClick={handleLogout} className="text-muted-foreground hover:text-foreground p-1">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

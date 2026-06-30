import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import {
  Users, UserPlus, Clock, Ban, Search, MessageCircle,
  CheckCircle2, XCircle, UserMinus, ShieldOff, Star,
  Loader2, RefreshCw, Trophy
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiService } from '@/lib/api-service';
import { useAuthStore } from '@/stores/useAuthStore';
import { getSocket } from '@/lib/socket-client';
import api from '@/services/api';
import { useNavigate } from 'react-router-dom';

interface Friend {
  _id: string;
  displayName: string;
  avatarUrl?: string | null;
  xp: number;
  level: number;
  streak?: number;
}

interface PendingRequest {
  _id: string;
  sender: Friend;
  createdAt: string;
}

interface SearchResult extends Friend {
  isFriend: boolean;
  isPending: boolean;
}

type Tab = 'friends' | 'pending' | 'add' | 'blocked';

export default function FriendsHub() {
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<Tab>('friends');
  const [friends, setFriends] = useState<Friend[]>([]);
  const [pending, setPending] = useState<PendingRequest[]>([]);
  const [blocked, setBlocked] = useState<Friend[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadFriends = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await apiService.friends.getFriends();
      setFriends(data || []);
    } catch { /* silently fail */ } finally { setLoading(false); }
  }, []);

  const loadPending = useCallback(async () => {
    try {
      const { data } = await apiService.friends.getPending();
      setPending(data || []);
    } catch { /* silently fail */ }
  }, []);

  const loadBlocked = useCallback(async () => {
    try {
      const { data } = await apiService.friends.getBlocked();
      setBlocked(data || []);
    } catch { /* silently fail */ }
  }, []);

  useEffect(() => {
    loadFriends();
    loadPending();
    loadBlocked();

    const socket = getSocket();
    const handleFriendsUpdated = () => {
      loadFriends();
      loadPending();
    };
    socket.on('friends:updated', handleFriendsUpdated);
    return () => { socket.off('friends:updated', handleFriendsUpdated); };
  }, [loadFriends, loadPending]);

  // Debounced search
  useEffect(() => {
    if (!searchQuery || searchQuery.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        setIsSearching(true);
        const { data } = await apiService.friends.searchUsers(searchQuery);
        setSearchResults(data || []);
      } catch { setSearchResults([]); } finally { setIsSearching(false); }
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleAccept = async (requestId: string) => {
    try {
      await apiService.friends.respond(requestId, 'accepted');
      toast.success('Friend request accepted!');
      await Promise.all([loadFriends(), loadPending()]);
    } catch { toast.error('Failed to accept request'); }
  };

  const handleReject = async (requestId: string) => {
    try {
      await apiService.friends.respond(requestId, 'rejected');
      toast.info('Friend request rejected');
      await loadPending();
    } catch { toast.error('Failed to reject request'); }
  };

  const handleRemoveFriend = async (friendId: string) => {
    try {
      await apiService.friends.removeFriend(friendId);
      toast.info('Friend removed');
      await loadFriends();
    } catch { toast.error('Failed to remove friend'); }
  };

  const handleBlock = async (userId: string) => {
    try {
      await apiService.friends.blockUser(userId);
      toast.warning('User blocked');
      await Promise.all([loadFriends(), loadBlocked()]);
      setSearchResults(prev => prev.filter(u => u._id !== userId));
    } catch { toast.error('Failed to block user'); }
  };

  const handleUnblock = async (userId: string) => {
    try {
      await apiService.friends.unblockUser(userId);
      toast.success('User unblocked');
      await loadBlocked();
    } catch { toast.error('Failed to unblock user'); }
  };

  const handleSendRequest = async (userId: string) => {
    try {
      await apiService.friends.sendRequest(userId);
      toast.success('Friend request sent!');
      setSearchResults(prev => prev.map(u => u._id === userId ? { ...u, isPending: true } : u));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to send request');
    }
  };

  const handleStartDM = async (targetUserId: string) => {
    try {
      const { data } = await api.post('/messages/conversation', { recipientId: targetUserId });
      if (data?.conversation?._id) navigate(`/app/dm/${data.conversation._id}`);
    } catch { toast.error('Failed to open conversation'); }
  };

  const tabs: { id: Tab; label: string; icon: React.ElementType; count?: number }[] = [
    { id: 'friends', label: 'Friends', icon: Users, count: friends.length },
    { id: 'pending', label: 'Requests', icon: Clock, count: pending.length },
    { id: 'add', label: 'Add Friend', icon: UserPlus },
    { id: 'blocked', label: 'Blocked', icon: Ban, count: blocked.length },
  ];

  const getInitials = (name: string) => name?.charAt(0)?.toUpperCase() || '?';
  const getLevelColor = (level: number) => {
    if (level >= 20) return 'text-yellow-400';
    if (level >= 10) return 'text-purple-400';
    if (level >= 5) return 'text-blue-400';
    return 'text-emerald-400';
  };

  return (
    <div className="flex flex-col h-full bg-background text-foreground">
      {/* Header */}
      <div className="px-6 py-5 border-b border-border bg-card/40 backdrop-blur-sm">
        <h1 className="text-xl font-black uppercase tracking-widest italic text-foreground flex items-center gap-2">
          <Users className="w-5 h-5 text-primary" />
          Friends Hub
        </h1>
        <p className="text-xs text-muted-foreground mt-1">Manage your study squad</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border px-4 bg-card/20">
        {tabs.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex items-center gap-2 px-4 py-3 text-xs font-black uppercase tracking-widest border-b-2 transition-colors relative',
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
              {(tab.count ?? 0) > 0 && (
                <span className={cn(
                  'ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-black',
                  tab.id === 'pending' ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'
                )}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
        <AnimatePresence mode="wait">
          {/* ── Friends List ── */}
          {activeTab === 'friends' && (
            <motion.div key="friends" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="flex justify-between items-center mb-4">
                <span className="text-xs text-muted-foreground font-bold uppercase tracking-widest">
                  {friends.length} {friends.length === 1 ? 'Friend' : 'Friends'}
                </span>
                <button onClick={loadFriends} className="text-muted-foreground hover:text-foreground transition-colors p-1">
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
              {loading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : friends.length === 0 ? (
                <div className="text-center py-16 opacity-40">
                  <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p className="text-sm font-bold uppercase tracking-widest">No friends yet</p>
                  <p className="text-xs mt-1">Search for users in the Add Friend tab</p>
                </div>
              ) : (
                <div className="grid gap-3">
                  {friends.map(friend => (
                    <motion.div
                      key={friend._id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border hover:border-primary/30 transition-all group"
                    >
                      <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-black text-sm shrink-0 relative overflow-hidden">
                        {friend.avatarUrl ? (
                          <img src={friend.avatarUrl} alt={friend.displayName} className="w-full h-full object-cover rounded-full" />
                        ) : getInitials(friend.displayName)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-black uppercase tracking-tighter text-sm truncate">{friend.displayName}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className={cn('text-[10px] font-black', getLevelColor(friend.level))}>
                            LVL {friend.level}
                          </span>
                          <span className="text-[10px] text-muted-foreground">{friend.xp} XP</span>
                          {(friend.streak ?? 0) > 0 && (
                            <span className="text-[10px] text-orange-400">🔥 {friend.streak}d</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleStartDM(friend._id)}
                          title="Message"
                          className="p-1.5 rounded-lg hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleRemoveFriend(friend._id)}
                          title="Remove friend"
                          className="p-1.5 rounded-lg hover:bg-red-500/10 text-muted-foreground hover:text-red-400 transition-colors"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleBlock(friend._id)}
                          title="Block"
                          className="p-1.5 rounded-lg hover:bg-red-500/10 text-muted-foreground hover:text-red-400 transition-colors"
                        >
                          <Ban className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ── Pending Requests ── */}
          {activeTab === 'pending' && (
            <motion.div key="pending" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest mb-4">
                {pending.length} Incoming {pending.length === 1 ? 'Request' : 'Requests'}
              </p>
              {pending.length === 0 ? (
                <div className="text-center py-16 opacity-40">
                  <Clock className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p className="text-sm font-bold uppercase tracking-widest">No pending requests</p>
                </div>
              ) : (
                <div className="grid gap-3">
                  {pending.map(req => (
                    <motion.div
                      key={req._id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border"
                    >
                      <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-black text-sm shrink-0 overflow-hidden">
                        {req.sender?.avatarUrl ? (
                          <img src={req.sender.avatarUrl} alt={req.sender.displayName} className="w-full h-full object-cover rounded-full" />
                        ) : getInitials(req.sender?.displayName || '?')}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-black uppercase tracking-tighter text-sm truncate">{req.sender?.displayName}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">
                          LVL {req.sender?.level} · {req.sender?.xp} XP
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleAccept(req._id)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 text-xs font-black uppercase tracking-widest transition-colors"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Accept
                        </button>
                        <button
                          onClick={() => handleReject(req._id)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 text-xs font-black uppercase tracking-widest transition-colors"
                        >
                          <XCircle className="w-3 h-3" />
                          Reject
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ── Add Friend ── */}
          {activeTab === 'add' && (
            <motion.div key="add" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="relative mb-5">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search by name or email..."
                  className="w-full pl-10 pr-4 py-2.5 bg-card border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 transition-colors"
                />
                {isSearching && (
                  <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-muted-foreground" />
                )}
              </div>

              {searchQuery.length < 2 ? (
                <div className="text-center py-12 opacity-40">
                  <Search className="w-10 h-10 mx-auto mb-3 opacity-50" />
                  <p className="text-xs font-bold uppercase tracking-widest">Type at least 2 characters to search</p>
                </div>
              ) : searchResults.length === 0 && !isSearching ? (
                <div className="text-center py-12 opacity-40">
                  <p className="text-xs font-bold uppercase tracking-widest">No users found</p>
                </div>
              ) : (
                <div className="grid gap-3">
                  {searchResults.map(u => (
                    <motion.div
                      key={u._id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border"
                    >
                      <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-black text-sm shrink-0 overflow-hidden">
                        {u.avatarUrl ? (
                          <img src={u.avatarUrl} alt={u.displayName} className="w-full h-full object-cover rounded-full" />
                        ) : getInitials(u.displayName)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-black uppercase tracking-tighter text-sm truncate">{u.displayName}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className={cn('text-[10px] font-black', getLevelColor(u.level))}>LVL {u.level}</span>
                          <span className="text-[10px] text-muted-foreground">{u.xp} XP</span>
                        </div>
                      </div>
                      {u.isFriend ? (
                        <span className="text-[10px] text-emerald-400 font-black uppercase tracking-widest flex items-center gap-1">
                          <Star className="w-3 h-3" /> Friends
                        </span>
                      ) : u.isPending ? (
                        <span className="text-[10px] text-muted-foreground font-black uppercase tracking-widest flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Pending
                        </span>
                      ) : (
                        <button
                          onClick={() => handleSendRequest(u._id)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 text-xs font-black uppercase tracking-widest transition-colors"
                        >
                          <UserPlus className="w-3 h-3" />
                          Add
                        </button>
                      )}
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ── Blocked Users ── */}
          {activeTab === 'blocked' && (
            <motion.div key="blocked" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest mb-4">
                {blocked.length} Blocked {blocked.length === 1 ? 'User' : 'Users'}
              </p>
              {blocked.length === 0 ? (
                <div className="text-center py-16 opacity-40">
                  <ShieldOff className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p className="text-sm font-bold uppercase tracking-widest">No blocked users</p>
                </div>
              ) : (
                <div className="grid gap-3">
                  {blocked.map(u => (
                    <motion.div
                      key={u._id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border"
                    >
                      <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center text-red-400 font-black text-sm shrink-0 overflow-hidden">
                        {u.avatarUrl ? (
                          <img src={u.avatarUrl} alt={u.displayName} className="w-full h-full object-cover rounded-full" />
                        ) : getInitials(u.displayName)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-black uppercase tracking-tighter text-sm truncate line-through opacity-60">{u.displayName}</p>
                      </div>
                      <button
                        onClick={() => handleUnblock(u._id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-card border border-border text-muted-foreground hover:text-foreground hover:border-primary/30 text-xs font-black uppercase tracking-widest transition-colors"
                      >
                        <ShieldOff className="w-3 h-3" />
                        Unblock
                      </button>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

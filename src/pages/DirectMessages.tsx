import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/useAuthStore';
import { apiService } from '@/lib/api-service';
import { Loader2, User } from 'lucide-react';
import { DMPanel } from '@/components/rooms/DMPanel';

interface TargetUser {
  name: string;
  id: string;
}

export default function DirectMessages() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [targetUser, setTargetUser] = useState<TargetUser | null>(null);

  useEffect(() => {
    if (!conversationId || !user) {
      navigate('/app');
      return;
    }

    const loadConversation = async () => {
      try {
        setLoading(true);
        const { data } = await apiService.messages.getConversation(conversationId);
        const conv = data.conversation;
        // Find the OTHER participant (not current user)
        // Ensure we handle both _id and id, but prefer _id
        const other = conv.participants?.find(
          (p: any) => {
            const pId = p._id || p.id;
            const uId = user.id || (user as any)._id;
            return String(pId) !== String(uId);
          }
        );
        if (other) {
          setTargetUser({
            name: other.displayName || 'Unknown User',
            id: other._id || other.id
          });
        } else {
          // Edge case: DM to self
          setTargetUser({ name: 'You (Private)', id: user.id });
        }
      } catch (err) {
        console.error('[DM Page] Failed to load conversation:', err);
        // Fallback - still render the panel
        setTargetUser({ name: 'Private Contact', id: 'unknown' });
      } finally {
        setLoading(false);
      }
    };

    loadConversation();
  }, [conversationId, user, navigate]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground animate-pulse bg-[#020617]">
        <Loader2 className="w-12 h-12 animate-spin mb-4 text-primary" />
        <p className="font-display font-medium text-lg uppercase tracking-widest opacity-50">Opening Secure Line...</p>
      </div>
    );
  }

  if (!conversationId) {
    return <FriendsHub />;
  }

  if (!targetUser) return null;

  return (
    <div className="flex h-full bg-[#020617] text-foreground overflow-hidden font-body">
      {/* Center Chat Area */}
      <DMPanel conversationId={conversationId!} targetUser={targetUser} />

      {/* Right Profile Sidebar (Discord Style) */}
      <div className="w-80 hidden xl:flex flex-col bg-white/[0.02] border-l border-white/5 overflow-y-auto custom-scrollbar">
        <div className="h-48 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-accent/20 to-purple-500/20" />
          <div className="absolute inset-0 backdrop-blur-3xl" />
          <div className="absolute bottom-0 left-0 right-0 p-6 flex flex-col items-center">
             <div className="w-24 h-24 rounded-full bg-accent/20 border-4 border-[#020617] flex items-center justify-center shadow-2xl relative">
              <span className="text-4xl font-black text-accent/80 uppercase italic">
                {targetUser.name.charAt(0)}
              </span>
              <div className="absolute bottom-1 right-1 w-5 h-5 bg-emerald-500 rounded-full border-4 border-[#020617]" />
            </div>
          </div>
        </div>

        <div className="p-6 space-y-8">
          <div className="text-center space-y-1">
            <h2 className="text-2xl font-black text-white uppercase italic tracking-tighter">{targetUser.name}</h2>
            <p className="text-[10px] text-white/30 font-black uppercase tracking-[0.2em]">Member since May 2024</p>
          </div>

          <div className="space-y-6">
            <section className="space-y-2">
              <h3 className="text-[10px] font-black text-white/40 uppercase tracking-[0.15em] ml-1">About Me</h3>
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5">
                <p className="text-xs text-white/60 leading-relaxed italic">
                  "No bio yet. This user is a mysterious learner."
                </p>
              </div>
            </section>

            <section className="space-y-2">
              <h3 className="text-[10px] font-black text-white/40 uppercase tracking-[0.15em] ml-1">Private Sanctum</h3>
              <div className="p-4 rounded-2xl bg-accent/5 border border-accent/20 space-y-3">
                <p className="text-[10px] text-accent/70 font-bold leading-normal">
                  You are in a private collaboration space. Messages here are encrypted and ephemeral.
                </p>
                <div className="pt-2 border-t border-accent/10">
                  <p className="text-[9px] text-accent/40 font-black uppercase tracking-widest">Secure Line: Verified</p>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

function FriendsHub() {
  const [friends, setFriends] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchFriends = async () => {
      try {
        const { data } = await apiService.friends.getFriends();
        setFriends(data || []);
      } catch (err) {
        console.error("Fetch friends error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchFriends();
  }, []);

  const startDM = async (friendId: string) => {
    try {
      const { data } = await apiService.messages.getOrCreateConversation(friendId);
      navigate(`/app/dm/${data.conversation._id}`);
    } catch (err) {
      toast.error("Failed to start conversation");
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#020617] p-8 overflow-y-auto custom-scrollbar">
      <div className="max-w-4xl mx-auto w-full">
        <div className="flex items-center justify-between mb-12">
          <div>
            <h1 className="text-4xl font-black uppercase italic tracking-tight">Hall of <span className="text-primary">Friends</span></h1>
            <p className="text-slate-500 mt-2 font-medium">Your circle of scholars and collaborators</p>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-primary/10 border border-primary/20 rounded-2xl text-primary text-xs font-black uppercase tracking-widest">
            <User className="w-4 h-4" /> {friends.length} Friends
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1,2,3,4].map(i => <div key={i} className="h-24 bg-white/5 rounded-3xl animate-pulse" />)}
          </div>
        ) : friends.length === 0 ? (
          <div className="py-20 text-center space-y-4">
            <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-6 opacity-20">
              <User className="w-10 h-10" />
            </div>
            <p className="font-black uppercase italic text-white/20 text-xl">Your circle is quiet...</p>
            <p className="text-slate-600 text-sm max-w-xs mx-auto">Use the global search to find other scholars and send them a friend request!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {friends.map(friend => (
              <motion.button
                key={friend._id}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => startDM(friend._id)}
                className="flex items-center gap-4 p-5 bg-white/[0.03] border border-white/5 rounded-[2rem] hover:bg-white/[0.06] transition-all text-left group"
              >
                <div className="w-16 h-16 rounded-[1.25rem] bg-primary/10 border border-primary/20 flex items-center justify-center text-2xl font-black text-primary relative">
                  {friend.displayName?.charAt(0).toUpperCase()}
                  <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full border-4 border-[#020617]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-black uppercase italic text-lg group-hover:text-primary transition-colors truncate">{friend.displayName}</p>
                    <span className="text-[10px] font-black px-2 py-0.5 bg-white/5 rounded-full text-slate-500">Lv.{friend.level || 1}</span>
                  </div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-600 mt-1">{friend.streak || 0} Day Streak • Online</p>
                </div>
              </motion.button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

import { toast } from 'sonner';
import { motion } from 'framer-motion';

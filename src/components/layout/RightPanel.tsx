import { useEffect, useState } from 'react';
import { apiService } from '@/lib/api-service';
import { X, Users, Trophy } from 'lucide-react';
import { motion } from 'framer-motion';
import { getSocket } from '@/lib/socket-client';

interface Profile {
  userId: string;
  displayName: string;
  avatarUrl?: string;
  status: 'online' | 'offline';
}

interface ScoreEntry {
  displayName: string;
  score: number;
  total: number;
}

export function RightPanel({ onClose }: { onClose: () => void }) {
  const [members, setMembers] = useState<Profile[]>([]);
  const [topScores, setTopScores] = useState<ScoreEntry[]>([]);

  useEffect(() => {
    const socket = getSocket();

    const handleMembersUpdate = (memberList: Profile[]) => {
      console.log("[RIGHT PANEL] Members updated:", memberList);
      setMembers(memberList);
    };

    socket.on('room-members-updated', handleMembersUpdate);

    // Initial scores (placeholder)
    setTopScores([]);

    return () => {
      socket.off('room-members-updated', handleMembersUpdate);
    };
  }, []);

  return (
    <motion.div
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ duration: 0.2 }}
      className="w-60 bg-card border-l border-border h-full flex flex-col"
    >
      <div className="h-12 px-4 flex items-center justify-between border-b border-border">
        <span className="font-display font-semibold text-sm text-foreground">Info</span>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Members */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs font-display font-semibold uppercase tracking-wider text-muted-foreground">
              Community ({members?.length || 0})
            </span>
          </div>
          <div className="space-y-2">
            {members?.map((m, i) => (
              <div key={m.userId || i} className="flex items-center gap-2 group">
                <div className="relative">
                  <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-bold">
                    {(m.displayName || 'Anonymous').charAt(0).toUpperCase()}
                  </div>
                  <div className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-card ${m.status === 'online' ? 'bg-emerald-500' : 'bg-slate-500'}`} />
                </div>
                <span className={`text-sm truncate ${m.status === 'online' ? 'text-foreground' : 'text-muted-foreground'}`}>
                  {m.displayName || 'Anonymous'}
                </span>
              </div>
            ))}
            {(!members || members.length === 0) && (
              <p className="text-xs text-muted-foreground italic">Syncing community...</p>
            )}
          </div>
        </div>

        {/* Leaderboard Placeholder */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Trophy className="w-4 h-4 text-accent" />
            <span className="text-xs font-display font-semibold uppercase tracking-wider text-muted-foreground">
              Leaderboard
            </span>
          </div>
          <div className="space-y-2">
            {topScores?.map((s, i) => (
              <div key={i} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground font-mono text-xs">#{i + 1}</span>
                  <span className="text-foreground truncate">{s.displayName}</span>
                </div>
                <span className="text-accent font-semibold">{s.score}/{s.total}</span>
              </div>
            ))}
            {(!topScores || topScores.length === 0) && (
              <p className="text-xs text-muted-foreground italic opacity-50">Establish your legacy to appear here.</p>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

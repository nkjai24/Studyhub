import { useState, useEffect } from 'react';
import { useAuthStore } from '@/stores/useAuthStore';
import { getSocket } from '@/lib/socket-client';
import { Mic, MicOff, PhoneOff, Signal, SignalLow, SignalHigh, Volume2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

interface VoicePanelProps {
  roomId: string;
  roomName: string;
  onDisconnect: () => void;
}

export function VoicePanel({ roomId, roomName, onDisconnect }: VoicePanelProps) {
  const { user } = useAuthStore();
  const socket = getSocket();
  const [isMuted, setIsMuted] = useState(false);
  const [bitrate, setBitrate] = useState(64); // Mock bitrate
  const [latency, setLatency] = useState(24); // Mock latency

  useEffect(() => {
    // In a real app, you'd fetch actual RTC stats here
    const interval = setInterval(() => {
      setBitrate(Math.floor(48 + Math.random() * 20));
      setLatency(Math.floor(20 + Math.random() * 10));
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const toggleMute = () => {
    setIsMuted(!isMuted);
    socket.emit('mic-toggle', { roomId, userId: user?.id, isMuted: !isMuted });
  };

  return (
    <motion.div 
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="mx-2 mb-2 p-3 bg-[#0f172a] border border-white/10 rounded-2xl shadow-2xl overflow-hidden relative group"
    >
      {/* Background Glow */}
      <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover:opacity-100 transition-opacity" />
      
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500">Voice Connected</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-bold text-white/30">{latency}ms</span>
            <SignalHigh className="w-3 h-3 text-emerald-500/50" />
          </div>
        </div>

        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 rounded-xl bg-primary/20 flex items-center justify-center border border-primary/30">
            <Volume2 className="w-4 h-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-black text-white/90 truncate uppercase tracking-tighter italic">{roomName}</p>
            <p className="text-[9px] font-bold text-white/30 uppercase tracking-widest">Channel / {bitrate} kbps</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button 
            onClick={toggleMute}
            className={cn(
              "h-9 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 border",
              isMuted 
                ? "bg-red-500/10 border-red-500/30 text-red-500" 
                : "bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:text-white"
            )}
          >
            {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            <span className="text-[9px] font-black uppercase tracking-widest">{isMuted ? 'Muted' : 'Mute'}</span>
          </button>
          <button 
            onClick={onDisconnect}
            className="h-9 rounded-xl bg-red-500/10 hover:bg-red-500 border border-red-500/30 text-red-500 hover:text-white transition-all active:scale-95 flex items-center justify-center gap-2"
          >
            <PhoneOff className="w-3.5 h-3.5" />
            <span className="text-[9px] font-black uppercase tracking-widest">Leave</span>
          </button>
        </div>
      </div>
    </motion.div>
  );
}

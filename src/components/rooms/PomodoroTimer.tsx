import { useEffect, useState, useRef, useCallback } from 'react';
import { getSocket } from '@/lib/socket-client';
import { useAuthStore } from '@/stores/useAuthStore';
import { 
  Play, Pause, RotateCcw, Coffee, BookOpen, 
  Volume2, VolumeX, Bell, Timer
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

interface PomodoroTimerProps {
  roomId: string;
}

type TimerType = 'study' | 'short-break' | 'long-break';

const TIMER_CONFIG = {
  'study': 25 * 60,
  'short-break': 5 * 60,
  'long-break': 15 * 60
};

export function PomodoroTimer({ roomId }: PomodoroTimerProps) {
  const { user } = useAuthStore();
  const socket = getSocket();
  const [timeLeft, setTimeLeft] = useState(TIMER_CONFIG.study);
  const [isRunning, setIsRunning] = useState(false);
  const [mode, setMode] = useState<TimerType>('study');
  const [isMuted, setIsMuted] = useState(false);
  const [stats, setStats] = useState({ sessions: 0 });

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const playAlarm = useCallback(() => {
    if (isMuted) return;
    const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
    audio.volume = 0.5;
    audio.play().catch(() => {});
  }, [isMuted]);

  useEffect(() => {
    if (!roomId) return;

    // Join room sync
    socket.emit('join-room', { roomId, userId: user?.id, displayName: user?.displayName });

    const handleSync = (data: any) => {
      if (data.roomId !== roomId) return;
      setTimeLeft(data.remainingTime);
      setIsRunning(data.isRunning);
      setMode(data.mode);
    };

    const handleComplete = (data: any) => {
      if (data.roomId !== roomId) return;
      playAlarm();
      toast.success(`${data.mode.replace('-', ' ')} session complete!`);
      
      // Auto-switch logic
      if (data.mode === 'study') {
        setStats(prev => ({ sessions: prev.sessions + 1 }));
        const nextMode = (stats.sessions + 1) % 4 === 0 ? 'long-break' : 'short-break';
        handleReset(nextMode as TimerType);
      } else {
        handleReset('study');
      }
    };

    socket.on('pomodoro-sync', handleSync);
    socket.on('pomodoro-complete', handleComplete);

    return () => {
      socket.off('pomodoro-sync', handleSync);
      socket.off('pomodoro-complete', handleComplete);
    };
  }, [roomId, user, socket, playAlarm, stats.sessions]);

  const handleStart = () => {
    socket.emit('pomodoro-start', { 
      roomId, 
      userId: user?.id, 
      mode, 
      duration: TIMER_CONFIG[mode] 
    });
  };

  const handlePause = () => {
    socket.emit('pomodoro-pause', { roomId });
  };

  const handleReset = (newMode: TimerType = mode) => {
    socket.emit('pomodoro-reset', { 
      roomId, 
      mode: newMode, 
      duration: TIMER_CONFIG[newMode] 
    });
  };

  const progress = (timeLeft / TIMER_CONFIG[mode]) * 100;

  return (
    <div className="flex flex-col items-center gap-8 p-10 bg-[#020617]/60 backdrop-blur-3xl border border-white/5 rounded-[3rem] shadow-2xl w-full max-w-sm mx-auto relative overflow-hidden group">
      {/* Background Glow */}
      <div className={cn(
        "absolute -top-20 -left-20 w-40 h-40 rounded-full blur-[80px] transition-all duration-1000",
        mode === 'study' ? "bg-primary/20" : "bg-emerald-500/20"
      )} />

      {/* Mode Switcher */}
      <div className="flex gap-1 bg-white/[0.03] p-1.5 rounded-2xl border border-white/5 z-10">
        <ModeBtn 
          active={mode === 'study'} 
          onClick={() => handleReset('study')} 
          icon={BookOpen} 
          label="Study" 
        />
        <ModeBtn 
          active={mode === 'short-break'} 
          onClick={() => handleReset('short-break')} 
          icon={Coffee} 
          label="Break" 
        />
        <ModeBtn 
          active={mode === 'long-break'} 
          onClick={() => handleReset('long-break')} 
          icon={Timer} 
          label="Long" 
        />
      </div>

      {/* Timer Display */}
      <div className="relative w-64 h-64 flex items-center justify-center z-10">
        <svg className="w-full h-full -rotate-90">
          <circle
            cx="128" cy="128" r="120"
            fill="transparent"
            stroke="rgba(255,255,255,0.03)"
            strokeWidth="4"
          />
          <motion.circle
            cx="128" cy="128" r="120"
            fill="transparent"
            stroke="currentColor"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 120}
            animate={{ strokeDashoffset: (2 * Math.PI * 120) * (1 - progress / 100) }}
            className={cn(
              "transition-all duration-1000 drop-shadow-[0_0_15px_rgba(255,255,255,0.1)]",
              mode === 'study' ? "text-primary" : "text-emerald-500"
            )}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.div 
            key={timeLeft}
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex flex-col items-center"
          >
            <span className="text-7xl font-black italic tracking-tighter text-white font-display leading-none">
              {formatTime(timeLeft)}
            </span>
            <div className="mt-4 flex items-center gap-2">
              <div className={cn("w-2 h-2 rounded-full animate-pulse", isRunning ? "bg-emerald-500" : "bg-red-500")} />
              <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/30">
                {isRunning ? (mode === 'study' ? 'Deep Work' : 'Relaxing') : 'Paused'}
              </span>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Main Controls */}
      <div className="flex items-center gap-6 z-10">
        <button 
          onClick={() => setIsMuted(!isMuted)}
          className="w-14 h-14 rounded-2xl bg-white/[0.03] flex items-center justify-center text-white/30 hover:bg-white/10 hover:text-white transition-all active:scale-95 border border-white/5"
        >
          {isMuted ? <VolumeX className="w-6 h-6" /> : <Volume2 className="w-6 h-6" />}
        </button>

        <button 
          onClick={isRunning ? handlePause : handleStart}
          className={cn(
            "w-24 h-24 rounded-[2.5rem] flex items-center justify-center transition-all shadow-2xl active:scale-90",
            isRunning 
              ? "bg-white text-black hover:rotate-12" 
              : "bg-primary text-white hover:-rotate-12 shadow-primary/30"
          )}
        >
          {isRunning ? <Pause className="w-10 h-10 fill-current" /> : <Play className="w-10 h-10 fill-current translate-x-1" />}
        </button>

        <button 
          onClick={() => handleReset()}
          className="w-14 h-14 rounded-2xl bg-white/[0.03] flex items-center justify-center text-white/30 hover:bg-white/10 hover:text-white transition-all active:scale-95 border border-white/5"
        >
          <RotateCcw className="w-6 h-6" />
        </button>
      </div>

      {/* Footer Stats */}
      <div className="pt-4 border-t border-white/5 w-full flex justify-between items-center z-10">
        <div className="flex flex-col">
          <span className="text-[8px] font-black uppercase tracking-widest text-white/20">Session Count</span>
          <span className="text-xs font-black text-white/60">{stats.sessions} completed</span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1 bg-white/[0.03] rounded-full border border-white/5">
          <Bell className="w-3 h-3 text-primary" />
          <span className="text-[8px] font-black uppercase tracking-widest text-white/40">Sync Active</span>
        </div>
      </div>
    </div>
  );
}

function ModeBtn({ active, onClick, icon: Icon, label }: any) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "px-5 py-2.5 rounded-xl flex items-center gap-2.5 transition-all active:scale-95",
        active 
          ? "bg-primary text-white shadow-xl shadow-primary/20" 
          : "text-white/30 hover:text-white hover:bg-white/5"
      )}
    >
      <Icon className="w-4 h-4" />
      <span className="text-[10px] font-black uppercase tracking-widest">{label}</span>
    </button>
  );
}

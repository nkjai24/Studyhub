import { motion } from 'framer-motion';
import { Monitor, Loader2, Play, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface MainStageProps {
  roomName: string;
  isUserActive: boolean;
  actionLoading: boolean;
  onStartSession: () => void;
  onEndSession: () => void;
  videoRef: React.RefObject<HTMLVideoElement>;
}

export function MainStage({ 
  roomName, 
  isUserActive, 
  actionLoading, 
  onStartSession, 
  onEndSession,
  videoRef
}: MainStageProps) {
  return (
    <div className="flex-1 flex flex-col p-6 lg:p-10">
      <div className="max-w-5xl mx-auto w-full flex-1 flex flex-col">
        {/* Stage Container */}
        <div className={`relative flex-1 rounded-[2.5rem] bg-[#020617]/40 border-2 border-white/5 overflow-hidden transition-all duration-500 ${isUserActive ? 'shadow-[0_0_50px_-12px_rgba(99,102,241,0.3)] border-primary/30' : ''}`}>
          {/* Video element */}
          <video 
            ref={videoRef} 
            autoPlay 
            playsInline 
            muted 
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${isUserActive ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
          />

          {/* Placeholder/Overlay */}
          <div className={`absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-primary/5 via-transparent to-accent/5 transition-opacity duration-700 ${isUserActive ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="flex flex-col items-center text-center gap-6"
            >
              <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20 shadow-[0_0_30px_rgba(99,102,241,0.2)]">
                <Monitor className="w-12 h-12 text-primary opacity-50" />
              </div>
              <div className="space-y-2">
                <h3 className="text-3xl font-display font-black text-white tracking-tight uppercase italic">Main Stage</h3>
                <p className="text-sm text-white/40 max-w-xs font-medium uppercase tracking-widest">#{roomName}</p>
              </div>
            </motion.div>
          </div>

          {/* Start/End Button Overlay */}
          <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-20">
            {!isUserActive ? (
              <Button 
                onClick={onStartSession}
                disabled={actionLoading}
                className="h-14 px-10 rounded-full bg-primary hover:bg-primary/90 text-white font-black uppercase tracking-widest shadow-[0_10px_30px_-5px_rgba(99,102,241,0.5)] transition-all hover:scale-105 active:scale-95 border-b-4 border-primary-foreground/20"
              >
                {actionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Play className="w-5 h-5 mr-3" /> Start Session</>}
              </Button>
            ) : (
              <Button 
                onClick={onEndSession}
                disabled={actionLoading}
                variant="destructive"
                className="h-14 px-10 rounded-full font-black uppercase tracking-widest shadow-[0_10px_30px_-5px_rgba(239,68,68,0.5)] transition-all hover:scale-105 active:scale-95 border-b-4 border-white/10"
              >
                {actionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Square className="w-5 h-5 mr-3" /> End Session</>}
              </Button>
            )}
          </div>

          {/* User Status Badge */}
          <div className="absolute top-6 right-6">
            <div className={`px-4 py-1.5 rounded-full backdrop-blur-md border flex items-center gap-2 transition-all duration-300 ${isUserActive ? 'bg-primary/20 border-primary/50' : 'bg-white/5 border-white/10'}`}>
              <div className={`w-2 h-2 rounded-full ${isUserActive ? 'bg-primary animate-pulse' : 'bg-white/20'}`} />
              <span className={`text-[10px] font-black uppercase tracking-widest ${isUserActive ? 'text-primary' : 'text-white/40'}`}>
                {isUserActive ? 'Active Now' : 'Spectating'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

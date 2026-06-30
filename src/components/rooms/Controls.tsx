import { Mic, MicOff, Video, VideoOff, Monitor, Settings, LucideIcon, Phone, PhoneOff, Volume2 } from 'lucide-react';
import { motion } from 'framer-motion';

interface ControlButtonProps {
  icon: LucideIcon;
  label: string;
  active: boolean;
  onClick: () => void;
  activeColor?: string;
}

function ControlButton({ icon: Icon, label, active, onClick, activeColor = 'bg-primary' }: ControlButtonProps) {
  return (
    <button 
      onClick={onClick}
      className="flex flex-col items-center gap-2 group"
    >
      <motion.div 
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all duration-300 border ${
          active 
            ? `${activeColor} border-white/20 shadow-lg shadow-primary/20` 
            : 'bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/20'
        }`}
      >
        <Icon className={`w-6 h-6 transition-colors ${active ? 'text-white' : 'text-white/40 group-hover:text-white'}`} />
      </motion.div>
      <span className={`text-[10px] font-bold uppercase tracking-widest transition-opacity duration-300 ${active ? 'text-white' : 'text-white/20 group-hover:text-white/40'}`}>
        {label}
      </span>
    </button>
  );
}

interface ControlsProps {
  isMuted: boolean;
  isVideoOff: boolean;
  isSharing: boolean;
  isVoiceActive: boolean;
  onToggleMute: () => void;
  onToggleVideo: () => void;
  onToggleShare: () => void;
  onToggleVoice: () => void;
}

export function Controls({
  isMuted,
  isVideoOff,
  isSharing,
  isVoiceActive,
  onToggleMute,
  onToggleVideo,
  onToggleShare,
  onToggleVoice,
}: ControlsProps) {
  return (
    <div className="h-24 px-10 flex items-center justify-center gap-8 bg-[#020617]/40 backdrop-blur-md border-t border-white/5">
      <ControlButton 
        icon={isMuted ? MicOff : Mic} 
        label={isMuted ? "Unmute" : "Mute"} 
        active={!isMuted} 
        onClick={onToggleMute}
        activeColor="bg-primary"
      />
      <ControlButton 
        icon={isVideoOff ? VideoOff : Video} 
        label={isVideoOff ? "Video On" : "Video Off"} 
        active={!isVideoOff} 
        onClick={onToggleVideo}
        activeColor="bg-accent"
      />
      <ControlButton 
        icon={Monitor} 
        label="Share" 
        active={isSharing} 
        onClick={onToggleShare}
        activeColor="bg-orange-500"
      />
      <ControlButton 
        icon={Volume2} 
        label={isVoiceActive ? "End Voice" : "Join Voice"} 
        active={isVoiceActive} 
        onClick={onToggleVoice}
        activeColor="bg-emerald-500"
      />
    </div>
  );
}

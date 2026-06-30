import { useEffect, useState, useRef } from 'react';
import { useAuthStore } from '@/stores/useAuthStore';
import { getSocket } from '@/lib/socket-client';
import { useWebRTC } from '@/hooks/useWebRTC';
import { Mic, MicOff, PhoneOff, User, Volume2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

interface VoiceParticipant {
  userId: string;
  displayName: string;
  isMuted: boolean;
  isSpeaking?: boolean;
}

interface VoiceRoomProps {
  roomId: string;
  onLeave: () => void;
}

export function VoiceRoom({ roomId, onLeave }: VoiceRoomProps) {
  const { user } = useAuthStore();
  const socket = getSocket();
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [participants, setParticipants] = useState<VoiceParticipant[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeakingLocal, setIsSpeakingLocal] = useState(false);
  const { remoteStreams } = useWebRTC(roomId, user?.id || '', 'voice', localStream);
  const audioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => {
    async function startVoice() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        setLocalStream(stream);
        
        // Setup Analyser
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        const source = audioContext.createMediaStreamSource(stream);
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        analyserRef.current = analyser;

        const checkSpeaking = () => {
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(dataArray);
          const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
          setIsSpeakingLocal(average > 30);
          animationFrameRef.current = requestAnimationFrame(checkSpeaking);
        };
        checkSpeaking();

        socket.emit('join-voice-room', { 
          roomId, 
          userId: user?.id, 
          displayName: user?.displayName 
        });
      } catch (err) {
        console.error("Failed to get microphone:", err);
      }
    }
    startVoice();

    const handleUpdate = (list: VoiceParticipant[]) => {
      setParticipants(list);
    };

    socket.on('voice-participants-updated', handleUpdate);

    return () => {
      socket.emit('leave-voice-room', { roomId, userId: user?.id });
      socket.off('voice-participants-updated', handleUpdate);
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (localStream) {
        localStream.getTracks().forEach(t => t.stop());
      }
    };
  }, [roomId, user]);

  useEffect(() => {
    if (localStream) {
      localStream.getAudioTracks()[0].enabled = !isMuted;
      socket.emit('mic-toggle', { roomId, userId: user?.id, isMuted });
    }
  }, [isMuted, localStream, roomId, user?.id]);

  const toggleMute = () => setIsMuted(!isMuted);

  return (
    <div className="bg-[#0f172a]/80 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-2xl">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-primary/20 flex items-center justify-center border border-primary/30">
            <Volume2 className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-black uppercase tracking-widest text-white/90">Voice Channel</h3>
            <p className="text-[10px] font-bold text-white/40 uppercase tracking-tighter">RTC Connected</p>
          </div>
        </div>
        <button 
          onClick={onLeave}
          className="w-10 h-10 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 flex items-center justify-center text-red-500 transition-all active:scale-95"
        >
          <PhoneOff className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
        {participants.map((p) => {
          const isMe = p.userId === user?.id;
          return (
            <div key={p.userId} className="flex flex-col items-center gap-2 group">
              <div className="relative">
                <motion.div 
                  animate={{ 
                    scale: (isMe ? isSpeakingLocal : p.isSpeaking) ? [1, 1.1, 1] : 1,
                    boxShadow: (isMe ? isSpeakingLocal : p.isSpeaking) ? "0 0 20px rgba(99,102,241,0.4)" : "none"
                  }}
                  className={cn(
                    "w-16 h-16 rounded-[2rem] bg-white/5 border-2 flex items-center justify-center transition-all duration-300",
                    (isMe ? isSpeakingLocal : p.isSpeaking) ? "border-primary scale-110 shadow-lg" : "border-white/10",
                    isMe && "border-primary/50 bg-primary/5"
                  )}
                >
                  <User className="w-6 h-6 text-white/40" />
                </motion.div>
                {p.isMuted && (
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-lg bg-red-500 border-2 border-[#0f172a] flex items-center justify-center">
                    <MicOff className="w-3 h-3 text-white" />
                  </div>
                )}
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-white/60 group-hover:text-white transition-colors">
                {isMe ? 'You' : p.displayName}
              </span>
              
              {!isMe && remoteStreams.has(p.userId) && (
                <audio 
                  autoPlay 
                  ref={el => {
                    if (el) {
                      el.srcObject = remoteStreams.get(p.userId)!;
                      audioRefs.current.set(p.userId, el);
                    }
                  }} 
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-center">
        <button 
          onClick={toggleMute}
          className={cn(
            "h-12 px-8 rounded-2xl flex items-center gap-3 font-black uppercase tracking-widest text-xs transition-all active:scale-95 border",
            isMuted 
              ? "bg-red-500/10 border-red-500/30 text-red-500" 
              : "bg-primary border-primary/30 text-white shadow-lg shadow-primary/20"
          )}
        >
          {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          {isMuted ? 'Muted' : 'Unmuted'}
        </button>
      </div>
    </div>
  );
}

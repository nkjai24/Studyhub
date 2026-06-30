import { useEffect, useState, useRef } from 'react';
import { useAuthStore } from '@/stores/useAuthStore';
import { getSocket } from '@/lib/socket-client';
import { useWebRTC } from '@/hooks/useWebRTC';
import { 
  Camera, CameraOff, Mic, MicOff, Monitor, MonitorOff, 
  PhoneOff, User, MoreVertical, Settings
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface VideoParticipant {
  userId: string;
  displayName: string;
  isMuted: boolean;
  isCameraOff: boolean;
  isSharing: boolean;
  isSpeaking?: boolean;
}

interface VideoMeetingProps {
  roomId: string;
  onLeave: () => void;
}

export function VideoMeeting({ roomId, onLeave }: VideoMeetingProps) {
  const { user } = useAuthStore();
  const socket = getSocket();
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [participants, setParticipants] = useState<VideoParticipant[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  
  const { remoteStreams } = useWebRTC(roomId, user?.id || '', 'video', localStream);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number>();

  const startMedia = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      setLocalStream(stream);
      setupSpeakingIndicator(stream);
      socket.emit('join-video-room', { roomId, userId: user?.id, displayName: user?.displayName });
    } catch (err: any) {
      toast.error("Media access denied. Please enable camera/mic permissions.");
    }
  };

  const setupSpeakingIndicator = (stream: MediaStream) => {
    const audioContext = new AudioContext();
    const source = audioContext.createMediaStreamSource(stream);
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    analyserRef.current = analyser;

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    let lastSpeaking = false;

    const check = () => {
      analyser.getByteFrequencyData(dataArray);
      const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
      const isSpeaking = average > 30;
      if (isSpeaking !== lastSpeaking) {
        socket.emit('video-speaking', { roomId, userId: user?.id, isSpeaking });
        lastSpeaking = isSpeaking;
      }
      animationFrameRef.current = requestAnimationFrame(check);
    };
    check();
  };

  useEffect(() => {
    startMedia();
    socket.on('video-participants-updated', (list: VideoParticipant[]) => setParticipants(list));
    socket.on('user-speaking', ({ userId, isSpeaking }) => {
      setParticipants(prev => prev.map(p => p.userId === userId ? { ...p, isSpeaking } : p));
    });
    return () => {
      socket.emit('leave-video-room', { roomId, userId: user?.id });
      if (localStream) localStream.getTracks().forEach(t => t.stop());
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [roomId, user]);

  useEffect(() => {
    if (localStream) {
      localStream.getAudioTracks()[0].enabled = !isMuted;
      socket.emit('mic-toggle', { roomId, userId: user?.id, isMuted });
    }
  }, [isMuted]);

  useEffect(() => {
    if (localStream) {
      localStream.getVideoTracks()[0].enabled = !isCameraOff;
      socket.emit('camera-toggle', { roomId, userId: user?.id, isCameraOff });
    }
  }, [isCameraOff]);

  return (
    <div className="flex-1 flex flex-col bg-[#020617] h-full overflow-hidden">
      <div className="flex-1 p-6 overflow-y-auto">
        <div className={cn("grid gap-4 h-full content-start", participants.length <= 1 ? "grid-cols-1 max-w-3xl mx-auto" : participants.length <= 2 ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3")}>
          <ParticipantCard stream={localStream} displayName="You" isMuted={isMuted} isCameraOff={isCameraOff} isSpeaking={participants.find(p => p.userId === user?.id)?.isSpeaking} isLocal />
          {participants.filter(p => p.userId !== user?.id).map(p => (
            <ParticipantCard key={p.userId} stream={remoteStreams.get(p.userId) || null} displayName={p.displayName} isMuted={p.isMuted} isCameraOff={p.isCameraOff} isSpeaking={p.isSpeaking} />
          ))}
        </div>
      </div>

      <div className="h-24 px-8 flex items-center justify-between bg-[#020617]/90 backdrop-blur-xl border-t border-white/5">
        <div className="flex items-center gap-4">
          <ControlButton icon={isMuted ? MicOff : Mic} active={!isMuted} onClick={() => setIsMuted(!isMuted)} danger={isMuted} />
          <ControlButton icon={isCameraOff ? CameraOff : Camera} active={!isCameraOff} onClick={() => setIsCameraOff(!isCameraOff)} danger={isCameraOff} />
          <ControlButton icon={isSharing ? MonitorOff : Monitor} active={isSharing} onClick={() => setIsSharing(!isSharing)} />
          <button onClick={onLeave} className="h-12 px-8 rounded-2xl bg-red-500 hover:bg-red-600 text-white font-black uppercase tracking-widest text-xs transition-all shadow-lg shadow-red-500/20 flex items-center gap-2"><PhoneOff className="w-4 h-4" /> Leave</button>
        </div>
      </div>
    </div>
  );
}

function ParticipantCard({ stream, displayName, isMuted, isCameraOff, isLocal, isSpeaking }: any) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (videoRef.current && stream) videoRef.current.srcObject = stream; }, [stream]);
  return (
    <div className={cn("relative aspect-video rounded-3xl bg-white/5 border transition-all duration-500 overflow-hidden", isSpeaking ? "border-primary shadow-[0_0_20px_rgba(99,102,241,0.2)] scale-[1.02]" : "border-white/10")}>
      {!isCameraOff && stream ? <video ref={videoRef} autoPlay playsInline muted={isLocal} className={cn("w-full h-full object-cover", isLocal && "mirror")} /> : <div className="absolute inset-0 flex flex-col items-center justify-center"><User className="w-10 h-10 text-white/20" /><p className="mt-4 text-[10px] font-black uppercase tracking-widest text-white/20">{displayName}</p></div>}
      <div className="absolute bottom-4 left-4 flex items-center gap-2 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/10"><span className="text-[10px] font-black uppercase tracking-widest text-white/90">{displayName}</span>{isMuted && <MicOff className="w-3 h-3 text-red-500" />}</div>
      {isSpeaking && <div className="absolute top-4 right-4 flex gap-1 items-end h-3">{[1,2,3].map(i => <motion.div key={i} animate={{ height: [4, 12, 4] }} transition={{ repeat: Infinity, duration: 0.5, delay: i * 0.1 }} className="w-1 bg-primary rounded-full" />)}</div>}
    </div>
  );
}

function ControlButton({ icon: Icon, active, onClick, danger }: any) {
  return <button onClick={onClick} className={cn("w-12 h-12 rounded-2xl flex items-center justify-center transition-all border", active ? "bg-primary text-white" : "bg-white/5 text-white/40", danger && "bg-red-500/20 text-red-50")}>{danger ? <Icon className="w-5 h-5 text-red-500" /> : <Icon className="w-5 h-5" />}</button>;
}

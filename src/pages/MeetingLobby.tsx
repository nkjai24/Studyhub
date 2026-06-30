import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera, Mic, MicOff, CameraOff, Shield, Users,
  ArrowRight, Loader2, Lock, AlertCircle, User
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuthStore } from '@/stores/useAuthStore';
import { getSocket } from '@/lib/socket-client';
import { apiService } from '@/lib/api-service';
import { toast } from 'sonner';

export default function MeetingLobby() {
  const { code } = useParams();
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const socket = getSocket();

  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState(user?.displayName || "");
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [isMicOn, setIsMicOn] = useState(true);
  const [isJoining, setIsJoining] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  const [meetingData, setMeetingData] = useState<any>(null);
  const [isVerifying, setIsVerifying] = useState(true);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const fetchMeeting = async () => {
      try {
        const { data } = await apiService.meetings.getByCode(code!.toUpperCase());
        if (data.success && data.data) {
          setMeetingData(data.data);
          
          // Check if already a participant or host
          const uId = user?.id || (user as any)?._id;
          const hostId = data.data.hostId?._id || data.data.hostId?.id || data.data.hostId;
          const isParticipant = data.data.participants?.some((p: any) => String(p.userId?._id || p.userId) === String(uId));
          
          if (String(uId) === String(hostId) || isParticipant) {
            navigate(`/app/meeting/${code}/room`);
          }
        }
      } catch (err) {
        toast.error("Meeting not found");
        navigate('/app/dashboard');
      } finally {
        setIsVerifying(false);
      }
    };
    fetchMeeting();
    startPreview();
    return () => stopPreview();
  }, [code, user]);

  const startPreview = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: isCameraOn,
        audio: isMicOn
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (err: any) {
      console.error("Preview error:", err);
    }
  };

  const stopPreview = () => {
    streamRef.current?.getTracks().forEach(t => t.stop());
  };

  useEffect(() => {
    startPreview();
  }, [isCameraOn, isMicOn]);

  const handleRequestJoin = () => {
    if (!password) return toast.error("Enter meeting password");

    setIsJoining(true);
    const uId = user?.id || (user as any)?._id;
    
    socket.emit('meeting:request-join', {
      meetingCode: code,
      userId: uId,
      password,
      displayName: displayName || user?.displayName
    });

    socket.on('meeting:waiting', () => {
      setIsWaiting(true);
      setIsJoining(false);
    });

    socket.on('meeting:approved', () => {
      stopPreview();
      navigate(`/app/meeting/${code}/room`);
    });

    socket.on('meeting:rejected', (data) => {
      toast.error(data.message || "Join request rejected");
      setIsJoining(false);
      setIsWaiting(false);
    });

    socket.on('meeting:error', (data) => {
      toast.error(data.message || "An error occurred");
      setIsJoining(false);
    });
  };

  if (isVerifying || !meetingData) return (
    <div className="min-h-screen bg-[#020617] flex items-center justify-center">
      <Loader2 className="w-10 h-10 text-primary animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen bg-[#020617] text-white flex items-center justify-center p-6 font-sans">
      <div className="max-w-6xl w-full grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">

        {/* Left Side: Preview */}
        <div className="space-y-6">
          <div className="relative aspect-video rounded-3xl bg-slate-900 overflow-hidden border-2 border-white/5 shadow-2xl">
            {isCameraOn ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900">
                <div className="w-24 h-24 rounded-full bg-slate-800 flex items-center justify-center mb-4">
                  <CameraOff className="w-10 h-10 text-slate-600" />
                </div>
                <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Camera is Off</p>
              </div>
            )}

            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-black/40 backdrop-blur-md p-2 rounded-2xl border border-white/10">
              <Button onClick={() => setIsMicOn(!isMicOn)} variant="ghost" size="icon" className={`w-12 h-12 rounded-xl transition-all ${!isMicOn ? 'bg-red-500 text-white' : 'hover:bg-white/10'}`}>
                {isMicOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              </Button>
              <Button onClick={() => setIsCameraOn(!isCameraOn)} variant="ghost" size="icon" className={`w-12 h-12 rounded-xl transition-all ${!isCameraOn ? 'bg-red-500 text-white' : 'hover:bg-white/10'}`}>
                {isCameraOn ? <Camera className="w-5 h-5" /> : <CameraOff className="w-5 h-5" />}
              </Button>
            </div>
          </div>
        </div>

        {/* Right Side: Join Info */}
        <div className="space-y-10">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-black uppercase tracking-widest">
              <Shield className="w-3 h-3" /> Secure Meeting
            </div>
            <h1 className="text-5xl font-black tracking-tight uppercase italic leading-none">
              {meetingData.meetingName}
            </h1>
            <div className="flex items-center gap-6 text-slate-400 font-bold uppercase tracking-widest text-[10px]">
              <div className="flex items-center gap-2">
                <User className="w-3 h-3 text-primary" /> Host: {meetingData.hostId?.displayName}
              </div>
              <div className="flex items-center gap-2">
                <Users className="w-3 h-3 text-primary" /> Participants: {meetingData.participantCount}
              </div>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {isWaiting ? (
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-primary/5 border-2 border-primary/20 rounded-[2.5rem] p-10 text-center space-y-6">
                <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto border border-primary/20">
                  <Loader2 className="w-10 h-10 text-primary animate-spin" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-2xl font-black uppercase italic">In Waiting Room</h3>
                  <p className="text-slate-400 text-sm">The host has been notified. You'll be let in shortly.</p>
                </div>
              </motion.div>
            ) : (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Your Name</label>
                  <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Enter display name" className="h-14 bg-white/5 border-white/10 rounded-2xl px-6 font-bold" />
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Meeting Password</label>
                  <div className="relative">
                    <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" className="h-14 bg-white/5 border-white/10 rounded-2xl px-6 pr-12 font-bold" />
                    <Lock className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" />
                  </div>
                </div>

                <Button onClick={handleRequestJoin} disabled={isJoining} className="w-full h-16 bg-primary hover:bg-primary/90 text-white font-black uppercase tracking-widest text-lg rounded-2xl shadow-xl transition-all">
                  {isJoining ? <Loader2 className="w-6 h-6 animate-spin" /> : "Request Access"}
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

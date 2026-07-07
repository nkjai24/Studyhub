import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic, MicOff, Camera, CameraOff, Monitor, MonitorOff,
  Hand, PhoneOff, Users, MessageSquare, Send,
  Loader2, Shield, X, Maximize2, BarChart3
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/useAuthStore';
import { getSocket } from '@/lib/socket-client';
import { MeetingControlPanel } from '@/components/meetings/MeetingControlPanel';
import { MeetingAnalyticsModal } from '@/components/modals/MeetingAnalyticsModal';
import { toast } from 'sonner';
import { apiService } from '@/lib/api-service';
import { Participant, ChatMsg } from '@/types/meeting';

export default function MeetingRoomPage() {
  const { code } = useParams<{ code: string }>();
  const { user } = useAuthStore();
  const _navigate = useNavigate();
  const navigate = (path: string, options?: any) => {
    _navigate(path, options);
  };
  const socket = getSocket();

  const userId = (user as any)?._id || user?.id || '';
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showPanel, setShowPanel] = useState(false);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [waitingRoomUsers, setWaitingRoomUsers] = useState<any[]>([]);
  const [isLocked, setIsLocked] = useState(false);

  // Feature Toggles State
  const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(true);
  const [chatDisabled, setChatDisabled] = useState(false);
  const [screenShareDisabled, setScreenShareDisabled] = useState(false);
  const [fileUploadsDisabled, setFileUploadsDisabled] = useState(false);

  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [pinnedParticipant, setPinnedParticipant] = useState<string | null>(null);
  const [activeSpeaker, setActiveSpeaker] = useState<string | null>(null);
  const [meetingData, setMeetingData] = useState<any>(null);
  const [isHost, setIsHost] = useState(false);
  const [isSocketConnected] = useState(true);
  const [isEnding, setIsEnding] = useState(false);
  const [showAnalyticsModal, setShowAnalyticsModal] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(new Map());
  const chatEndRef = useRef<HTMLDivElement>(null);

  // AudioContext Audio Analyzer for speaking detection
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const isSpeakingRef = useRef(false);

  // Initialize
  useEffect(() => {
    const init = async () => {
      try {
        const { data } = await apiService.get(`/meetings/${code}`);
        if (data.success && data.data) {
          setMeetingData(data.data);
          const hostId = data.data.hostId?._id || data.data.hostId?.id || data.data.hostId;
          setIsHost(String(userId) === String(hostId));
          if (data.data.waitingRoomEnabled !== undefined) setWaitingRoomEnabled(data.data.waitingRoomEnabled);
          if (data.data.chatDisabled !== undefined) setChatDisabled(data.data.chatDisabled);
          if (data.data.screenShareDisabled !== undefined) setScreenShareDisabled(data.data.screenShareDisabled);
          if (data.data.fileUploadsDisabled !== undefined) setFileUploadsDisabled(data.data.fileUploadsDisabled);
        }

        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        localStreamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;

        // Setup AudioContext for speech detection
        setupAudioAnalysis(stream);

        socket.emit('join-video-meeting', {
          meetingCode: code,
          userId,
          displayName: user?.displayName
        });
      } catch (err) {
        toast.error("Access denied or meeting not found");
        socket.emit('join-video-meeting', { meetingCode: code, userId, displayName: user?.displayName });
      }
    };
    init();

    return () => {
      localStreamRef.current?.getTracks().forEach(t => t.stop());
      if (audioCtxRef.current) audioCtxRef.current.close();
      peersRef.current.forEach(pc => pc.close());
      peersRef.current.clear();
      socket.emit('meeting:user-left', { meetingCode: code, userId });
    };
  }, [code, userId]);

  const setupAudioAnalysis = (stream: MediaStream) => {
    try {
      const audioTrack = stream.getAudioTracks()[0];
      if (!audioTrack) return;

      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      const source = audioCtx.createMediaStreamSource(new MediaStream([audioTrack]));
      source.connect(analyser);

      audioCtxRef.current = audioCtx;
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const checkAudio = () => {
        if (!analyserRef.current || isMuted) return;
        analyserRef.current.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
        const average = sum / dataArray.length;

        const speaking = average > 25;
        if (speaking !== isSpeakingRef.current) {
          isSpeakingRef.current = speaking;
          socket.emit('meeting:speaking', { meetingCode: code, userId, isSpeaking: speaking });
          if (speaking) setActiveSpeaker(userId);
          else setActiveSpeaker(prev => prev === userId ? null : prev);
        }
      };
      const timer = setInterval(checkAudio, 200);
      return () => clearInterval(timer);
    } catch (e) { /* audio ctx fallback */ }
  };

  // Socket event listeners
  useEffect(() => {
    const handleParticipantsUpdated = async (list: Participant[]) => {
      setParticipants(list);

      // Create WebRTC connections for all participants
      for (const p of list) {
        if (p.userId === userId) continue;

        if (!peersRef.current.has(p.userId)) {
          const pc = new RTCPeerConnection({
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
          });

          pc.onicecandidate = (event) => {
            if (event.candidate) {
              socket.emit('webrtc:signal', {
                targetId: p.userId,
                signal: { candidate: event.candidate },
                callerId: userId,
                meetingCode: code
              });
            }
          };

          pc.ontrack = (event) => {
            console.log(`[WebRTC] Got stream track from ${p.userId}`);
            setRemoteStreams(prev => {
              const next = new Map(prev);
              next.set(p.userId, event.streams[0]);
              return next;
            });
          };

          if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach(track => {
              pc.addTrack(track, localStreamRef.current!);
            });
          }

          peersRef.current.set(p.userId, pc);

          // Alphabetically greater user initiates offer
          if (userId > p.userId) {
            try {
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              socket.emit('webrtc:signal', {
                targetId: p.userId,
                signal: { sdp: offer },
                callerId: userId,
                meetingCode: code
              });
            } catch (err) {
              console.error("Failed to create offer:", err);
            }
          }
        }
      }

      // Cleanup left peers
      const currentIds = new Set(list.map(p => p.userId));
      peersRef.current.forEach((pc, id) => {
        if (!currentIds.has(id)) {
          pc.close();
          peersRef.current.delete(id);
          setRemoteStreams(prev => {
            const next = new Map(prev);
            next.delete(id);
            return next;
          });
        }
      });
    };

    const handleWebRTCSignal = async (data: { signal: any, callerId: string }) => {
      const { signal, callerId } = data;
      let pc = peersRef.current.get(callerId);

      if (!pc) {
        pc = new RTCPeerConnection({
          iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
        });

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            socket.emit('webrtc:signal', {
              targetId: callerId,
              signal: { candidate: event.candidate },
              callerId: userId,
              meetingCode: code
            });
          }
        };

        pc.ontrack = (event) => {
          setRemoteStreams(prev => {
            const next = new Map(prev);
            next.set(callerId, event.streams[0]);
            return next;
          });
        };

        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach(track => {
            pc.addTrack(track, localStreamRef.current!);
          });
        }

        peersRef.current.set(callerId, pc);
      }

      try {
        if (signal.sdp) {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          if (signal.sdp.type === 'offer') {
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            socket.emit('webrtc:signal', {
              targetId: callerId,
              signal: { sdp: answer },
              callerId: userId,
              meetingCode: code
            });
          }
        } else if (signal.candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
        }
      } catch (err) {
        console.error("Signaling error:", err);
      }
    };

    const handleReceiveChat = (msg: ChatMsg) => {
      setChatMessages(prev => [...prev, msg]);
    };

    const handleApprovalRequest = (data: any) => {
      setWaitingRoomUsers(prev => {
        if (prev.some(u => String(u.userId) === String(data.userId))) return prev;
        return [...prev, data];
      });
      toast.info(`🔔 ${data.displayName} requested to join call`);
    };

    const handleForceMuted = () => {
      if (localStreamRef.current) {
        localStreamRef.current.getAudioTracks().forEach(t => (t.enabled = false));
      }
      setIsMuted(true);
      toast.warning("Host has muted your microphone");
      socket.emit('meeting:toggle-mute', { meetingCode: code, userId, isMuted: true });
    };

    const handleKicked = (data: any) => {
      toast.error(data.message || "You were removed from the meeting");
      cleanupAndExit();
    };

    const handleHostTransferred = (data: any) => {
      if (String(data.newHostId) === String(userId)) {
        setIsHost(true);
        toast.success("👑 You are now the Meeting Host!");
      }
    };

    const handleFeatureUpdated = (data: any) => {
      if (data.feature === 'waitingRoom') setWaitingRoomEnabled(data.enabled);
      if (data.feature === 'chat') setChatDisabled(!data.enabled);
      if (data.feature === 'screenShare') setScreenShareDisabled(!data.enabled);
      if (data.feature === 'fileUploads') setFileUploadsDisabled(!data.enabled);
      toast.info(`Meeting setting updated: ${data.feature}`);
    };

    const handleSpeakingChanged = (data: any) => {
      if (data.isSpeaking) setActiveSpeaker(data.userId);
      else setActiveSpeaker(prev => prev === data.userId ? null : prev);
    };

    const handleMeetingEnded = () => {
      toast.info("Meeting ended by host");
      setShowAnalyticsModal(true);
    };

    socket.on('meeting:participants-updated', handleParticipantsUpdated);
    socket.on('webrtc:signal', handleWebRTCSignal);
    socket.on('meeting:receive-chat', handleReceiveChat);
    socket.on('meeting:approval-request', handleApprovalRequest);
    socket.on('meeting:force-muted', handleForceMuted);
    socket.on('meeting:kicked', handleKicked);
    socket.on('meeting:host-transferred', handleHostTransferred);
    socket.on('meeting:feature-updated', handleFeatureUpdated);
    socket.on('meeting:speaking-changed', handleSpeakingChanged);
    socket.on('meeting:ended', handleMeetingEnded);

    return () => {
      socket.off('meeting:participants-updated', handleParticipantsUpdated);
      socket.off('webrtc:signal', handleWebRTCSignal);
      socket.off('meeting:receive-chat', handleReceiveChat);
      socket.off('meeting:approval-request', handleApprovalRequest);
      socket.off('meeting:force-muted', handleForceMuted);
      socket.off('meeting:kicked', handleKicked);
      socket.off('meeting:host-transferred', handleHostTransferred);
      socket.off('meeting:feature-updated', handleFeatureUpdated);
      socket.off('meeting:speaking-changed', handleSpeakingChanged);
      socket.off('meeting:ended', handleMeetingEnded);
    };
  }, [code, userId]);

  const cleanupAndExit = () => {
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    peersRef.current.forEach(pc => pc.close());
    peersRef.current.clear();
    navigate('/app/study-rooms');
  };

  const toggleMic = () => {
    if (localStreamRef.current) {
      const track = localStreamRef.current.getAudioTracks()[0];
      if (track) {
        const nextMuteState = !isMuted;
        track.enabled = !nextMuteState;
        setIsMuted(nextMuteState);
        socket.emit('meeting:toggle-mute', { meetingCode: code, userId, isMuted: nextMuteState });
      }
    }
  };

  const toggleCamera = () => {
    if (localStreamRef.current) {
      const track = localStreamRef.current.getVideoTracks()[0];
      if (track) {
        const nextCamState = !isCameraOff;
        track.enabled = !nextCamState;
        setIsCameraOff(nextCamState);
        socket.emit('meeting:toggle-camera', { meetingCode: code, userId, isCameraOff: nextCamState });
      }
    }
  };

  const toggleScreenShare = async () => {
    if (isSharing) {
      if (localStreamRef.current) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          const videoTrack = stream.getVideoTracks()[0];

          const currentVideoTrack = localStreamRef.current.getVideoTracks()[0];
          if (currentVideoTrack) currentVideoTrack.stop();

          localStreamRef.current.removeTrack(currentVideoTrack!);
          localStreamRef.current.addTrack(videoTrack);

          if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;

          peersRef.current.forEach(pc => {
            const sender = pc.getSenders().find(s => s.track?.kind === 'video');
            if (sender) sender.replaceTrack(videoTrack);
          });
        } catch (err) {
          console.error("Failed to restore webcam stream:", err);
        }
      }
      setIsSharing(false);
      socket.emit('meeting:toggle-share', { meetingCode: code, userId, isSharing: false });
    } else {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const screenTrack = screenStream.getVideoTracks()[0];

        screenTrack.onended = () => {
          toggleScreenShare();
        };

        const currentVideoTrack = localStreamRef.current?.getVideoTracks()[0];
        if (currentVideoTrack) currentVideoTrack.stop();

        if (localStreamRef.current) {
          localStreamRef.current.removeTrack(currentVideoTrack!);
          localStreamRef.current.addTrack(screenTrack);
        }

        if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;

        peersRef.current.forEach(pc => {
          const sender = pc.getSenders().find(s => s.track?.kind === 'video');
          if (sender) sender.replaceTrack(screenTrack);
        });

        setIsSharing(true);
        socket.emit('meeting:toggle-share', { meetingCode: code, userId, isSharing: true });
      } catch (err) {
        toast.error("Failed to share screen");
      }
    }
  };

  const raiseHand = () => {
    const raised = !isHandRaised;
    setIsHandRaised(raised);
    socket.emit('meeting:toggle-hand', { meetingCode: code, userId, handRaised: raised });
    if (raised) toast('✋ You raised your hand');
  };

  const sendChatMessage = () => {
    if (chatDisabled && !isHost) {
      toast.error("Chat is disabled by host");
      return;
    }
    if (!chatInput.trim()) return;
    const msg: ChatMsg = { id: Date.now().toString(), userId, displayName: user?.displayName || 'You', content: chatInput.trim(), ts: new Date().toISOString() };
    socket.emit('meeting:send-chat', { meetingCode: code, message: msg });
    setChatMessages(prev => [...prev, msg]);
    setChatInput('');
  };

  const [showEndConfirm, setShowEndConfirm] = useState(false);

  const leaveMeeting = () => {
    socket.emit('meeting:user-left', { meetingCode: code, userId });
    setShowAnalyticsModal(true);
  };

  const handleConfirmEnd = async () => {
    if (!code || isEnding) return;
    setShowEndConfirm(false);
    setIsEnding(true);
    try {
      await (apiService as any).meetings.end(code);
      socket.emit('meeting:end', { meetingCode: code });
      setShowAnalyticsModal(true);
    } catch {
      toast.error('Failed to end meeting');
    } finally {
      setIsEnding(false);
    }
  };

  const remoteParticipants = participants.filter(p => p.userId !== userId);
  const totalParticipants = 1 + remoteParticipants.length;
  
  // Responsive mobile-first grid columns configuration
  const gridCols = totalParticipants <= 1 
    ? 'grid-cols-1' 
    : totalParticipants <= 2 
      ? 'grid-cols-1 sm:grid-cols-2' 
      : totalParticipants <= 4 
        ? 'grid-cols-2' 
        : 'grid-cols-2 md:grid-cols-3';

  return (
    <div className="h-screen w-full bg-[#020617] text-white flex flex-col overflow-hidden relative">
      {/* Top Bar */}
      <div className="h-14 flex items-center justify-between px-6 border-b border-white/5 bg-black/20 backdrop-blur-xl flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest text-primary">Live • #{code}</span>
          </div>
          {isLocked && (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-red-500/10 border border-red-500/20">
              <Shield className="w-3 h-3 text-red-500" />
              <span className="text-[9px] font-black uppercase tracking-widest text-red-500">Locked</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setShowAnalyticsModal(true)} variant="ghost" size="icon" className="w-9 h-9 rounded-xl text-primary hover:bg-primary/10" title="Meeting Analytics">
            <BarChart3 className="w-4 h-4" />
          </Button>
          <Button onClick={() => setShowChat(!showChat)} variant="ghost" size="icon" className={cn("w-9 h-9 rounded-xl relative", showChat && "bg-primary/20 text-primary")}>
            <MessageSquare className="w-4 h-4" />
            {chatMessages.length > 0 && <span className="absolute -top-1 -right-1 w-4 h-4 bg-primary rounded-full text-[9px] flex items-center justify-center font-black">{chatMessages.length}</span>}
          </Button>
          <Button onClick={() => setShowPanel(!showPanel)} variant="ghost" size="icon" className={cn("w-9 h-9 rounded-xl relative", showPanel && "bg-primary/20 text-primary")}>
            <Users className="w-4 h-4" />
            {waitingRoomUsers.length > 0 && <span className="absolute -top-1 -right-1 w-4 h-4 bg-amber-500 rounded-full text-[9px] flex items-center justify-center font-black">{waitingRoomUsers.length}</span>}
          </Button>
          {isHost ? (
            <Button onClick={() => setShowEndConfirm(true)} disabled={isEnding} className="h-9 px-4 rounded-xl bg-red-500 hover:bg-red-600 text-white font-black uppercase tracking-widest text-[10px]">
              {isEnding ? 'ENDING...' : 'END'}
            </Button>
          ) : (
            <Button onClick={leaveMeeting} disabled={isEnding} className="h-9 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-white font-black uppercase tracking-widest text-[10px] border border-white/10">
              Leave
            </Button>
          )}
        </div>
      </div>

      {/* Main Grid & Panels */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        <div className="flex-1 p-4 relative overflow-hidden">
          <div className={cn("w-full h-full grid gap-3", gridCols)}>
            <VideoTile
              videoRef={localVideoRef}
              displayName={`${user?.displayName} (You)`}
              isMuted={isMuted}
              isCameraOff={isCameraOff}
              isSharing={isSharing}
              isHandRaised={isHandRaised}
              isPinned={pinnedParticipant === userId}
              isSpeaking={activeSpeaker === userId}
              isLocal
              onPin={() => setPinnedParticipant(p => p === userId ? null : userId)}
            />
            {remoteParticipants.map(p => {
              const stream = remoteStreams.get(p.userId);
              return (
                <VideoTile
                  key={p.userId}
                  stream={stream}
                  displayName={p.displayName}
                  isMuted={p.isMuted}
                  isCameraOff={p.isCameraOff}
                  isSharing={p.isSharing}
                  isHandRaised={p.handRaised}
                  isPinned={pinnedParticipant === p.userId}
                  isSpeaking={activeSpeaker === p.userId}
                  onPin={() => setPinnedParticipant(prev => prev === p.userId ? null : p.userId)}
                />
              );
            })}
          </div>
        </div>
              {/* Participant & Control Panel */}
        <AnimatePresence>
          {showPanel && (
            <motion.div 
              initial={{ x: '100%' }} 
              animate={{ x: 0 }} 
              exit={{ x: '100%' }} 
              transition={{ type: 'tween', duration: 0.2 }}
              className="fixed md:relative inset-y-0 right-0 z-50 md:z-auto w-full max-w-xs md:w-80 h-full border-l border-white/5 bg-[#020617] flex flex-col flex-shrink-0 shadow-2xl"
            >
              <MeetingControlPanel
                isHost={isHost}
                participants={participants}
                waitingRoomUsers={waitingRoomUsers}
                isLocked={isLocked}
                waitingRoomEnabled={waitingRoomEnabled}
                chatDisabled={chatDisabled}
                screenShareDisabled={screenShareDisabled}
                fileUploadsDisabled={fileUploadsDisabled}
                onApprove={(uid) => { socket.emit('meeting:approve-user', { meetingCode: code, userId: uid }); setWaitingRoomUsers(p => p.filter(u => u.userId !== uid)); }}
                onReject={(uid) => { socket.emit('meeting:reject-user', { meetingCode: code, userId: uid }); setWaitingRoomUsers(p => p.filter(u => u.userId !== uid)); }}
                onMute={(uid) => socket.emit('meeting:mute-user', { meetingCode: code, targetUserId: uid })}
                onMuteAll={() => socket.emit('meeting:mute-all', { meetingCode: code })}
                onRemove={(uid) => socket.emit('meeting:kick-user', { meetingCode: code, targetUserId: uid })}
                onTransferHost={(uid) => socket.emit('meeting:transfer-host', { meetingCode: code, newHostId: uid })}
                onToggleLock={() => socket.emit('meeting:lock', { meetingCode: code, locked: !isLocked })}
                onToggleFeature={(feat, en) => socket.emit('meeting:toggle-feature', { meetingCode: code, feature: feat, enabled: en })}
                onEndMeeting={() => setShowEndConfirm(true)}
              />
              {/* Mobile Close Button */}
              <Button variant="ghost" size="icon" className="absolute top-4 right-4 md:hidden w-7 h-7" onClick={() => setShowPanel(false)} title="Close Panel">
                <X className="w-4 h-4 text-slate-400" />
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Meeting Chat Drawer */}
        <AnimatePresence>
          {showChat && (
            <motion.div 
              initial={{ x: '100%' }} 
              animate={{ x: 0 }} 
              exit={{ x: '100%' }} 
              transition={{ type: 'tween', duration: 0.2 }}
              className="fixed md:relative inset-y-0 right-0 z-50 md:z-auto w-full max-w-xs md:w-80 h-full border-l border-white/5 bg-[#020617] flex flex-col flex-shrink-0 shadow-2xl overflow-hidden"
            >
              <div className="p-4 border-b border-white/5 flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Meeting Chat</span>
                <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => setShowChat(false)}><X className="w-3.5 h-3.5" /></Button>
              </div>
              <div className="flex-1 p-4 overflow-y-auto space-y-3 custom-scrollbar">
                {chatMessages.map(msg => (
                  <div key={msg.id} className={cn("flex flex-col gap-0.5", msg.userId === userId ? "items-end" : "items-start")}>
                    <span className="text-[9px] font-black uppercase tracking-widest text-slate-600">{msg.displayName}</span>
                    <div className={cn("px-3 py-2 rounded-xl text-sm max-w-[85%]", msg.userId === userId ? "bg-primary/20 border border-primary/30" : "bg-white/5 border border-white/5")}>
                      {msg.content}
                    </div>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
              <div className="p-3 border-t border-white/5 flex gap-2">
                <input
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && sendChatMessage()}
                  disabled={chatDisabled && !isHost}
                  placeholder={chatDisabled && !isHost ? "Chat disabled by host" : "Say something..."}
                  className="flex-1 h-10 bg-white/5 border border-white/10 rounded-xl px-3 text-sm focus:outline-none focus:border-primary/40 text-white placeholder:text-slate-600 disabled:opacity-50"
                />
                <Button onClick={sendChatMessage} disabled={chatDisabled && !isHost} size="icon" className="w-10 h-10 bg-primary hover:bg-primary/90 rounded-xl flex-shrink-0">
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Control Bar */}
      <div className="h-24 flex items-center justify-center gap-1.5 sm:gap-3 border-t border-white/5 bg-black/30 backdrop-blur-xl flex-shrink-0 px-3 sm:px-6">
        <ControlBtn icon={isMuted ? MicOff : Mic} label={isMuted ? 'Unmute' : 'Mute'} onClick={toggleMic} active={isMuted} activeClass="bg-red-500/20 text-red-400 border-red-500/30" />
        <ControlBtn icon={isCameraOff ? CameraOff : Camera} label={isCameraOff ? 'Start Cam' : 'Stop Cam'} onClick={toggleCamera} active={isCameraOff} activeClass="bg-red-500/20 text-red-400 border-red-500/30" />
        <ControlBtn icon={isSharing ? MonitorOff : Monitor} label={isSharing ? 'Stop Share' : 'Share Screen'} onClick={toggleScreenShare} active={isSharing} activeClass="bg-primary/20 text-primary border-primary/30" />
        <ControlBtn icon={Hand} label={isHandRaised ? 'Lower Hand' : 'Raise Hand'} onClick={raiseHand} active={isHandRaised} activeClass="bg-amber-500/20 text-amber-400 border-amber-500/30" />
        <div className="w-px h-10 bg-white/10 mx-0.5 sm:mx-1" />
        <Button
          onClick={leaveMeeting}
          className="h-12 px-4 sm:h-14 sm:px-8 bg-red-500 hover:bg-red-600 text-white font-black uppercase tracking-widest text-[10px] sm:text-xs rounded-xl sm:rounded-2xl shadow-[0_8px_20px_-4px_rgba(239,68,68,0.5)] transition-all hover:scale-105 active:scale-95"
        >
          <PhoneOff className="w-4 h-4 sm:w-5 sm:h-5 mr-1 sm:mr-2" /> Leave
        </Button>
      </div>

      {/* Analytics Modal */}
      <MeetingAnalyticsModal isOpen={showAnalyticsModal} onClose={() => { setShowAnalyticsModal(false); cleanupAndExit(); }} meetingCode={code || ''} />

      {/* End Confirm Modal */}
      <AnimatePresence>
        {showEndConfirm && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[2000] bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-card border border-border rounded-2xl p-6 w-96 text-center shadow-2xl">
              <h2 className="text-lg font-black uppercase text-white mb-2">End Meeting for Everyone?</h2>
              <p className="text-xs text-muted-foreground mb-6">This will disconnect all participants and generate the meeting analytics summary.</p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowEndConfirm(false)} disabled={isEnding} className="text-xs">Cancel</Button>
                <Button onClick={handleConfirmEnd} disabled={isEnding} className="bg-red-500 hover:bg-red-600 text-white text-xs font-black uppercase">
                  {isEnding ? <Loader2 className="w-4 h-4 animate-spin" /> : 'End Meeting'}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function VideoTile({ videoRef, stream, displayName, isMuted, isCameraOff, isSharing, isHandRaised, isPinned, isSpeaking, isLocal = false, onPin }: any) {
  const tileVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!isLocal && stream && tileVideoRef.current) {
      tileVideoRef.current.srcObject = stream;
    }
  }, [stream, isLocal]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className={cn(
        "relative rounded-2xl overflow-hidden bg-slate-900 border-2 group cursor-pointer transition-all",
        isSpeaking ? "border-primary shadow-[0_0_20px_rgba(99,102,241,0.4)]" : "border-white/5",
        isPinned && "ring-2 ring-amber-500/50"
      )}
      onClick={onPin}
    >
      {isLocal ? (
        <video ref={videoRef} autoPlay playsInline muted className={cn("w-full h-full object-cover scale-x-[-1]", isCameraOff && "opacity-0")} />
      ) : (
        <video ref={tileVideoRef} autoPlay playsInline className={cn("w-full h-full object-cover", isCameraOff && "opacity-0")} />
      )}

      {isCameraOff && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900">
          <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center border border-white/10">
            <span className="text-2xl font-black uppercase">{displayName.charAt(0)}</span>
          </div>
        </div>
      )}

      {isSharing && (
        <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-primary/80 backdrop-blur-md px-2 py-1 rounded-full border border-primary">
          <Monitor className="w-3 h-3 text-white" />
          <span className="text-[9px] font-black uppercase tracking-widest text-white">Sharing</span>
        </div>
      )}

      {isHandRaised && (
        <div className="absolute top-3 right-3 w-8 h-8 bg-amber-500/80 backdrop-blur-md rounded-full flex items-center justify-center animate-bounce">
          <span className="text-sm">✋</span>
        </div>
      )}

      <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/80 to-transparent flex items-center gap-2">
        <span className="text-xs font-bold truncate flex-1">{displayName}</span>
        {isMuted && <MicOff className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />}
        {isSpeaking && !isMuted && (
          <div className="flex gap-0.5 items-end h-4 flex-shrink-0">
            {[1, 2, 3].map(i => (
              <div key={i} className="w-1 bg-primary rounded-full animate-pulse" style={{ height: `${[40, 70, 55][i - 1]}%`, animationDelay: `${i * 100}ms` }} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function ControlBtn({ icon: Icon, label, onClick, active, activeClass }: any) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center justify-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-4 sm:py-2.5 rounded-xl sm:rounded-2xl border transition-all hover:scale-105 active:scale-95",
        active ? activeClass : "bg-white/5 border-white/10 text-white hover:bg-white/10"
      )}
      title={label}
    >
      <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
      <span className="text-[8px] sm:text-[9px] font-black uppercase tracking-widest hidden xs:block">{label}</span>
    </button>
  );
}

import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { apiService } from '@/lib/api-service';
import { getSocket } from '@/lib/socket-client';
import { useAuthStore } from '@/stores/useAuthStore';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

// Components
import { ChatPanel } from '@/components/rooms/ChatPanel';
import { MainStage } from '@/components/rooms/MainStage';
import { Controls } from '@/components/rooms/Controls';
import { MembersPanel } from '@/components/rooms/MembersPanel';
import { VoiceRoom } from '@/components/rooms/VoiceRoom';
import { VideoMeeting } from '@/components/rooms/VideoMeeting';
import { Whiteboard } from '@/components/rooms/Whiteboard';
import { CollaborativeNotes } from '@/components/rooms/CollaborativeNotes';
import { PomodoroTimer } from '@/components/rooms/PomodoroTimer';
import { ResourceLibrary } from '@/components/rooms/ResourceLibrary';
import { AIAssistantPanel } from '@/components/rooms/AIAssistantPanel';
import { 
  MessageSquare, Layout, FileText, Video as VideoIcon, 
  Monitor, Settings, Users, PhoneOff, BookOpen, Clock,
  Copy, Link2, Archive, Sparkles
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { MeetingInfoModal } from '@/components/modals/MeetingInfoModal';
import { CreateMeetingModal } from '@/components/modals/CreateMeetingModal';

interface Room {
  _id?: string;
  id?: string;
  name: string;
}

export default function StudyRoomView() {
  const { roomId } = useParams<{ roomId: string }>();
  const { user, setActiveVoiceRoom, activeVoiceRoom } = useAuthStore();
  const _navigate = useNavigate();
  const navigate = (path: string, options?: any) => {
    console.log('[StudyRoom] Navigating to:', path);
    _navigate(path, options);
  };
  const socket = getSocket();
  
  // State
  const [room, setRoom] = useState<Room | null>(null);
  const [activeUsers, setActiveUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [isVideoMeetingOpen, setIsVideoMeetingOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'whiteboard' | 'notes' | 'resources' | 'ai' | 'pomodoro'>('chat');
  
  // Media State
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(true);
  const [isSharing, setIsSharing] = useState(false);
  const [meetingCode, setMeetingCode] = useState<string | null>(null);
  const [meetingPassword, setMeetingPassword] = useState<string | null>(null);
  const [isMeetingModalOpen, setIsMeetingModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCreatingMeeting, setIsCreatingMeeting] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const fetchRoomDetails = async () => {
    if (!roomId) return;
    try {
      const { data } = await apiService.rooms.getAll();
      const currentRoom = data?.find((r: any) => String(r._id) === String(roomId) || String(r.id) === String(roomId));
      if (!currentRoom) throw new Error("Room not found");
      setRoom({ ...currentRoom, id: currentRoom._id || currentRoom.id });
    } catch (err) {
      console.error("Error fetching room details:", err);
      toast.error("Room not found");
      navigate('/app/study-rooms');
    }
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await fetchRoomDetails();
      setLoading(false);
    };
    init();

    if (!roomId || !user) return;

    // Socket Room Joining
    socket.emit('join-room', { 
      roomId, 
      userId: user.id, 
      displayName: user.displayName 
    });

    const handleRoomMembers = (members: any[]) => {
      setActiveUsers(members);
    };

    const handleUserJoined = (data: any) => {
      setActiveUsers(prev => {
        if (prev.some(u => String(u.userId) === String(data.userId))) return prev;
        return [...prev, { 
          userId: data.userId, 
          displayName: data.displayName,
          status: 'online'
        }];
      });
    };

    const handleUserLeft = (data: any) => {
      setActiveUsers(prev => prev.filter(u => String(u.userId) !== String(data.userId)));
    };

    socket.on('room-members-updated', handleRoomMembers);
    socket.on('user-joined-room', handleUserJoined);
    socket.on('user-left-room', handleUserLeft);

    return () => {
      socket.emit('leave-room', { roomId, userId: user.id, displayName: user.displayName });
      socket.off('room-members-updated', handleRoomMembers);
      socket.off('user-joined-room', handleUserJoined);
      socket.off('user-left-room', handleUserLeft);
    };
  }, [roomId, user, socket]);

  const handleToggleVoice = () => {
    if (activeVoiceRoom?.id === roomId) {
      setActiveVoiceRoom(null);
    } else if (room) {
      setActiveVoiceRoom({ id: roomId!, name: room.name });
    }
  };

  const handleStartMeeting = async () => {
    if (meetingCode) {
      navigate(`/app/meeting/${meetingCode}`);
      return;
    }
    setIsCreateModalOpen(true);
  };

  const handleMeetingCreated = (meeting: any) => {
    setMeetingCode(meeting.meetingCode);
    setMeetingPassword(meeting.password);
    setIsMeetingModalOpen(true);
    
    const inviteUrl = `${window.location.origin}/app/meeting/${meeting.meetingCode}`;
    navigator.clipboard.writeText(inviteUrl);
  };

  const handleToggleVideoMeeting = () => {
    setIsVideoMeetingOpen(prev => !prev);
    setIsVideoOff(prev => !prev);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground animate-pulse bg-[#020617]">
        <Loader2 className="w-12 h-12 animate-spin mb-4 text-primary" />
        <p className="font-display font-medium text-lg uppercase tracking-widest opacity-50">Synchronizing...</p>
      </div>
    );
  }

  if (!room) return null;

  const isUserActive = activeUsers.some(s => String(s.userId) === String(user?.id));

  return (
    <div className="flex h-full bg-[#020617] text-foreground overflow-hidden font-body">
      {/* Sidebar Toggle for Mobile would go here */}
      
      {/* Main Container */}
      <div className="flex-1 flex flex-col min-w-0 bg-gradient-to-b from-[#020617] to-[#0f172a] relative">
        
        {/* Top Header — Room Name + Actions */}
        <div className="h-14 px-6 flex items-center justify-between border-b border-white/5 bg-white/[0.02] z-20 shrink-0">
          {/* Room name */}
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center border border-primary/30">
              <BookOpen className="w-4 h-4 text-primary" />
            </div>
            <h2 className="text-sm font-black uppercase tracking-widest text-white/90 italic">{room.name}</h2>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3">
            {meetingCode && (
              <button
                onClick={async () => {
                  const url = `${window.location.origin}/app/meeting/${meetingCode}`;
                  await navigator.clipboard.writeText(url);
                  toast.success('Invite link copied!');
                }}
                className="h-9 px-3 rounded-xl flex items-center gap-2 text-[10px] font-black uppercase tracking-widest bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-all whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Invite
              </button>
            )}
            <button 
              onClick={handleStartMeeting}
              disabled={isCreatingMeeting}
              className={cn(
                "h-9 px-4 rounded-xl flex items-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap",
                meetingCode
                  ? "bg-accent text-white shadow-lg shadow-accent/20" 
                  : "bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/70"
              )}
            >
              <VideoIcon className="w-4 h-4" />
              {isCreatingMeeting ? 'Creating...' : meetingCode ? 'Join Meeting' : 'Start Meeting'}
            </button>
          </div>
        </div>

        {/* Tab Switcher Bar — placed cleanly below the header */}
        <div className="h-12 px-4 flex items-center border-b border-white/5 bg-black/30 z-10 shrink-0 overflow-x-auto">
          <div className="flex items-center gap-1 p-1 bg-black/40 rounded-xl border border-white/5 min-w-max">
            <TabBtn 
              active={activeTab === 'chat'} 
              onClick={() => setActiveTab('chat')} 
              icon={MessageSquare} 
              label="Chat" 
            />
            <TabBtn 
              active={activeTab === 'whiteboard'} 
              onClick={() => setActiveTab('whiteboard')} 
              icon={Layout} 
              label="Whiteboard" 
            />
            <TabBtn 
              active={activeTab === 'notes'} 
              onClick={() => setActiveTab('notes')} 
              icon={FileText} 
              label="Notes" 
            />
            <TabBtn 
              active={activeTab === 'resources'} 
              onClick={() => setActiveTab('resources')} 
              icon={Archive} 
              label="Resources" 
            />
            <TabBtn 
              active={activeTab === 'ai'} 
              onClick={() => setActiveTab('ai')} 
              icon={Sparkles} 
              label="AI Assistant" 
            />
            <TabBtn 
              active={activeTab === 'pomodoro'} 
              onClick={() => setActiveTab('pomodoro')} 
              icon={Clock} 
              label="Pomodoro" 
            />
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 flex min-h-0 relative">
          {isVideoMeetingOpen ? (
            <VideoMeeting 
              roomId={roomId!} 
              onLeave={() => {
                setIsVideoMeetingOpen(false);
                setIsVideoOff(true);
              }}
            />
          ) : (
            <div className="flex-1 flex min-h-0 relative">
              {/* Tab Content */}
              <div className="flex-1 flex flex-col p-6 lg:p-8 overflow-hidden">
                {activeTab === 'chat' && (
                  <div className="flex-1 flex gap-6 overflow-hidden">
                    <div className="flex-1 min-w-0">
                      <MainStage 
                        roomName={room.name}
                        isUserActive={isUserActive}
                        actionLoading={actionLoading}
                        onStartSession={() => toast.info("Join a voice or video channel to start collaborating!")}
                        onEndSession={() => {}}
                        videoRef={videoRef}
                      />
                    </div>
                    <ChatPanel roomId={roomId!} />
                  </div>
                )}
                
                {activeTab === 'whiteboard' && (
                  <Whiteboard roomId={roomId!} />
                )}

                {activeTab === 'notes' && (
                  <CollaborativeNotes roomId={roomId!} />
                )}

                {activeTab === 'resources' && (
                  <ResourceLibrary roomId={roomId!} />
                )}

                {activeTab === 'ai' && (
                  <AIAssistantPanel roomId={roomId!} />
                )}

                {activeTab === 'pomodoro' && (
                  <div className="flex-1 flex items-center justify-center">
                    <PomodoroTimer roomId={roomId!} />
                  </div>
                )}
              </div>

              {/* Voice Overlay */}
              {activeVoiceRoom?.id === roomId && (
                <div className="absolute bottom-10 left-10 right-10 z-30 max-w-xl mx-auto">
                  <VoiceRoom 
                    roomId={roomId!} 
                    onLeave={() => setActiveVoiceRoom(null)} 
                  />
                </div>
              )}
            </div>
          )}
        </div>
        
        {/* Bottom Controls */}
        {!isVideoMeetingOpen && (
          <Controls 
            isMuted={isMuted}
            isVideoOff={isVideoOff}
            isSharing={isSharing}
            isVoiceActive={activeVoiceRoom?.id === roomId}
            onToggleMute={() => setIsMuted(!isMuted)}
            onToggleVideo={handleToggleVideoMeeting}
            onToggleShare={() => setIsSharing(!isSharing)}
            onToggleVoice={handleToggleVoice}
          />
        )}
      </div>

      {/* Right Sidebar */}
      <MembersPanel 
        activeUsers={activeUsers} 
        onLeave={() => navigate('/app/study-rooms')}
      />

      {/* Modals */}
      <CreateMeetingModal 
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        roomId={roomId}
        onCreated={handleMeetingCreated}
      />
      {meetingCode && (
        <MeetingInfoModal
          isOpen={isMeetingModalOpen}
          onClose={() => setIsMeetingModalOpen(false)}
          meetingCode={meetingCode}
          password={meetingPassword || ''}
          onJoin={() => navigate(`/app/meeting/${meetingCode}`)}
        />
      )}
    </div>
  );
}

function TabBtn({ active, onClick, icon: Icon, label }: any) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "h-8 px-4 rounded-lg flex items-center gap-2 transition-all",
        active 
          ? "bg-white/10 text-white shadow-sm" 
          : "text-white/30 hover:text-white/60 hover:bg-white/5"
      )}
    >
      <Icon className="w-3.5 h-3.5" />
      <span className="text-[10px] font-black uppercase tracking-widest">{label}</span>
    </button>
  );
}

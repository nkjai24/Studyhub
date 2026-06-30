import React from 'react';
import { 
  Users, MicOff, ShieldAlert, 
  Check, X, Lock, Unlock, LogOut, MoreVertical,
  Crown, Hand, MessageSquareOff, MonitorOff, FileUp
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, 
  DropdownMenuTrigger, DropdownMenuSeparator 
} from '@/components/ui/dropdown-menu';
import { Participant } from '@/types/meeting';
import { cn } from '@/lib/utils';

interface MeetingControlPanelProps {
  isHost: boolean;
  participants: Participant[];
  waitingRoomUsers: any[];
  isLocked: boolean;
  waitingRoomEnabled?: boolean;
  chatDisabled?: boolean;
  screenShareDisabled?: boolean;
  fileUploadsDisabled?: boolean;
  onApprove: (userId: string) => void;
  onReject: (userId: string) => void;
  onMute: (userId: string, mute: boolean) => void;
  onMuteAll?: () => void;
  onRemove: (userId: string) => void;
  onTransferHost?: (userId: string) => void;
  onToggleLock: () => void;
  onToggleFeature?: (feature: string, enabled: boolean) => void;
  onEndMeeting: () => void;
}

export function MeetingControlPanel({
  isHost,
  participants,
  waitingRoomUsers,
  isLocked,
  waitingRoomEnabled = true,
  chatDisabled = false,
  screenShareDisabled = false,
  fileUploadsDisabled = false,
  onApprove,
  onReject,
  onMute,
  onMuteAll,
  onRemove,
  onTransferHost,
  onToggleLock,
  onToggleFeature,
  onEndMeeting
}: MeetingControlPanelProps) {
  return (
    <div className="w-80 bg-[#020617]/90 backdrop-blur-2xl border-l border-white/5 flex flex-col h-full overflow-hidden shadow-2xl">
      {/* Header */}
      <div className="p-4 border-b border-white/5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-primary" />
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Participants ({participants.length})</span>
        </div>
        {isHost && (
          <div className="flex items-center gap-1">
            <Button 
              onClick={onToggleLock} 
              variant="ghost" 
              size="icon" 
              title={isLocked ? "Unlock Meeting" : "Lock Meeting"}
              className={`w-8 h-8 rounded-lg ${isLocked ? 'text-red-500 bg-red-500/10' : 'text-emerald-500 bg-emerald-500/10'}`}
            >
              {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            </Button>
          </div>
        )}
      </div>

      {/* Host Control Toggles Banner */}
      {isHost && (
        <div className="p-3 bg-white/[0.02] border-b border-white/5 space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">Host Actions</span>
            {onMuteAll && (
              <button onClick={onMuteAll} className="text-[9px] font-black uppercase text-red-400 hover:underline flex items-center gap-1">
                <MicOff className="w-3 h-3" /> Mute All
              </button>
            )}
          </div>
          {onToggleFeature && (
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button 
                onClick={() => onToggleFeature('waitingRoom', !waitingRoomEnabled)} 
                className={cn("px-2 py-1 rounded-lg text-[9px] font-bold uppercase border text-left flex items-center gap-1", waitingRoomEnabled ? "bg-primary/10 border-primary/20 text-primary" : "bg-white/5 border-white/5 text-muted-foreground")}
              >
                <ShieldAlert className="w-3 h-3" /> Wait Room
              </button>
              <button 
                onClick={() => onToggleFeature('chat', chatDisabled)} 
                className={cn("px-2 py-1 rounded-lg text-[9px] font-bold uppercase border text-left flex items-center gap-1", !chatDisabled ? "bg-primary/10 border-primary/20 text-primary" : "bg-red-500/10 border-red-500/20 text-red-400")}
              >
                <MessageSquareOff className="w-3 h-3" /> Chat {chatDisabled ? 'Off' : 'On'}
              </button>
              <button 
                onClick={() => onToggleFeature('screenShare', screenShareDisabled)} 
                className={cn("px-2 py-1 rounded-lg text-[9px] font-bold uppercase border text-left flex items-center gap-1", !screenShareDisabled ? "bg-primary/10 border-primary/20 text-primary" : "bg-red-500/10 border-red-500/20 text-red-400")}
              >
                <MonitorOff className="w-3 h-3" /> Screen {screenShareDisabled ? 'Off' : 'On'}
              </button>
              <button 
                onClick={() => onToggleFeature('fileUploads', fileUploadsDisabled)} 
                className={cn("px-2 py-1 rounded-lg text-[9px] font-bold uppercase border text-left flex items-center gap-1", !fileUploadsDisabled ? "bg-primary/10 border-primary/20 text-primary" : "bg-red-500/10 border-red-500/20 text-red-400")}
              >
                <FileUp className="w-3 h-3" /> Files {fileUploadsDisabled ? 'Off' : 'On'}
              </button>
            </div>
          )}
        </div>
      )}

      <ScrollArea className="flex-1 custom-scrollbar">
        {/* Waiting Room Section */}
        {isHost && waitingRoomUsers.length > 0 && (
          <div className="p-4 space-y-3 border-b border-white/5 bg-primary/5">
            <h4 className="text-[9px] font-black uppercase tracking-widest text-primary flex items-center gap-2">
              <ShieldAlert className="w-3.5 h-3.5" /> Waiting Room ({waitingRoomUsers.length})
            </h4>
            {waitingRoomUsers.map((u) => (
              <div key={u.userId} className="bg-card border border-primary/20 rounded-xl p-2.5 flex items-center justify-between">
                <span className="text-xs font-bold truncate pr-2 text-white">{u.displayName || 'Scholar'}</span>
                <div className="flex gap-1 shrink-0">
                  <Button 
                    onClick={() => onApprove(u.userId)}
                    size="icon" 
                    variant="ghost" 
                    className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </Button>
                  <Button 
                    onClick={() => onReject(u.userId)}
                    size="icon" 
                    variant="ghost" 
                    className="w-7 h-7 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30"
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Participant List */}
        <div className="p-4 space-y-3">
          <h4 className="text-[9px] font-black uppercase tracking-widest text-slate-500">Active Participants</h4>
          {participants.map((p) => (
            <div key={p.userId} className="flex items-center justify-between p-2 rounded-xl hover:bg-white/5 transition-colors group">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center font-bold text-[10px] uppercase text-primary shrink-0 relative">
                  {p.displayName.charAt(0)}
                  {p.handRaised && (
                    <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-yellow-400 text-black flex items-center justify-center">
                      <Hand className="w-2.5 h-2.5 fill-black" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-white truncate">{p.displayName}</span>
                    {p.role === 'host' && <Badge className="h-3.5 px-1 bg-primary/20 text-primary border-primary/30 text-[8px] uppercase font-black">Host</Badge>}
                  </div>
                </div>
              </div>

              {isHost && p.role !== 'host' && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="w-7 h-7 opacity-0 group-hover:opacity-100 transition-opacity">
                      <MoreVertical className="w-3.5 h-3.5 text-slate-400" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="bg-[#0f172a] border-white/10 text-white rounded-xl shadow-2xl">
                    <DropdownMenuItem onClick={() => onMute(p.userId, !p.isMuted)} className="flex items-center gap-2 text-xs focus:bg-white/10 cursor-pointer">
                      <MicOff className="w-3.5 h-3.5 text-primary" /> Mute Participant
                    </DropdownMenuItem>
                    {onTransferHost && (
                      <DropdownMenuItem onClick={() => onTransferHost(p.userId)} className="flex items-center gap-2 text-xs focus:bg-white/10 cursor-pointer">
                        <Crown className="w-3.5 h-3.5 text-yellow-400" /> Make Host
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator className="bg-white/10" />
                    <DropdownMenuItem onClick={() => onRemove(p.userId)} className="flex items-center gap-2 text-xs text-red-400 focus:bg-red-400/10 cursor-pointer">
                      <LogOut className="w-3.5 h-3.5" /> Remove from Call
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          ))}
        </div>
      </ScrollArea>

      {/* Footer Controls */}
      {isHost && (
        <div className="p-4 border-t border-white/5">
          <Button 
            onClick={onEndMeeting}
            className="w-full bg-red-500 hover:bg-red-600 text-white font-black uppercase tracking-widest text-[10px] h-10 rounded-xl shadow-lg shadow-red-500/20"
          >
            End Meeting for All
          </Button>
        </div>
      )}
    </div>
  );
}

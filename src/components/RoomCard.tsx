import { Users, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useNavigate } from 'react-router-dom';

interface Room {
  id: string;
  name: string;
  created_at?: string;
}

interface ActiveSession {
  _id?: string;
  id?: string;
  userId?: string;
  user_id?: string;
  roomId?: string;
  room_id?: string;
  started_at: string;
  profiles?: { displayName?: string; display_name?: string; avatarUrl?: string | null; avatar_url?: string | null } | null;
}

interface RoomCardProps {
  room: Room;
  isUserInside: boolean;
  roomSessions?: ActiveSession[];
}

export const RoomCard = ({ 
  room, 
  isUserInside, 
  roomSessions = [] 
}: RoomCardProps) => {
  const navigate = useNavigate();

  return (
    <Card key={room.id} className="relative overflow-hidden border-border/40 hover:border-primary/50 transition-all duration-300 bg-card/40 group">
      {isUserInside && (
        <div className="absolute top-0 right-0 p-3">
          <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
        </div>
      )}
      
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-black text-xl text-foreground tracking-tight group-hover:text-primary transition-colors">#{room.name}</h3>
          <div className="flex items-center gap-1 text-muted-foreground bg-secondary/50 px-2 py-1 rounded-full text-[10px] font-bold">
            <Users className="w-3 h-3" />
            {roomSessions?.length || 0} Online
          </div>
        </div>

        {/* Member avatars + names */}
        <div className="space-y-3 mb-6 min-h-[60px]">
          {!roomSessions || roomSessions.length === 0 ? (
            <p className="text-xs text-muted-foreground italic opacity-50">Room is currently empty...</p>
          ) : (
            <div className="flex flex-wrap gap-4">
              {roomSessions.slice(0, 4).map(s => (
                <div key={s._id || s.id} className="flex flex-col items-center gap-1 group/avatar">
                  <div className="w-10 h-10 rounded-full bg-accent/20 border border-accent/30 flex items-center justify-center text-accent text-sm font-bold transition-transform hover:scale-110 shadow-inner">
                    {(s.profiles?.displayName || s.profiles?.display_name || '?').charAt(0).toUpperCase()}
                  </div>
                  <span className="text-[10px] font-medium text-muted-foreground truncate max-w-[48px] text-center">
                    {(s.profiles?.displayName || s.profiles?.display_name || 'Anon').split(' ')[0]}
                  </span>
                </div>
              ))}
              {roomSessions.length > 4 && (
                <div className="flex flex-col items-center justify-center">
                  <div className="w-10 h-10 rounded-full bg-secondary border border-border flex items-center justify-center text-muted-foreground text-xs font-bold">
                    +{roomSessions.length - 4}
                  </div>
                  <span className="text-[10px] font-medium text-muted-foreground/50 mt-1">More</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between mt-auto pt-2">
          <Button 
            onClick={() => {
              console.log("Navigating to room:", room.id);
              navigate(`/app/study-rooms/${room.id}`);
            }}
            className={`w-full rounded-xl font-bold uppercase tracking-widest text-xs h-10 transition-all bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/20`}
          >
            <Play className="w-3 h-3 mr-2" /> JOIN ROOM
          </Button>
        </div>
      </div>
    </Card>
  );
};

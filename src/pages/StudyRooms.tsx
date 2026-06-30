import { useEffect, useState } from 'react';
import { apiService } from '@/lib/api-service';
import { useAuthStore } from '@/stores/useAuthStore';
import { Button } from '@/components/ui/button';
import { Coffee, Plus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { RoomCard } from '@/components/RoomCard';
import { useNavigate } from 'react-router-dom';

interface Room {
  _id?: string;
  id?: string;
  name: string;
  created_at: string;
  target_group: string;
  created_by: {
    _id?: string;
    id?: string;
    displayName: string;
  };
  members: string[];
}

export default function StudyRooms() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');

  const fetchRooms = async () => {
    try {
      setLoading(true);
      const { data } = await apiService.rooms.getAll(user?.target_group || undefined);
      setRooms(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.error("Failed to load rooms:", err);
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, [user]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim() || !user) return;

    try {
      const { data } = await apiService.rooms.create({ 
        name: newRoomName.trim(),
        target_group: user.target_group || 'college'
      });
      
      toast.success("Room created successfully!");
      setNewRoomName('');
      setShowCreateModal(false);
      
      const roomId = data._id || data.id;
      navigate(`/app/study-rooms/${roomId}`);
    } catch (err: any) {
      console.error("Failed to create room:", err);
      toast.error(err.response?.data?.message || "Failed to create room");
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground animate-pulse">
        <Loader2 className="w-10 h-10 animate-spin mb-4 text-primary" />
        <p className="font-display font-medium">Opening Study Rooms...</p>
      </div>
    );
  }


  return (
    <div className="flex flex-col h-full bg-[#111111] overflow-hidden">
      <div className="h-14 px-6 flex items-center border-b border-border/40 bg-card/20 backdrop-blur-sm sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center border border-primary/20">
            <Coffee className="w-5 h-5 text-primary" />
          </div>
          <h2 className="font-display font-black text-xl text-foreground tracking-tighter uppercase italic">Smart Study Rooms</h2>
        </div>
        <div className="ml-auto">
          <Button 
            onClick={() => setShowCreateModal(true)}
            variant="outline" 
            size="sm" 
            className="rounded-full border-primary/50 text-primary hover:bg-primary/10"
          >
            <Plus className="w-4 h-4 mr-1" /> Create Room
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 max-w-6xl mx-auto w-full">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {rooms?.map((room) => {
            const roomId = room._id || room.id;
            return (
              <RoomCard 
                key={roomId} 
                room={{ ...room, id: roomId } as any} 
                isUserInside={false}
                roomSessions={[]}
              />
            );
          })}
        </div>

        {(!rooms || rooms.length === 0) && (
          <div className="text-center py-24 bg-card/20 rounded-3xl border-2 border-dashed border-border/50">
            <Coffee className="w-16 h-16 mx-auto mb-6 opacity-20 text-primary" />
            <h3 className="text-2xl font-display font-bold text-foreground/80 mb-2">No Study Rooms</h3>
            <p className="text-muted-foreground text-sm max-w-xs mx-auto mb-6">
              Establish a sanctuary for focus. Create the first study room for your group.
            </p>
            <Button onClick={() => setShowCreateModal(true)} className="rounded-full px-8">Create First Room</Button>
          </div>
        )}
      </div>

      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowCreateModal(false)}
              className="absolute inset-0 bg-background/80 backdrop-blur-sm" 
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-sm bg-card border border-border p-8 rounded-3xl shadow-2xl"
            >
              <h3 className="text-2xl font-display font-black text-foreground mb-6 tracking-tighter uppercase italic">Construct Study Sanctuary</h3>
              <form onSubmit={handleCreateRoom} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Room Designation</label>
                  <input
                    autoFocus
                    value={newRoomName}
                    onChange={e => setNewRoomName(e.target.value)}
                    placeholder="e.g. Quiet Library, Late Night Hustle"
                    className="w-full bg-secondary/50 border border-border/50 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-primary transition-all font-medium placeholder:text-muted-foreground/30"
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <Button type="button" variant="ghost" onClick={() => setShowCreateModal(false)} className="flex-1 rounded-2xl">Abort</Button>
                  <Button type="submit" className="flex-1 rounded-2xl font-bold" disabled={!newRoomName.trim()}>Materialize</Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

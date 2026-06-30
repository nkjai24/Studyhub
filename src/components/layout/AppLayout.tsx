import { useState, useEffect } from 'react';
import { Outlet, Navigate, useParams, useLocation } from 'react-router-dom';
import { ChannelSidebar } from './ChannelSidebar';
import { RightPanel } from './RightPanel';
import { useAuthStore } from '@/stores/useAuthStore';
import { useNotificationStore } from '@/stores/useNotificationStore';
import { socketService } from '@/sockets/socket';
import { toast } from 'sonner';
import { usePresence } from '@/hooks/usePresence';
import { useAchievements } from '@/hooks/useAchievements';

export function AppLayout() {
  const { user, isLoading, token } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const { roomId, conversationId } = useParams();
  const location = useLocation();
  const [rightPanelOpen, setRightPanelOpen] = useState(true);

  // Initialize real-time presence engine
  usePresence();
  // Initialize achievement & XP notification system
  useAchievements();

  useEffect(() => {
    if (!token) return;
    
    const socket = socketService.connect(token);

    const handleNewNotification = (notification: any) => {
      addNotification(notification);
      toast.info(notification.title, {
        description: notification.message
      });
    };

    socket.on('notification-received', handleNewNotification);

    return () => {
      socket.off('notification-received', handleNewNotification);
    };
  }, [token, addNotification]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#020617]">
        <div className="animate-pulse text-primary font-display font-bold uppercase tracking-widest">Synchronizing...</div>
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;

  return (
    <div className="h-screen flex overflow-hidden">
      <ChannelSidebar />
      <main className="flex-1 flex flex-col min-w-0">
        <Outlet context={{ toggleRightPanel: () => setRightPanelOpen(v => !v) }} />
      </main>
      {rightPanelOpen && <RightPanel onClose={() => setRightPanelOpen(false)} />}
    </div>
  );
}

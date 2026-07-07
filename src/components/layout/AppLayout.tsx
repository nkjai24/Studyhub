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
import { cn } from '@/lib/utils';
import { Menu } from 'lucide-react';

export function AppLayout() {
  const { user, isLoading, token } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const { roomId, conversationId } = useParams();
  const location = useLocation();
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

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
    <div className="h-screen flex overflow-hidden relative">
      {/* Mobile Sidebar Backdrop overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Responsive Sidebar wrapper */}
      <div className={cn(
        "fixed inset-y-0 left-0 z-40 md:relative md:translate-x-0 transition-transform duration-300 flex flex-col flex-shrink-0",
        sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      )}>
        <ChannelSidebar onCloseMobile={() => setSidebarOpen(false)} />
      </div>

      <main className="flex-1 flex flex-col min-w-0 relative">
        {/* Floating Mobile Sidebar Trigger (Hamburger Menu) */}
        <button
          onClick={() => setSidebarOpen(true)}
          className="absolute top-2.5 left-3 z-30 md:hidden p-2 rounded-xl bg-slate-900/60 border border-white/5 hover:bg-slate-800 text-white transition-all shadow-md backdrop-blur-sm"
          title="Open Menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        <Outlet context={{ 
          toggleRightPanel: () => setRightPanelOpen(v => !v),
          openSidebar: () => setSidebarOpen(true) 
        }} />
      </main>
      
      {rightPanelOpen && (
        <div className="hidden xl:block flex-shrink-0">
          <RightPanel onClose={() => setRightPanelOpen(false)} />
        </div>
      )}
    </div>
  );
}

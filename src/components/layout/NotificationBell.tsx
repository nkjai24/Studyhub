import { useEffect, useState, useRef } from 'react';
import { Bell, CheckCheck, X, Users, MessageSquare, AtSign, Video, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { getSocket } from '@/lib/socket-client';
import { apiService } from '@/lib/api-service';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';

interface Notification {
  _id: string;
  type: 'friend_request' | 'friend_accept' | 'meeting_invite' | 'mention' | 'room_invite' | 'system' | 'message' | 'dm';
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  data?: Record<string, any>;
  sender?: { _id: string; displayName: string; avatarUrl?: string | null };
}

const TYPE_META: Record<string, { icon: React.ElementType; color: string; label: string }> = {
  friend_request: { icon: Users, color: 'text-blue-400', label: 'Friend Request' },
  friend_accept:  { icon: Users, color: 'text-emerald-400', label: 'Friend' },
  meeting_invite: { icon: Video, color: 'text-purple-400', label: 'Meeting' },
  mention:        { icon: AtSign, color: 'text-yellow-400', label: 'Mention' },
  room_invite:    { icon: Info, color: 'text-primary', label: 'Room' },
  dm:             { icon: MessageSquare, color: 'text-pink-400', label: 'DM' },
  message:        { icon: MessageSquare, color: 'text-pink-400', label: 'Message' },
  system:         { icon: Info, color: 'text-muted-foreground', label: 'System' },
};

export function NotificationBell() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const unreadCount = notifications.filter(n => !n.read).length;

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const { data } = await apiService.notifications.getAll();
      if (Array.isArray(data)) setNotifications(data);
    } catch { /* silently fail */ } finally { setLoading(false); }
  };

  useEffect(() => {
    fetchNotifications();

    const socket = getSocket();

    const handleNewNotification = (notification: Notification) => {
      setNotifications(prev => {
        // Deduplicate by _id
        if (prev.some(n => n._id === String(notification._id))) return prev;
        return [notification, ...prev];
      });

      // Show rich toast for each type
      const meta = TYPE_META[notification.type] || TYPE_META['system'];
      toast(notification.title, {
        description: notification.message,
        icon: <meta.icon className={cn('w-4 h-4', meta.color)} />,
        duration: 5000,
      });

      // Browser notification (if tab is not focused)
      if (document.hidden && window.Notification?.permission === 'granted') {
        new window.Notification(notification.title, {
          body: notification.message,
          icon: '/favicon.ico'
        });
      }
    };

    socket.on('notification-received', handleNewNotification);

    // Request browser notification permission
    if (window.Notification?.permission === 'default') {
      window.Notification.requestPermission();
    }

    return () => {
      socket.off('notification-received', handleNewNotification);
    };
  }, []);

  // Close panel on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const markAsRead = async (id: string) => {
    try {
      await apiService.notifications.markRead(id);
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, read: true } : n));
    } catch { /* silently fail */ }
  };

  const markAllAsRead = async () => {
    try {
      await apiService.notifications.markAllRead();
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch { /* silently fail */ }
  };

  const handleNotificationClick = (n: Notification) => {
    markAsRead(n._id);
    // Navigate based on type
    if (n.type === 'friend_request' || n.type === 'friend_accept') {
      navigate('/app/friends');
    } else if (n.type === 'meeting_invite' && n.data?.meetingCode) {
      navigate(`/app/meeting/${n.data.meetingCode}`);
    }
    setIsOpen(false);
  };

  const formatRelativeTime = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        id="notification-bell-btn"
        onClick={() => { setIsOpen(!isOpen); if (!isOpen) fetchNotifications(); }}
        className="relative p-2 text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-white/5"
        aria-label="Notifications"
      >
        <Bell className="w-4 h-4" />
        <AnimatePresence>
          {unreadCount > 0 && (
            <motion.span
              key="badge"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute top-0.5 right-0.5 min-w-[16px] h-4 bg-primary text-[9px] font-black text-white rounded-full flex items-center justify-center px-0.5"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 mt-1 w-80 bg-card border border-border rounded-xl shadow-2xl z-50 overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-3.5 h-3.5 text-primary" />
                <span className="text-xs font-black uppercase tracking-widest italic">Notifications</span>
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-primary/20 text-primary text-[10px] font-black">{unreadCount}</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1 font-bold uppercase tracking-wide transition-colors"
                    title="Mark all as read"
                  >
                    <CheckCheck className="w-3 h-3" />
                    All read
                  </button>
                )}
                <button onClick={() => setIsOpen(false)} className="text-muted-foreground hover:text-foreground transition-colors">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* List */}
            <div className="max-h-[380px] overflow-y-auto custom-scrollbar">
              {loading ? (
                <div className="p-8 text-center">
                  <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
                </div>
              ) : notifications.length === 0 ? (
                <div className="p-10 text-center opacity-30">
                  <Bell className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-xs font-bold uppercase tracking-widest">No notifications yet</p>
                </div>
              ) : (
                notifications.map(n => {
                  const meta = TYPE_META[n.type] || TYPE_META['system'];
                  const Icon = meta.icon;
                  return (
                    <div
                      key={n._id}
                      onClick={() => handleNotificationClick(n)}
                      className={cn(
                        'flex items-start gap-3 px-4 py-3 border-b border-border/50 last:border-0 cursor-pointer transition-colors hover:bg-white/5',
                        !n.read && 'bg-primary/5'
                      )}
                    >
                      <div className={cn('w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5', `bg-${meta.color.replace('text-', '')}/10`)}>
                        <Icon className={cn('w-3.5 h-3.5', meta.color)} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start gap-2">
                          <p className="text-xs font-black text-foreground leading-tight">{n.title}</p>
                          {!n.read && <div className="w-1.5 h-1.5 rounded-full bg-primary shrink-0 mt-1" />}
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{n.message}</p>
                        <p className="text-[9px] text-muted-foreground/60 mt-1 uppercase tracking-wider font-bold">
                          {formatRelativeTime(n.createdAt)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

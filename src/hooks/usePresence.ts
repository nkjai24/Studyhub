import { useEffect } from 'react';
import { getSocket } from '@/lib/socket-client';
import { useAuthStore } from '@/stores/useAuthStore';
import { usePresenceStore } from '@/store/usePresenceStore';

export function usePresence() {
  const { user } = useAuthStore();
  const { updateStatus, bulkUpdateStatuses } = usePresenceStore();
  const socket = getSocket();

  useEffect(() => {
    if (!user) return;

    // Signal initial online status
    socket.emit('user-online', {
      userId: user.id || user._id,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      status: 'online'
    });

    const handleStatusChange = (data: { userId: string; status: any }) => {
      updateStatus(data.userId, data.status);
    };

    const handleOnlineList = (userIds: string[]) => {
      const statuses: Record<string, any> = {};
      userIds.forEach(id => {
        statuses[id] = 'online';
      });
      bulkUpdateStatuses(statuses);
    };

    socket.on('user-status-change', handleStatusChange);
    socket.on('online-users-list', handleOnlineList);

    // Idle detection
    let idleTimeout: NodeJS.Timeout;
    const resetIdle = () => {
      socket.emit('update-status', { userId: user.id || user._id, status: 'online' });
      clearTimeout(idleTimeout);
      idleTimeout = setTimeout(() => {
        socket.emit('update-status', { userId: user.id || user._id, status: 'idle' });
      }, 300000); // 5 minutes
    };

    window.addEventListener('mousemove', resetIdle);
    window.addEventListener('keydown', resetIdle);

    return () => {
      socket.off('user-status-change', handleStatusChange);
      socket.off('online-users-list', handleOnlineList);
      window.removeEventListener('mousemove', resetIdle);
      window.removeEventListener('keydown', resetIdle);
    };
  }, [user, socket, updateStatus, bulkUpdateStatuses]);
}

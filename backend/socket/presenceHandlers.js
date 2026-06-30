const { onlineUsers, roomMembers } = require('./state');
const PomodoroSession = require('../models/PomodoroSession');

module.exports = (io, socket) => {
  const handleUserOnline = (data) => {
    const { userId, displayName, avatarUrl, status = 'online' } = data;
    if (!userId) return;

    socket.join(`user-${userId}`);

    onlineUsers.set(userId, {
      socketId: socket.id,
      displayName,
      avatarUrl,
      status
    });

    io.emit('user-status-change', { userId, status });
    io.emit('online-users-list', Array.from(onlineUsers.keys()));
  };

  const handleJoinRoom = async (data) => {
    const { roomId, userId } = data;
    if (!roomId || !userId) return;

    socket.join(roomId);

    if (!roomMembers.has(roomId)) {
      roomMembers.set(roomId, new Set());
    }
    roomMembers.get(roomId).add(userId);

    const session = await PomodoroSession.findOne({ roomId });
    if (session) {
      socket.emit('pomodoro-sync', session);
    }

    const list = Array.from(roomMembers.get(roomId)).map(id => {
      const info = onlineUsers.get(id);
      return {
        userId: id,
        displayName: info?.displayName || 'Unknown',
        status: info ? info.status : 'offline'
      };
    });

    io.to(roomId).emit('room-members-updated', list);
  };

  const handleStatusUpdate = (data) => {
    const { userId, status } = data;
    if (onlineUsers.has(userId)) {
      const info = onlineUsers.get(userId);
      info.status = status;
      onlineUsers.set(userId, info);
      io.emit('user-status-change', { userId, status });
    }
  };

  socket.on('user-online', handleUserOnline);
  socket.on('join-room', handleJoinRoom);
  socket.on('update-status', handleStatusUpdate);

  socket.on('disconnect', () => {
    let disconnectedUserId = null;
    for (const [uId, info] of onlineUsers.entries()) {
      if (info.socketId === socket.id) {
        disconnectedUserId = uId;
        break;
      }
    }

    if (disconnectedUserId) {
      onlineUsers.delete(disconnectedUserId);
      io.emit('user-status-change', { userId: disconnectedUserId, status: 'offline' });

      roomMembers.forEach((members, rId) => {
        if (members.has(disconnectedUserId)) {
          members.delete(disconnectedUserId);
          const list = Array.from(members).map(id => ({
            userId: id,
            displayName: onlineUsers.get(id)?.displayName || 'Unknown',
            status: onlineUsers.has(id) ? onlineUsers.get(id).status : 'offline'
          }));
          io.to(rId).emit('room-members-updated', list);
        }
      });
    }
  });
};

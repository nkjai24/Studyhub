const Note = require('../models/Note');

module.exports = (io, socket) => {
  const handleNoteUpdate = async (data) => {
    try {
      const { roomId, content, title, senderId, senderName } = data;
      if (!roomId) return;

      // Broadcast note content to room (debounced 500ms on client side, last-write-wins)
      socket.to(roomId).emit('note:updated', {
        roomId,
        content,
        title,
        updatedBy: senderId,
        updatedByName: senderName,
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      console.error('[Note Socket Error]', err);
    }
  };

  const handleNoteJoin = (data) => {
    const { roomId, user } = data;
    if (!roomId) return;
    socket.join(`note-${roomId}`);
    socket.to(`note-${roomId}`).emit('note:collaborator-joined', { user, socketId: socket.id });
  };

  const handleNoteLeave = (data) => {
    const { roomId, user } = data;
    if (!roomId) return;
    socket.leave(`note-${roomId}`);
    socket.to(`note-${roomId}`).emit('note:collaborator-left', { user, socketId: socket.id });
  };

  socket.on('note:update', handleNoteUpdate);
  socket.on('note:join', handleNoteJoin);
  socket.on('note:leave', handleNoteLeave);
};

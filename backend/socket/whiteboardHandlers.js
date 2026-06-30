const WhiteboardSticky = require('../models/WhiteboardSticky');

module.exports = (io, socket) => {
  socket.on('whiteboard-draw', (data) => {
    const { roomId, userId, drawData } = data;
    socket.to(roomId).emit('whiteboard-draw-sync', { userId, drawData });
  });

  socket.on('whiteboard-clear', (roomId) => {
    socket.to(roomId).emit('whiteboard-clear-sync');
  });

  socket.on('sticky-update', async (data) => {
    const { roomId, sticky } = data;
    // Broadcast real-time change
    socket.to(roomId).emit('sticky-update-sync', sticky);
    
    // Persist to DB (throttled/debounced on frontend usually, but we handle it here too)
    try {
      if (sticky._id) {
        await WhiteboardSticky.findByIdAndUpdate(sticky._id, sticky);
      }
    } catch (err) {
      console.error('[Socket] sticky-update error:', err);
    }
  });

  socket.on('sticky-create', async (data) => {
    const { roomId, sticky } = data;
    try {
      const newSticky = new WhiteboardSticky({ ...sticky, roomId });
      await newSticky.save();
      io.to(roomId).emit('sticky-created-sync', newSticky);
    } catch (err) {
      console.error('[Socket] sticky-create error:', err);
    }
  });

  socket.on('sticky-delete', async (data) => {
    const { roomId, stickyId } = data;
    try {
      await WhiteboardSticky.findByIdAndDelete(stickyId);
      io.to(roomId).emit('sticky-deleted-sync', stickyId);
    } catch (err) {
      console.error('[Socket] sticky-delete error:', err);
    }
  });
};

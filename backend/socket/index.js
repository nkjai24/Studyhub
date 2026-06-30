const chatHandlers = require('./chatHandlers');
const whiteboardHandlers = require('./whiteboardHandlers');
const pomodoroHandlers = require('./pomodoroHandlers');
const meetingHandlers = require('./meetingHandlers');
const presenceHandlers = require('./presenceHandlers');
const notificationHandlers = require('./notificationHandlers');
const noteHandlers = require('./noteHandlers');

let ioInstance = null;

const initSocket = (io) => {
  ioInstance = io;

  io.on('connection', (socket) => {
    console.log(`[Socket] New connection: ${socket.id}`);

    // Initialize modular handlers
    chatHandlers(io, socket);
    whiteboardHandlers(io, socket);
    pomodoroHandlers(io, socket);
    meetingHandlers(io, socket);
    presenceHandlers(io, socket);
    notificationHandlers(io, socket);
    noteHandlers(io, socket);

    socket.on('error', (err) => {
      console.error(`[Socket] Error on socket ${socket.id}:`, err);
    });

    socket.on('disconnect', () => {
      console.log(`[Socket] Disconnected: ${socket.id}`);
    });
  });
};

const getIo = () => {
  if (!ioInstance) {
    throw new Error('Socket.io not initialized');
  }

  return ioInstance;
};

module.exports = {
  initSocket,
  getIo
};
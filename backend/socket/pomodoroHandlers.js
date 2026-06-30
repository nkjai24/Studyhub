const PomodoroSession = require('../models/PomodoroSession');
const { pomodoroIntervals } = require('./state');

module.exports = (io, socket) => {
  const startTimer = (roomId) => {
    if (pomodoroIntervals.has(roomId)) {
      clearInterval(pomodoroIntervals.get(roomId));
    }

    const interval = setInterval(async () => {
      try {
        const current = await PomodoroSession.findOne({ roomId });
        if (current && current.isRunning && current.remainingTime > 0) {
          current.remainingTime -= 1;
          await current.save();
          io.to(roomId).emit('pomodoro-sync', current);

          if (current.remainingTime === 0) {
            clearInterval(interval);
            current.isRunning = false;
            await current.save();
            io.to(roomId).emit('pomodoro-complete', current);
          }
        } else {
          clearInterval(interval);
          pomodoroIntervals.delete(roomId);
        }
      } catch (err) {
        console.error('[Socket] Pomodoro interval error:', err);
      }
    }, 1000);

    pomodoroIntervals.set(roomId, interval);
  };

  const handleStart = async (data) => {
    const { roomId, userId, mode, duration } = data;
    const session = await PomodoroSession.findOneAndUpdate(
      { roomId }, 
      { mode, duration, remainingTime: duration, isRunning: true, startedBy: userId, startedAt: new Date() },
      { new: true, upsert: true }
    );
    startTimer(roomId);
    io.to(roomId).emit('pomodoro-sync', session);
  };

  const handlePause = async (data) => {
    const { roomId } = data;
    const session = await PomodoroSession.findOneAndUpdate({ roomId }, { isRunning: false }, { new: true });
    if (pomodoroIntervals.has(roomId)) {
      clearInterval(pomodoroIntervals.get(roomId));
    }
    io.to(roomId).emit('pomodoro-sync', session);
  };

  const handleReset = async (data) => {
    const { roomId, mode, duration } = data;
    const session = await PomodoroSession.findOneAndUpdate(
      { roomId }, 
      { mode, duration, remainingTime: duration, isRunning: false }, 
      { new: true, upsert: true }
    );
    if (pomodoroIntervals.has(roomId)) {
      clearInterval(pomodoroIntervals.get(roomId));
    }
    io.to(roomId).emit('pomodoro-sync', session);
  };

  socket.on('pomodoro-start', handleStart);
  socket.on('pomodoro-pause', handlePause);
  socket.on('pomodoro-reset', handleReset);
};

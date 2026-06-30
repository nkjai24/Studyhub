const mongoose = require('mongoose');

const pomodoroSessionSchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  mode: {
    type: String,
    enum: ['study', 'short-break', 'long-break'],
    default: 'study'
  },
  duration: { type: Number, default: 25 * 60 },
  remainingTime: { type: Number, default: 25 * 60 },
  isRunning: { type: Boolean, default: false },
  startedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  startedAt: { type: Date }
});

module.exports = mongoose.model('PomodoroSession', pomodoroSessionSchema);

const mongoose = require('mongoose');

const mediaSessionSchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  participants: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    socketId: String,
    displayName: String,
    isMuted: { type: Boolean, default: false },
    isCameraOff: { type: Boolean, default: false },
    isSharing: { type: Boolean, default: false },
    joinedAt: { type: Date, default: Date.now }
  }],
  type: {
    type: String,
    enum: ['voice', 'video'],
    default: 'video'
  },
  isActive: { type: Boolean, default: true }
});

module.exports = mongoose.model('MediaSession', mediaSessionSchema);

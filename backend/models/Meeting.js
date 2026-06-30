const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const meetingSchema = new mongoose.Schema({
  meetingName: {
    type: String,
    required: true,
    trim: true
  },
  meetingCode: {
    type: String,
    unique: true,
    required: true,
    uppercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  hostId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  roomId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
    default: null
  },
  status: {
    type: String,
    enum: ['waiting', 'active', 'locked', 'ended', 'expired'],
    default: 'waiting'
  },
  waitingRoomEnabled: {
    type: Boolean,
    default: true
  },
  chatDisabled: {
    type: Boolean,
    default: false
  },
  screenShareDisabled: {
    type: Boolean,
    default: false
  },
  fileUploadsDisabled: {
    type: Boolean,
    default: false
  },
  maxParticipants: {
    type: Number,
    default: 50
  },
  hostSessionId: {
    type: String,
    default: null
  },
  peakParticipants: {
    type: Number,
    default: 0
  },
  totalJoins: {
    type: Number,
    default: 0
  },
  duration: {
    type: Number, // In minutes
    default: 0
  },
  participants: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    displayName: String,
    role: { type: String, enum: ['host', 'participant'], default: 'participant' },
    joinedAt: { type: Date, default: Date.now },
    isMuted: { type: Boolean, default: false },
    isCameraOff: { type: Boolean, default: false },
    handRaised: { type: Boolean, default: false }
  }],
  waitingRoomUsers: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    displayName: String,
    requestedAt: { type: Date, default: Date.now }
  }],
  logs: [{
    type: { type: String },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    displayName: String,
    timestamp: { type: Date, default: Date.now }
  }],
  active: {
    type: Boolean,
    default: true
  },
  lastActivityAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

meetingSchema.pre('save', async function() {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

meetingSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

meetingSchema.index({ meetingName: 'text', meetingCode: 'text' });

module.exports = mongoose.model('Meeting', meetingSchema);

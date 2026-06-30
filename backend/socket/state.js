// Global socket state
const onlineUsers = new Map(); // userId -> { socketId, displayName, avatarUrl, status }
const roomMembers = new Map(); // roomId -> Set(userId)
const voiceParticipants = new Map(); // roomId -> Map(userId -> { socketId, displayName, isMuted })
const videoParticipants = new Map(); // roomId -> Map(userId -> { socketId, displayName, isMuted, isCameraOff, isSharing })
const pomodoroIntervals = new Map(); // roomId -> intervalId

module.exports = {
  onlineUsers,
  roomMembers,
  voiceParticipants,
  videoParticipants,
  pomodoroIntervals
};

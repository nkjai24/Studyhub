const Meeting = require('../models/Meeting');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const { videoParticipants, onlineUsers } = require('./state');
const { awardXP } = require('../utils/gamification');
const { logUserActivity } = require('../utils/activity');

const heartbeats = new Map();
const hostDisconnectTimers = new Map();

module.exports = (io, socket) => {

  // Request to Join / Waiting Room
  socket.on('meeting:request-join', async (data) => {
    try {
      const { meetingCode, userId, password, displayName } = data;
      const code = meetingCode.toUpperCase();
      const meeting = await Meeting.findOne({ meetingCode: code, active: true });

      if (!meeting) {
        return socket.emit('meeting:error', { message: 'Meeting not found or inactive' });
      }

      if (meeting.status === 'locked') {
        return socket.emit('meeting:error', { message: 'Meeting is locked by host' });
      }

      const isMatch = await meeting.comparePassword(password);
      if (!isMatch) {
        return socket.emit('meeting:error', { message: 'Incorrect password' });
      }

      // If waiting room is disabled OR user is host, approve immediately
      if (!meeting.waitingRoomEnabled || String(meeting.hostId) === String(userId)) {
        if (String(meeting.hostId) === String(userId) && hostDisconnectTimers.has(code)) {
          clearTimeout(hostDisconnectTimers.get(code));
          hostDisconnectTimers.delete(code);
        }
        return socket.emit('meeting:approved', { meetingCode: code });
      }

      // Add to waiting room in DB
      const exists = meeting.waitingRoomUsers.find(u => String(u.userId) === String(userId));
      if (!exists) {
        meeting.waitingRoomUsers.push({ userId, displayName });
        meeting.logs.push({ type: 'request_join', userId, displayName });
        await meeting.save();
      }

      // Notify Host
      const hostInfo = onlineUsers.get(String(meeting.hostId));
      if (hostInfo) {
        io.to(hostInfo.socketId).emit('meeting:approval-request', {
          userId,
          displayName,
          meetingCode: code
        });
      }
      socket.emit('meeting:waiting', { message: 'Waiting for host approval...' });
    } catch (err) {
      socket.emit('meeting:error', { message: err.message });
    }
  });

  // Host Approves User
  socket.on('meeting:approve-user', async (data) => {
    try {
      const { meetingCode, userId } = data;
      const code = meetingCode.toUpperCase();
      const meeting = await Meeting.findOne({ meetingCode: code });

      if (meeting) {
        const waiter = meeting.waitingRoomUsers.find(u => String(u.userId) === String(userId));
        const displayName = waiter ? waiter.displayName : 'Scholar';

        meeting.waitingRoomUsers = meeting.waitingRoomUsers.filter(u => String(u.userId) !== String(userId));

        const pExists = meeting.participants.find(p => String(p.userId) === String(userId));
        if (!pExists) {
          meeting.participants.push({ userId, displayName, role: 'participant' });
        }

        meeting.logs.push({ type: 'approve', userId, displayName });
        await meeting.save();

        const userInfo = onlineUsers.get(String(userId));
        if (userInfo) {
          io.to(userInfo.socketId).emit('meeting:approved', { meetingCode: code });
        }
      }
    } catch (err) {
      console.error('[Socket] approve-user error:', err);
    }
  });

  // Host Rejects User
  socket.on('meeting:reject-user', async (data) => {
    try {
      const { meetingCode, userId } = data;
      const code = meetingCode.toUpperCase();
      const meeting = await Meeting.findOne({ meetingCode: code });

      if (meeting) {
        const waiter = meeting.waitingRoomUsers.find(u => String(u.userId) === String(userId));
        const displayName = waiter ? waiter.displayName : 'User';

        meeting.waitingRoomUsers = meeting.waitingRoomUsers.filter(u => String(u.userId) !== String(userId));
        meeting.logs.push({ type: 'reject', userId, displayName });
        await meeting.save();

        const userInfo = onlineUsers.get(String(userId));
        if (userInfo) {
          io.to(userInfo.socketId).emit('meeting:rejected', { message: 'Your request to join was rejected' });
        }
      }
    } catch (err) {
      console.error('[Socket] reject-user error:', err);
    }
  });

  // Core WebRTC Join Meeting & Attendance Tracking
  socket.on('join-video-meeting', async (data) => {
    const { meetingCode, userId, displayName } = data;
    const code = meetingCode.toUpperCase();

    const meeting = await Meeting.findOne({ meetingCode: code, active: true });
    if (!meeting) return socket.emit('meeting:error', { message: 'Meeting not found' });

    const isHost = String(meeting.hostId) === String(userId);
    const role = isHost ? 'host' : 'participant';

    socket.join(`meeting-${code}`);

    if (!videoParticipants.has(code)) {
      videoParticipants.set(code, new Map());
    }

    videoParticipants.get(code).set(userId, {
      socketId: socket.id,
      displayName,
      role,
      isMuted: false,
      isCameraOff: false,
      isSharing: false,
      handRaised: false
    });

    const list = Array.from(videoParticipants.get(code).entries()).map(([uId, i]) => ({
      userId: uId,
      ...i
    }));

    io.to(`meeting-${code}`).emit('meeting:participants-updated', list);
    socket.to(`meeting-${code}`).emit('meeting:user-joined', { userId, displayName, role });

    meeting.logs.push({ type: 'join', userId, displayName });
    meeting.lastActivityAt = new Date();
    meeting.totalJoins += 1;

    const currentCount = videoParticipants.get(code).size;
    if (currentCount > meeting.peakParticipants) {
      meeting.peakParticipants = currentCount;
    }

    const pExists = meeting.participants.find(p => String(p.userId) === String(userId));
    if (!pExists) {
      meeting.participants.push({ userId, displayName, role });
    }
    await meeting.save();

    // Create Attendance Record in separate collection
    try {
      const attendance = new Attendance({
        meetingCode: code,
        meetingId: meeting._id,
        userId,
        displayName,
        role,
        joinedAt: new Date()
      });
      await attendance.save();
      socket.attendanceId = attendance._id;
    } catch (attErr) {
      console.error('[Attendance Creation Error]', attErr);
    }

    // Award XP (15 XP for joining meeting)
    const alreadyAwarded = meeting.logs.some(l => l.type === 'meeting_xp_awarded' && String(l.userId) === String(userId));
    if (!alreadyAwarded) {
      meeting.logs.push({ type: 'meeting_xp_awarded', userId, displayName });
      await meeting.save();

      setImmediate(async () => {
        try {
          const xpResult = await awardXP(userId, 15, 'Meeting Joined');
          const updatedUser = await User.findByIdAndUpdate(userId, { $inc: { meetingsAttended: 1 } }, { new: true });
          logUserActivity(userId, `Joined meeting: ${code}`).catch(() => {});

          if (xpResult) {
            socket.emit('xp:gained', {
              amount: 15,
              reason: 'Meeting Joined',
              xp: updatedUser?.xp ?? xpResult.xp,
              level: xpResult.level,
              meetingsAttended: updatedUser?.meetingsAttended ?? 0
            });
          }
        } catch (e) { /* skip */ }
      });
    }

    heartbeats.set(socket.id, Date.now());
  });

  socket.on('meeting:heartbeat', () => {
    heartbeats.set(socket.id, Date.now());
  });

  socket.on('webrtc:signal', (data) => {
    const { targetId, signal, callerId, meetingCode } = data;
    const code = meetingCode.toUpperCase();
    const participants = videoParticipants.get(code);

    if (participants && participants.has(targetId)) {
      io.to(participants.get(targetId).socketId).emit('webrtc:signal', { signal, callerId });
    }
  });

  // Active Speaking Detection Broadcast
  socket.on('meeting:speaking', (data) => {
    const { meetingCode, userId, isSpeaking } = data;
    const code = meetingCode.toUpperCase();
    io.to(`meeting-${code}`).emit('meeting:speaking-changed', { userId, isSpeaking });
  });

  // Raise Hand System
  socket.on('meeting:toggle-hand', (data) => {
    const { meetingCode, userId, handRaised } = data;
    const code = meetingCode.toUpperCase();
    const participants = videoParticipants.get(code);
    if (participants && participants.has(userId)) {
      const p = participants.get(userId);
      p.handRaised = handRaised;
      participants.set(userId, p);

      const list = Array.from(participants.entries()).map(([uId, i]) => ({ userId: uId, ...i }));
      io.to(`meeting-${code}`).emit('meeting:participants-updated', list);
    }
  });

  // Host Controls: Mute User & Mute All
  socket.on('meeting:mute-user', (data) => {
    const { meetingCode, targetUserId } = data;
    const code = meetingCode.toUpperCase();
    const participants = videoParticipants.get(code);
    if (participants && participants.has(targetUserId)) {
      const targetSocket = participants.get(targetUserId).socketId;
      io.to(targetSocket).emit('meeting:force-muted');
    }
  });

  socket.on('meeting:mute-all', (data) => {
    const { meetingCode } = data;
    const code = meetingCode.toUpperCase();
    io.to(`meeting-${code}`).emit('meeting:force-muted');
  });

  // Host Controls: Remove/Kick User
  socket.on('meeting:kick-user', async (data) => {
    const { meetingCode, targetUserId } = data;
    const code = meetingCode.toUpperCase();
    const participants = videoParticipants.get(code);

    if (participants && participants.has(targetUserId)) {
      const targetSocket = participants.get(targetUserId).socketId;
      io.to(targetSocket).emit('meeting:kicked', { message: 'You were removed by the host' });
      await handleUserLeft(code, targetUserId, targetSocket);
    }
  });

  // Host Controls: Transfer Host
  socket.on('meeting:transfer-host', async (data) => {
    const { meetingCode, newHostId } = data;
    const code = meetingCode.toUpperCase();
    const meeting = await Meeting.findOne({ meetingCode: code, active: true });
    if (meeting) {
      meeting.hostId = newHostId;
      await meeting.save();

      const participants = videoParticipants.get(code);
      if (participants) {
        participants.forEach((val, key) => {
          val.role = (String(key) === String(newHostId)) ? 'host' : 'participant';
        });
        const list = Array.from(participants.entries()).map(([uId, i]) => ({ userId: uId, ...i }));
        io.to(`meeting-${code}`).emit('meeting:participants-updated', list);
      }
      io.to(`meeting-${code}`).emit('meeting:host-transferred', { newHostId });
    }
  });

  // Host Controls: Toggle Waiting Room & Meeting Features (Chat, Screen Share, File Uploads)
  socket.on('meeting:toggle-feature', async (data) => {
    const { meetingCode, feature, enabled } = data;
    const code = meetingCode.toUpperCase();
    const update = {};
    if (feature === 'waitingRoom') update.waitingRoomEnabled = enabled;
    if (feature === 'chat') update.chatDisabled = !enabled;
    if (feature === 'screenShare') update.screenShareDisabled = !enabled;
    if (feature === 'fileUploads') update.fileUploadsDisabled = !enabled;

    await Meeting.findOneAndUpdate({ meetingCode: code }, { $set: update });
    io.to(`meeting-${code}`).emit('meeting:feature-updated', { feature, enabled });
  });

  // User Left Helper & Attendance Completion
  const handleUserLeft = async (meetingCode, userId, socketIdOverride) => {
    const code = meetingCode.toUpperCase();
    const participants = videoParticipants.get(code);
    if (!participants) return;

    const pData = participants.get(userId);
    if (!pData) return;

    participants.delete(userId);
    heartbeats.delete(socketIdOverride || socket.id);
    const list = Array.from(participants.entries()).map(([uId, i]) => ({ userId: uId, ...i }));
    io.to(`meeting-${code}`).emit('meeting:participants-updated', list);

    // Update Attendance record in collection
    try {
      const attId = socketIdOverride ? null : socket.attendanceId;
      const query = attId ? { _id: attId } : { meetingCode: code, userId, leftAt: null };
      const attendance = await Attendance.findOne(query).sort({ createdAt: -1 });
      if (attendance) {
        attendance.leftAt = new Date();
        attendance.durationSeconds = Math.round((attendance.leftAt.getTime() - attendance.joinedAt.getTime()) / 1000);
        await attendance.save();
      }
    } catch (attErr) {
      console.error('[Attendance Leave Update Error]', attErr);
    }

    const meeting = await Meeting.findOne({ meetingCode: code, active: true });
    if (meeting) {
      meeting.logs.push({ type: 'leave', userId, displayName: pData.displayName });
      meeting.participants = meeting.participants.filter(p => String(p.userId) !== String(userId));

      if (String(meeting.hostId) === String(userId)) {
        if (participants.size > 0) {
          const nextHostId = participants.keys().next().value;
          meeting.hostId = nextHostId;
          io.to(`meeting-${code}`).emit('meeting:host-transferred', { newHostId: nextHostId });
        } else {
          const timerId = setTimeout(async () => {
            const m = await Meeting.findOne({ meetingCode: code, active: true });
            if (m && m.participants.length === 0) {
              m.active = false;
              m.status = 'expired';
              await m.save();
              io.to(`meeting-${code}`).emit('meeting:ended');
              io.socketsLeave(`meeting-${code}`);
            }
            hostDisconnectTimers.delete(code);
          }, 60000);
          hostDisconnectTimers.set(code, timerId);
          meeting.status = 'waiting';
        }
      }
      meeting.lastActivityAt = new Date();
      await meeting.save();
    }
  };

  socket.on('meeting:user-left', async ({ meetingCode, userId }) => {
    await handleUserLeft(meetingCode, userId);
  });

  socket.on('meeting:send-chat', (data) => {
    const { meetingCode, message } = data;
    if (!meetingCode || !message) return;
    const code = meetingCode.toUpperCase();
    socket.to(`meeting-${code}`).emit('meeting:receive-chat', message);
  });

  socket.on('meeting:toggle-mute', (data) => {
    const { meetingCode, userId, isMuted } = data;
    const code = meetingCode.toUpperCase();
    const participants = videoParticipants.get(code);
    if (participants && participants.has(userId)) {
      const p = participants.get(userId);
      p.isMuted = isMuted;
      participants.set(userId, p);
      const list = Array.from(participants.entries()).map(([uId, i]) => ({ userId: uId, ...i }));
      io.to(`meeting-${code}`).emit('meeting:participants-updated', list);
    }
  });

  socket.on('meeting:toggle-camera', (data) => {
    const { meetingCode, userId, isCameraOff } = data;
    const code = meetingCode.toUpperCase();
    const participants = videoParticipants.get(code);
    if (participants && participants.has(userId)) {
      const p = participants.get(userId);
      p.isCameraOff = isCameraOff;
      participants.set(userId, p);
      const list = Array.from(participants.entries()).map(([uId, i]) => ({ userId: uId, ...i }));
      io.to(`meeting-${code}`).emit('meeting:participants-updated', list);
    }
  });

  socket.on('meeting:toggle-share', (data) => {
    const { meetingCode, userId, isSharing } = data;
    const code = meetingCode.toUpperCase();
    const participants = videoParticipants.get(code);
    if (participants && participants.has(userId)) {
      const p = participants.get(userId);
      p.isSharing = isSharing;
      participants.set(userId, p);
      const list = Array.from(participants.entries()).map(([uId, i]) => ({ userId: uId, ...i }));
      io.to(`meeting-${code}`).emit('meeting:participants-updated', list);
    }
  });

  socket.on('disconnect', async () => {
    for (const [code, participants] of videoParticipants.entries()) {
      for (const [userId, pData] of participants.entries()) {
        if (pData.socketId === socket.id) {
          console.log(`[Socket] Clean up disconnected user ${userId} from meeting ${code}`);
          await handleUserLeft(code, userId);
        }
      }
    }
  });

  socket.on('meeting:lock', async ({ meetingCode, locked }) => {
    const code = meetingCode.toUpperCase();
    await Meeting.findOneAndUpdate({ meetingCode: code }, { status: locked ? 'locked' : 'active' });
    io.to(`meeting-${code}`).emit('meeting:lock-status', { locked });
  });

  socket.on('meeting:end', async ({ meetingCode }) => {
    const code = meetingCode.toUpperCase();
    const meeting = await Meeting.findOneAndUpdate({ meetingCode: code }, { active: false, status: 'ended' }, { new: true });
    
    // Finalize open attendances
    try {
      const now = new Date();
      const openAttendances = await Attendance.find({ meetingCode: code, leftAt: null });
      for (const att of openAttendances) {
        att.leftAt = now;
        att.durationSeconds = Math.round((now.getTime() - att.joinedAt.getTime()) / 1000);
        await att.save();
      }
    } catch (e) { /* skip */ }

    io.to(`meeting-${code}`).emit('meeting:ended');
    io.socketsLeave(`meeting-${code}`);
  });
};

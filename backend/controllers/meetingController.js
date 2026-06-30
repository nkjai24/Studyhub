const Meeting = require('../models/Meeting');
const mongoose = require('mongoose');

const RESERVED_CODES = ['ADMIN', 'LOGIN', 'AUTH', 'API', 'ROOT', 'SETTINGS'];

exports.createMeeting = async (req, res) => {
  console.log("Meeting create request received");
  try {
    let { meetingName, meetingCode, password, maxParticipants, roomId } = req.body;
    const userId = req.user.id;
    
    if (!meetingName || !meetingCode || !password) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }

    meetingCode = meetingCode.trim().toUpperCase();

    // Check for existing active meeting
    const existing = await Meeting.findOne({ meetingCode, active: true });
    if (existing) {
      // If meeting is empty, auto-deactivate it and proceed
      if (existing.participants.length === 0) {
        existing.active = false;
        existing.status = 'expired';
        await existing.save();
      } else {
        return res.status(409).json({ 
          success: false, 
          message: 'Meeting code already in use',
          existingMeeting: {
            code: existing.meetingCode,
            name: existing.meetingName,
            participantCount: existing.participants.length,
            startedAt: existing.createdAt
          }
        });
      }
    }

    // Check if host already has an active meeting in this room
    if (roomId) {
      const activeInRoom = await Meeting.findOne({ roomId, hostId: userId, active: true });
      if (activeInRoom) {
        if (activeInRoom.participants.length === 0) {
          activeInRoom.active = false;
          activeInRoom.status = 'expired';
          await activeInRoom.save();
        } else {
          return res.status(409).json({ 
            success: false, 
            message: 'You already have an active meeting in this room',
            existingMeeting: {
              code: activeInRoom.meetingCode,
              name: activeInRoom.meetingName,
              participantCount: activeInRoom.participants.length,
              startedAt: activeInRoom.createdAt
            }
          });
        }
      }
    }

    // Preserve plaintext password for response
    const originalPassword = password;

    const meeting = new Meeting({
      meetingName,
      meetingCode,
      password,
      hostId: userId,
      roomId: roomId || null,
      maxParticipants: maxParticipants || 50,
      participants: [{ userId, role: 'host', displayName: req.user.displayName }],
      status: 'active',
      lastActivityAt: new Date(),
      totalJoins: 1,
      peakParticipants: 1
    });

    await meeting.save();
    // Convert to plain object and re‑inject plaintext password for UI
    const meetingObj = meeting.toObject();
    meetingObj.password = originalPassword;
    res.status(201).json({ success: true, data: meetingObj });
  } catch (err) {
    console.error("[meetingController error]", err.stack);
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.endMeeting = async (req, res) => {
  try {
    const { code } = req.params;
    console.log('[END MEETING] Request by', req.user.id, 'for meeting code', code);
    const meeting = await Meeting.findOne({ meetingCode: code.toUpperCase(), active: true });
    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found' });
    }
    // Prevent double ending
    if (!meeting.active) {
      return res.status(400).json({ success: false, message: 'Meeting already ended' });
    }
    // Authorization: host or admin
    if (String(meeting.hostId) !== String(req.user.id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }
    // Update meeting state
    meeting.active = false;
    meeting.status = 'ended';
    meeting.endedAt = new Date();
    meeting.participants = [];
    meeting.lastActivityAt = new Date();
    await meeting.save();
    // Emit socket event using uppercase meeting code
    const { getIo } = require('../socket');
    const io = getIo();
    if (io) {
      console.log('[SOCKET] emitting meeting:ended to', `meeting-${meeting.meetingCode.toUpperCase()}`);
      io.to(`meeting-${meeting.meetingCode.toUpperCase()}`).emit('meeting:ended');
    }
    res.status(200).json({ success: true, message: 'Meeting terminated' });
  } catch (err) {
    console.error('[meetingController] endMeeting error', err.stack);
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getMeetingByCode = async (req, res) => {
  try {
    const code = req.params.code.toUpperCase();
    const meeting = await Meeting.findOne({ meetingCode: code, active: true })
      .populate('hostId', 'displayName avatarUrl')
      .populate('participants.userId', 'displayName avatarUrl');
    
    if (!meeting) return res.status(404).json({ success: false, message: 'Meeting not found' });
    
    const meetingData = meeting.toObject();
    delete meetingData.password; // Security
    
    res.status(200).json({ 
      success: true, 
      data: {
        ...meetingData,
        participantCount: meeting.participants.length
      } 
    });
  } catch (err) {
    console.error("[meetingController error]", err.stack);
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.verifyPassword = async (req, res) => {
  try {
    const { code, password } = req.body;
    const meeting = await Meeting.findOne({ meetingCode: code.toUpperCase(), active: true });
    
    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found' });
    }

    const isMatch = await meeting.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid meeting password' });
    }
    
    res.status(200).json({ success: true, message: 'Password verified' });
  } catch (err) {
    console.error("[meetingController error]", err.stack);
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.joinMeeting = async (req, res) => {
  try {
    const code = req.params.code.toUpperCase();
    const userId = req.user.id;
    
    const meeting = await Meeting.findOne({ meetingCode: code, active: true });
    if (!meeting) return res.status(404).json({ success: false, message: 'Meeting not found' });
    
    // Check participant limit
    if (meeting.participants.length >= meeting.maxParticipants) {
      return res.status(403).json({ success: false, message: 'Meeting is full' });
    }

    // Check if already in participants
    const isParticipant = meeting.participants.some(p => String(p.userId) === String(userId));
    if (isParticipant) return res.status(200).json({ success: true, data: meeting });

    // Host joins directly
    if (String(meeting.hostId) === String(userId)) {
      return res.status(200).json({ success: true, data: meeting });
    }

    // Check if in waiting room
    const inWaiting = meeting.waitingRoomUsers.some(u => String(u.userId) === String(userId));
    if (inWaiting) return res.status(202).json({ success: true, status: 'waiting', message: 'In waiting room' });

    res.status(202).json({ success: true, status: 'request_needed', message: 'Approval required' });
  } catch (err) {
    console.error("[meetingController error]", err.stack);
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getMeetingAnalytics = async (req, res) => {
  try {
    const code = req.params.code.toUpperCase();
    const meeting = await Meeting.findOne({ meetingCode: code });
    if (!meeting) return res.status(404).json({ success: false, message: 'Meeting not found' });

    const Attendance = require('../models/Attendance');
    const Message = require('../models/Message');
    const Resource = require('../models/Resource');

    // Attendance List from separate Attendance collection
    const attendanceRecords = await Attendance.find({ meetingCode: code }).sort({ joinedAt: 1 });

    // Calculate duration
    const startedAt = meeting.createdAt;
    const endedAt = meeting.updatedAt || new Date();
    const durationMinutes = Math.max(1, Math.round((endedAt.getTime() - startedAt.getTime()) / 60000));

    // Message and File counts associated with this meeting
    let messagesCount = 0;
    if (meeting.roomId && mongoose.Types.ObjectId.isValid(meeting.roomId)) {
      messagesCount = await Message.countDocuments({ roomId: meeting.roomId });
    } else if (mongoose.Types.ObjectId.isValid(code)) {
      messagesCount = await Message.countDocuments({ roomId: code });
    }

    const filesCount = await Resource.countDocuments({
      $or: [
        { roomId: code },
        ...(meeting.roomId ? [{ roomId: String(meeting.roomId) }] : [])
      ]
    });

    res.status(200).json({
      success: true,
      analytics: {
        meetingName: meeting.meetingName,
        meetingCode: meeting.meetingCode,
        status: meeting.status,
        startedAt,
        endedAt,
        durationMinutes,
        totalParticipants: meeting.peakParticipants || meeting.totalJoins || attendanceRecords.length,
        totalJoins: meeting.totalJoins,
        messagesSent: messagesCount,
        filesShared: filesCount,
        attendanceList: attendanceRecords
      }
    });
  } catch (err) {
    console.error("[meetingController getMeetingAnalytics error]", err);
    res.status(500).json({ success: false, message: err.message });
  }
};


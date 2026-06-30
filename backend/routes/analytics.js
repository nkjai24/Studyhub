const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const User = require('../models/User');
const Message = require('../models/Message');
const Room = require('../models/Room');
const Submission = require('../models/Submission');
const Resource = require('../models/Resource');
const Attendance = require('../models/Attendance');

// =============================
// USER ANALYTICS
// =============================

router.get('/user/:userId', auth, async (req, res) => {
  try {
    const targetId = req.params.userId;

    const user = await User.findById(targetId).select(
      'xp level displayName avatarUrl streak createdAt activities'
    );
    if (!user) return res.status(404).json({ message: 'User not found' });

    // XP history — last 7 days bucketed
    const now = new Date();
    const xpHistory = [];
    for (let i = 6; i >= 0; i--) {
      const dayStart = new Date(now);
      dayStart.setDate(dayStart.getDate() - i);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart);
      dayEnd.setHours(23, 59, 59, 999);

      // Count activities within this day
      const actCount = (user.activities || []).filter(a => {
        const actDate = new Date(a.createdAt || 0);
        return actDate >= dayStart && actDate <= dayEnd;
      }).length;

      xpHistory.push({
        date: dayStart.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        xp: actCount * 15 // approximate: each activity ~15 XP
      });
    }

    // Exam submissions
    const submissions = await Submission.find({ userId: targetId });
    const avgScore = submissions.length > 0
      ? parseFloat((submissions.reduce((s, sub) => s + (sub.score / (sub.totalPoints || 1)) * 100, 0) / submissions.length).toFixed(1))
      : 0;

    // Total messages sent
    const messageCount = await Message.countDocuments({ senderId: targetId });

    // Total files uploaded
    const fileCount = await Resource.countDocuments({ uploadedBy: targetId });

    // Attendance (meeting sessions)
    const attendanceCount = await Attendance.countDocuments({ userId: targetId });

    res.json({
      user: {
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        level: user.level,
        xp: user.xp,
        streak: user.streak || 0,
        memberSince: user.createdAt
      },
      stats: {
        totalExams: submissions.length,
        avgScore,
        messagesSent: messageCount,
        filesUploaded: fileCount,
        meetingsSessions: attendanceCount
      },
      xpHistory
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// =============================
// ROOM ANALYTICS
// =============================

router.get('/room/:roomId', auth, async (req, res) => {
  try {
    const { roomId } = req.params;

    // Guard: reject non-ObjectId values before Mongoose tries to cast
    if (!roomId.match(/^[a-f\d]{24}$/i)) {
      return res.status(400).json({
        message: `Invalid room ID format: "${roomId}". Room analytics require a MongoDB ObjectId, not a meeting code.`
      });
    }

    const room = await Room.findById(roomId).select('name members created_by createdAt');
    if (!room) return res.status(404).json({ message: 'Room not found' });

    // Messages per day — last 7 days
    const now = new Date();
    const messagesByDay = [];
    for (let i = 6; i >= 0; i--) {
      const dayStart = new Date(now);
      dayStart.setDate(dayStart.getDate() - i);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart);
      dayEnd.setHours(23, 59, 59, 999);

      const count = await Message.countDocuments({
        roomId,
        createdAt: { $gte: dayStart, $lte: dayEnd }
      });

      messagesByDay.push({
        date: dayStart.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        count
      });
    }

    // Total stats
    const totalMessages = await Message.countDocuments({ roomId });
    const resources = await Resource.find({ roomId }).select('type');

    // File type breakdown
    const fileTypeMap = {};
    for (const r of resources) {
      const ext = r.type || 'other';
      fileTypeMap[ext] = (fileTypeMap[ext] || 0) + 1;
    }
    const fileTypes = Object.entries(fileTypeMap).map(([type, count]) => ({ type, count }));

    res.json({
      room: {
        name: room.name,
        memberCount: (room.members || []).length,
        createdAt: room.createdAt
      },
      stats: {
        totalMessages,
        totalFiles: resources.length,
        memberCount: (room.members || []).length
      },
      messagesByDay,
      fileTypes
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// =============================
// GLOBAL / ADMIN ANALYTICS
// =============================

router.get('/global', auth, async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalRooms = await Room.countDocuments();
    const totalMessages = await Message.countDocuments();
    const totalFiles = await Resource.countDocuments();
    const totalExams = await Submission.countDocuments();

    // Top 5 users by XP
    const topUsers = await User.find()
      .sort({ xp: -1 })
      .limit(5)
      .select('displayName avatarUrl xp level');

    // Active rooms (most messages)
    const activeRoomPipeline = [
      { $group: { _id: '$roomId', messageCount: { $sum: 1 } } },
      { $sort: { messageCount: -1 } },
      { $limit: 5 }
    ];
    const activeRooms = await Message.aggregate(activeRoomPipeline);
    const roomIds = activeRooms.map(r => r._id).filter(Boolean);
    const roomDetails = await Room.find({ _id: { $in: roomIds } }).select('name');
    const roomMap = {};
    roomDetails.forEach(r => { roomMap[r._id.toString()] = r.name; });

    res.json({
      global: {
        totalUsers,
        totalRooms,
        totalMessages,
        totalFiles,
        totalExams
      },
      topUsers,
      activeRooms: activeRooms.map(r => ({
        roomId: r._id,
        roomName: roomMap[r._id] || r._id,
        messageCount: r.messageCount
      }))
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

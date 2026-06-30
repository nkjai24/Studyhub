/**
 * routes/search.js — Global Search API
 *
 * GET /api/search?q=...&filter=all|users|rooms|messages|files|notes|exams
 *
 * MongoDB indexes (added in models) ensure fast full-text + regex search.
 * All collections limited to 15 results per category.
 */
const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const User = require('../models/User');
const Room = require('../models/Room');
const Message = require('../models/Message');
const Resource = require('../models/Resource');
const Meeting = require('../models/Meeting');
const Note = require('../models/Note');
const Exam = require('../models/Exam');

router.get('/', auth, async (req, res) => {
  try {
    const { q, filter = 'all', date, userId, roomId, fileType } = req.query;

    const results = {
      users: [], rooms: [], messages: [], files: [],
      meetings: [], notes: [], exams: [],
      counts: { users: 0, rooms: 0, messages: 0, files: 0, meetings: 0, notes: 0, exams: 0 }
    };

    if (!q || q.trim().length < 1) return res.json(results);

    const searchStr = q.trim();
    const regex = new RegExp(searchStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); // safe regex
    const LIMIT = 15;

    // Date filter builder
    let dateFilter = {};
    if (date) {
      const now = new Date();
      if (date === 'today') {
        const s = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        dateFilter = { createdAt: { $gte: s } };
      } else if (date === 'week') {
        dateFilter = { createdAt: { $gte: new Date(now.getTime() - 7 * 86400000) } };
      } else if (date === 'month') {
        dateFilter = { createdAt: { $gte: new Date(now.getFullYear(), now.getMonth() - 1, now.getDate()) } };
      } else {
        const parsed = new Date(date);
        if (!isNaN(parsed.getTime())) dateFilter = { createdAt: { $gte: parsed } };
      }
    }

    const promises = [];

    // 1. Users — uses text index on displayName+bio
    if (filter === 'all' || filter === 'users') {
      promises.push(
        User.find({ $or: [{ displayName: regex }, { email: regex }, { bio: regex }] })
          .select('displayName email avatarUrl level xp bio')
          .limit(LIMIT)
          .lean()
          .then(r => { results.users = r; results.counts.users = r.length; })
      );
    }

    // 2. Rooms
    if (filter === 'all' || filter === 'rooms') {
      promises.push(
        Room.find({ name: regex })
          .populate('created_by', 'displayName')
          .limit(LIMIT)
          .lean()
          .then(r => { results.rooms = r; results.counts.rooms = r.length; })
      );
    }

    // 3. Messages
    if (filter === 'all' || filter === 'messages') {
      const msgQuery = { content: regex, ...dateFilter };
      if (userId) msgQuery.senderId = userId;
      if (roomId) msgQuery.roomId = roomId;
      promises.push(
        Message.find(msgQuery)
          .populate('senderId', 'displayName avatarUrl')
          .sort({ createdAt: -1 })
          .limit(LIMIT)
          .lean()
          .then(r => { results.messages = r; results.counts.messages = r.length; })
      );
    }

    // 4. Files / Resources
    if (filter === 'all' || filter === 'files') {
      const fileQuery = { name: regex, ...dateFilter };
      if (userId) fileQuery.uploadedBy = userId;
      if (roomId) fileQuery.roomId = roomId;
      if (fileType && fileType !== 'all') fileQuery.type = fileType;
      promises.push(
        Resource.find(fileQuery)
          .populate('uploadedBy', 'displayName avatarUrl')
          .sort({ createdAt: -1 })
          .limit(LIMIT)
          .lean()
          .then(r => { results.files = r; results.counts.files = r.length; })
      );
    }

    // 5. Meetings
    if (filter === 'all' || filter === 'meetings') {
      const meetingQuery = { $or: [{ meetingName: regex }, { meetingCode: regex }], ...dateFilter };
      if (userId) meetingQuery.hostId = userId;
      if (roomId) meetingQuery.roomId = roomId;
      promises.push(
        Meeting.find(meetingQuery)
          .populate('hostId', 'displayName avatarUrl')
          .sort({ createdAt: -1 })
          .limit(LIMIT)
          .lean()
          .then(r => { results.meetings = r; results.counts.meetings = r.length; })
      );
    }

    // 6. Notes — search content + title
    if (filter === 'all' || filter === 'notes') {
      promises.push(
        Note.find({ $or: [{ content: regex }, { title: regex }] })
          .select('roomId title content updatedAt')
          .sort({ updatedAt: -1 })
          .limit(LIMIT)
          .lean()
          .then(notes => {
            // Truncate content for preview
            const r = notes.map(n => ({
              ...n,
              preview: n.content ? n.content.substring(0, 150) + '…' : ''
            }));
            results.notes = r;
            results.counts.notes = r.length;
          })
      );
    }

    // 7. Exams — search title + tags
    if (filter === 'all' || filter === 'exams') {
      promises.push(
        Exam.find({ $or: [{ title: regex }, { tags: regex }], isActive: true, ...dateFilter })
          .populate('createdBy', 'displayName avatarUrl')
          .select('title description duration tags passingScore questions createdAt')
          .sort({ createdAt: -1 })
          .limit(LIMIT)
          .lean()
          .then(r => { results.exams = r; results.counts.exams = r.length; })
      );
    }

    await Promise.all(promises);

    // Total result count
    results.counts.total = Object.values(results.counts).reduce((a, b) => a + b, 0) - results.counts.total;

    res.json(results);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

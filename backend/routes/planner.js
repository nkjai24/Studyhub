/**
 * routes/planner.js — Study Planner API
 *
 * GET    /api/planner          - user's tasks (with filters)
 * POST   /api/planner          - create task
 * PUT    /api/planner/:id      - update/complete task
 * DELETE /api/planner/:id      - delete task
 * GET    /api/planner/stats    - due today, tomorrow, overdue counts + completion rate
 */
const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const StudyTask = require('../models/StudyTask');

// ─── GET /api/planner — list tasks ────────────────────────────────────────────
router.get('/', auth, async (req, res) => {
  try {
    const { status, priority, roomId, date } = req.query;
    const query = { userId: req.user._id };

    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (roomId) query.roomId = roomId;

    if (date === 'today') {
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const end = new Date(); end.setHours(23, 59, 59, 999);
      query.dueDate = { $gte: start, $lte: end };
    } else if (date === 'tomorrow') {
      const start = new Date(); start.setDate(start.getDate() + 1); start.setHours(0, 0, 0, 0);
      const end = new Date(start); end.setHours(23, 59, 59, 999);
      query.dueDate = { $gte: start, $lte: end };
    } else if (date === 'overdue') {
      const now = new Date();
      query.dueDate = { $lt: now };
      query.status = { $ne: 'done' };
    } else if (date === 'week') {
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const end = new Date(); end.setDate(end.getDate() + 7); end.setHours(23, 59, 59, 999);
      query.dueDate = { $gte: start, $lte: end };
    }

    const tasks = await StudyTask.find(query).sort({ dueDate: 1, priority: -1, createdAt: -1 });
    res.json({ success: true, tasks });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── GET /api/planner/stats ────────────────────────────────────────────────────
router.get('/stats', auth, async (req, res) => {
  try {
    const userId = req.user._id;
    const now = new Date();

    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);
    const tomorrowStart = new Date(); tomorrowStart.setDate(tomorrowStart.getDate() + 1); tomorrowStart.setHours(0, 0, 0, 0);
    const tomorrowEnd = new Date(tomorrowStart); tomorrowEnd.setHours(23, 59, 59, 999);

    const [total, done, dueToday, dueTomorrow, overdue] = await Promise.all([
      StudyTask.countDocuments({ userId }),
      StudyTask.countDocuments({ userId, status: 'done' }),
      StudyTask.countDocuments({ userId, dueDate: { $gte: todayStart, $lte: todayEnd }, status: { $ne: 'done' } }),
      StudyTask.countDocuments({ userId, dueDate: { $gte: tomorrowStart, $lte: tomorrowEnd }, status: { $ne: 'done' } }),
      StudyTask.countDocuments({ userId, dueDate: { $lt: now }, status: { $ne: 'done' } })
    ]);

    const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;

    // Subject breakdown
    const bySubject = await StudyTask.aggregate([
      { $match: { userId: req.user._id } },
      { $group: { _id: '$subject', count: { $sum: 1 }, done: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] } } } },
      { $sort: { count: -1 } },
      { $limit: 5 }
    ]);

    res.json({
      success: true,
      stats: {
        total, done, dueToday, dueTomorrow, overdue, completionRate,
        bySubject: bySubject.map(s => ({ subject: s._id || 'General', count: s.count, done: s.done }))
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── POST /api/planner — create task ─────────────────────────────────────────
router.post('/', auth, async (req, res) => {
  try {
    const { title, subject, description, dueDate, priority, estimatedMinutes, roomId } = req.body;
    if (!title?.trim()) return res.status(400).json({ success: false, message: 'Title is required' });

    const task = await StudyTask.create({
      userId: req.user._id,
      title: title.trim(),
      subject: subject || 'General',
      description: description || '',
      dueDate: dueDate ? new Date(dueDate) : null,
      priority: priority || 'medium',
      estimatedMinutes: estimatedMinutes || 30,
      roomId: roomId || null
    });

    res.status(201).json({ success: true, task });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── PUT /api/planner/:id — update task ───────────────────────────────────────
router.put('/:id', auth, async (req, res) => {
  try {
    const updates = { ...req.body };
    if (updates.status === 'done' && !updates.completedAt) {
      updates.completedAt = new Date();
    } else if (updates.status && updates.status !== 'done') {
      updates.completedAt = null;
    }
    if (updates.dueDate) updates.dueDate = new Date(updates.dueDate);

    const task = await StudyTask.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: updates },
      { new: true }
    );
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });
    res.json({ success: true, task });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── DELETE /api/planner/:id ──────────────────────────────────────────────────
router.delete('/:id', auth, async (req, res) => {
  try {
    const task = await StudyTask.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

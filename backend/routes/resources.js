const express = require('express');
const router = express.Router();
const Resource = require('../models/Resource');
const Room = require('../models/Room');
const auth = require('../middleware/authMiddleware');

// Get all resources for a room (with optional search and category filter)
router.get('/rooms/:roomId/resources', auth, async (req, res) => {
  try {
    const { roomId } = req.params;
    const { search, type } = req.query;

    const query = { roomId };
    if (type && type !== 'all') {
      query.type = type;
    }
    if (search) {
      query.name = { $regex: search, $options: 'i' };
    }

    const resources = await Resource.find(query)
      .populate('uploadedBy', 'displayName avatarUrl')
      .sort({ isPinned: -1, createdAt: -1 });

    res.json(resources);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Create resource metadata after upload
router.post('/rooms/:roomId/resources', auth, async (req, res) => {
  try {
    const { roomId } = req.params;
    const { name, type, url, size, tags } = req.body;

    const resource = new Resource({
      roomId,
      name,
      type: type || 'other',
      url,
      size: size || 0,
      tags: tags || [],
      uploadedBy: req.user.id
    });

    await resource.save();

    // Increment user filesShared counter + award XP
    try {
      const User = require('../models/User');
      const { awardXP } = require('../utils/gamification');
      await User.findByIdAndUpdate(req.user.id, { $inc: { filesShared: 1 } });
      await awardXP(req.user.id, 10, 'File Shared');
    } catch (e) { /* fallback */ }

    const populated = await Resource.findById(resource._id).populate('uploadedBy', 'displayName avatarUrl');
    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Toggle pin status
router.patch('/resources/:id/pin', auth, async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);
    if (!resource) return res.status(404).json({ message: 'Resource not found' });

    resource.isPinned = !resource.isPinned;
    await resource.save();
    res.json(resource);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Increment view count
router.post('/resources/:id/view', auth, async (req, res) => {
  try {
    const resource = await Resource.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } }, { new: true });
    res.json({ success: true, views: resource?.views || 0 });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Increment download count
router.post('/resources/:id/download', auth, async (req, res) => {
  try {
    const resource = await Resource.findByIdAndUpdate(req.params.id, { $inc: { downloads: 1 } }, { new: true });
    res.json({ success: true, downloads: resource?.downloads || 0 });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Role-based delete permission: uploader or room creator or admin
router.delete('/resources/:id', auth, async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);
    if (!resource) return res.status(404).json({ message: 'Resource not found' });

    const isUploader = String(resource.uploadedBy) === String(req.user.id);
    const isAdmin = req.user.role === 'admin' || req.user.isAdmin;

    let isRoomCreator = false;
    try {
      const room = await Room.findById(resource.roomId);
      if (room && String(room.created_by) === String(req.user.id)) {
        isRoomCreator = true;
      }
    } catch (e) { /* skip */ }

    if (!isUploader && !isAdmin && !isRoomCreator) {
      return res.status(403).json({ message: 'Permission denied. Only uploader or room host can delete resources.' });
    }

    await Resource.findByIdAndDelete(req.params.id);
    res.json({ message: 'Resource deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

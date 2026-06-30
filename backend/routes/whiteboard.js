const express = require('express');
const router = express.Router();
const Whiteboard = require('../models/Whiteboard');
const auth = require('../middleware/authMiddleware');

// Get whiteboard data for room
router.get('/rooms/:roomId/whiteboard', auth, async (req, res) => {
  try {
    const { roomId } = req.params;
    let whiteboard = await Whiteboard.findOne({ roomId });
    if (!whiteboard) {
      whiteboard = new Whiteboard({ roomId, strokes: [], shapes: [], stickyNotes: [] });
      await whiteboard.save();
    }
    res.json(whiteboard);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Save whiteboard state (strokes, shapes, stickyNotes)
router.post('/rooms/:roomId/whiteboard', auth, async (req, res) => {
  try {
    const { roomId } = req.params;
    const { strokes, shapes, stickyNotes } = req.body;

    const update = {
      lastUpdatedBy: req.user.id,
      updatedAt: new Date()
    };
    if (strokes !== undefined) update.strokes = strokes;
    if (shapes !== undefined) update.shapes = shapes;
    if (stickyNotes !== undefined) update.stickyNotes = stickyNotes;

    const whiteboard = await Whiteboard.findOneAndUpdate(
      { roomId },
      { $set: update },
      { new: true, upsert: true }
    );

    // Socket broadcast update to room participants
    try {
      const { getIo } = require('../socket');
      const io = getIo();
      if (io) {
        io.to(roomId).emit('whiteboard:synced', {
          strokes: whiteboard.strokes,
          shapes: whiteboard.shapes,
          stickyNotes: whiteboard.stickyNotes,
          updatedBy: req.user.id
        });
      }
    } catch (e) { /* socket not ready */ }

    res.json(whiteboard);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Save a snapshot version (Max 20 versions)
router.post('/rooms/:roomId/whiteboard/version', auth, async (req, res) => {
  try {
    const { roomId } = req.params;
    const { name } = req.body;

    let whiteboard = await Whiteboard.findOne({ roomId });
    if (!whiteboard) {
      whiteboard = new Whiteboard({ roomId });
    }

    const newVersion = {
      versionId: 'ver_' + Date.now(),
      name: name || `Version ${whiteboard.versions.length + 1}`,
      strokes: whiteboard.strokes || [],
      shapes: whiteboard.shapes || [],
      stickyNotes: whiteboard.stickyNotes || [],
      createdBy: req.user.id,
      createdAt: new Date()
    };

    whiteboard.versions.push(newVersion);

    // Enforce maximum 20 versions limit
    if (whiteboard.versions.length > 20) {
      whiteboard.versions = whiteboard.versions.slice(-20);
    }

    await whiteboard.save();
    res.status(201).json({ message: 'Version saved', version: newVersion, versions: whiteboard.versions });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get all saved versions
router.get('/rooms/:roomId/whiteboard/versions', auth, async (req, res) => {
  try {
    const { roomId } = req.params;
    const whiteboard = await Whiteboard.findOne({ roomId }).select('versions');
    res.json(whiteboard ? whiteboard.versions : []);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Restore board state to a specific version
router.post('/rooms/:roomId/whiteboard/restore/:versionId', auth, async (req, res) => {
  try {
    const { roomId, versionId } = req.params;
    const whiteboard = await Whiteboard.findOne({ roomId });
    if (!whiteboard) return res.status(404).json({ message: 'Whiteboard not found' });

    const version = whiteboard.versions.find(v => v.versionId === versionId);
    if (!version) return res.status(404).json({ message: 'Version not found' });

    whiteboard.strokes = version.strokes;
    whiteboard.shapes = version.shapes;
    whiteboard.stickyNotes = version.stickyNotes;
    whiteboard.lastUpdatedBy = req.user.id;
    await whiteboard.save();

    // Broadcast restored state to room
    try {
      const { getIo } = require('../socket');
      const io = getIo();
      if (io) {
        io.to(roomId).emit('whiteboard:synced', {
          strokes: whiteboard.strokes,
          shapes: whiteboard.shapes,
          stickyNotes: whiteboard.stickyNotes,
          updatedBy: req.user.id
        });
      }
    } catch (e) { /* socket not ready */ }

    res.json({ message: 'Whiteboard restored', whiteboard });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

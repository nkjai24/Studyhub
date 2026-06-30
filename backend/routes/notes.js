const express = require('express');
const router = express.Router();
const Note = require('../models/Note');
const auth = require('../middleware/authMiddleware');

// Get notes for a room
router.get('/:roomId', auth, async (req, res) => {
  try {
    let note = await Note.findOne({ roomId: req.params.roomId });
    if (!note) {
      note = new Note({ roomId: req.params.roomId, title: 'Untitled Notes', content: '' });
      await note.save();
    }
    res.status(200).json({ success: true, note });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Update notes for a room (Autosave / Manual Save)
router.put('/:roomId', auth, async (req, res) => {
  try {
    const { content, title } = req.body;
    const update = { updatedBy: req.user.id, updatedAt: new Date() };
    if (content !== undefined) update.content = content;
    if (title !== undefined) update.title = title;

    const note = await Note.findOneAndUpdate(
      { roomId: req.params.roomId },
      { $set: update },
      { new: true, upsert: true }
    );
    res.status(200).json({ success: true, note });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Create version snapshot
router.post('/:roomId/versions', auth, async (req, res) => {
  try {
    const { title } = req.body;
    let note = await Note.findOne({ roomId: req.params.roomId });
    if (!note) {
      note = new Note({ roomId: req.params.roomId, content: '' });
    }

    const newVersion = {
      versionId: 'ver_' + Date.now(),
      title: title || `Version ${note.versions.length + 1}`,
      content: note.content,
      createdBy: req.user.id,
      createdAt: new Date()
    };

    note.versions.push(newVersion);
    if (note.versions.length > 30) {
      note.versions = note.versions.slice(-30);
    }
    await note.save();

    res.status(201).json({ success: true, version: newVersion, versions: note.versions });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Get all version snapshots
router.get('/:roomId/versions', auth, async (req, res) => {
  try {
    const note = await Note.findOne({ roomId: req.params.roomId }).select('versions');
    res.status(200).json({ success: true, versions: note ? note.versions : [] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Restore older version
router.post('/:roomId/restore/:versionId', auth, async (req, res) => {
  try {
    const note = await Note.findOne({ roomId: req.params.roomId });
    if (!note) return res.status(404).json({ success: false, message: 'Note not found' });

    const version = note.versions.find(v => v.versionId === req.params.versionId);
    if (!version) return res.status(404).json({ success: false, message: 'Version not found' });

    note.content = version.content;
    note.updatedBy = req.user.id;
    await note.save();

    // Broadcast update via Socket.IO
    try {
      const { getIo } = require('../socket');
      const io = getIo();
      if (io) {
        io.to(req.params.roomId).emit('note:updated', {
          roomId: req.params.roomId,
          content: note.content,
          title: note.title,
          updatedBy: req.user.id
        });
      }
    } catch (e) { /* socket fallback */ }

    res.status(200).json({ success: true, note });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Rule-based summarize notes (NO AI)
router.post('/:roomId/summarize', auth, async (req, res) => {
  try {
    const note = await Note.findOne({ roomId: req.params.roomId });
    if (!note || !note.content || note.content.trim().length < 50) {
      return res.status(400).json({ success: false, message: 'Notes are too short to summarize. Add more content first.' });
    }

    const { summarize } = require('../utils/noteSummarizer');
    const result = summarize(note.content);

    if (!result) {
      return res.status(400).json({ success: false, message: 'Could not process notes content.' });
    }

    res.json({ success: true, ...result, noteTitle: note.title, updatedAt: note.updatedAt });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

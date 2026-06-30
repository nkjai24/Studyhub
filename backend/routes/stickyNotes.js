const express = require('express');
const router = express.Router();
const WhiteboardSticky = require('../models/WhiteboardSticky');
const auth = require('../middleware/authMiddleware');

// Get all sticky notes for a room
router.get('/:roomId', async (req, res) => {
  try {
    console.log('[STICKY NOTES] Fetching for room:', req.params.roomId);
    const stickies = await WhiteboardSticky.find({ roomId: req.params.roomId });
    res.json(stickies);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Create/Update a sticky note
router.post('/', auth, async (req, res) => {
  try {
    const { id, roomId, x, y, width, height, color, content } = req.body;
    let sticky;
    if (id) {
      sticky = await WhiteboardSticky.findByIdAndUpdate(id, { ...req.body, createdBy: req.user.id }, { new: true });
    } else {
      sticky = new WhiteboardSticky({ ...req.body, createdBy: req.user.id });
      await sticky.save();
    }
    res.status(201).json(sticky);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete sticky
router.delete('/:id', auth, async (req, res) => {
  try {
    await WhiteboardSticky.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

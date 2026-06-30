const Room = require('../models/Room');
const mongoose = require('mongoose');

exports.createRoom = async (req, res) => {
  try {
    const { name, target_group } = req.body;
    
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Room name is required' });
    }

    const room = new Room({
      name: name.trim(),
      target_group,
      created_by: req.user._id,
      members: [req.user._id]
    });
    await room.save();
    res.status(201).json(room);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getRooms = async (req, res) => {
  try {
    const { group } = req.query;
    const filter = group ? { target_group: group } : {};
    const rooms = await Room.find(filter).populate('created_by', 'displayName');
    res.status(200).json(rooms);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.joinRoom = async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid Room ID' });
    }

    const room = await Room.findById(id);
    if (!room) return res.status(404).json({ success: false, message: 'Room not found' });

    if (!room.members.includes(req.user._id)) {
      room.members.push(req.user._id);
      await room.save();
    }
    res.status(200).json(room);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

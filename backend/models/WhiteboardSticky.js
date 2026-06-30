const mongoose = require('mongoose');

const whiteboardStickySchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true,
    index: true
  },
  x: { type: Number, default: 0 },
  y: { type: Number, default: 0 },
  width: { type: Number, default: 150 },
  height: { type: Number, default: 150 },
  color: { type: String, default: '#fef08a' },
  content: { type: String, default: '' },
  senderName: { type: String, default: 'User' },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('WhiteboardSticky', whiteboardStickySchema);

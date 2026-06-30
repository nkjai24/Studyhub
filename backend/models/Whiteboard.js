const mongoose = require('mongoose');

const versionSchema = new mongoose.Schema({
  versionId: { type: String, required: true },
  name: { type: String, default: 'Snapshot' },
  strokes: { type: Array, default: [] },
  shapes: { type: Array, default: [] },
  stickyNotes: { type: Array, default: [] },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now }
});

const whiteboardSchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  strokes: {
    type: Array,
    default: []
  },
  shapes: {
    type: Array,
    default: []
  },
  stickyNotes: {
    type: Array,
    default: []
  },
  versions: {
    type: [versionSchema],
    default: []
  },
  lastUpdatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, { timestamps: true });

module.exports = mongoose.model('Whiteboard', whiteboardSchema);

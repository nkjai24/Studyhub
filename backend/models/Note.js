const mongoose = require('mongoose');

const noteVersionSchema = new mongoose.Schema({
  versionId: { type: String, required: true },
  title: { type: String, default: 'Snapshot' },
  content: { type: String, default: '' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now }
});

const noteSchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true,
    unique: true
  },
  title: {
    type: String,
    default: 'Untitled Notes'
  },
  content: {
    type: String,
    default: ''
  },
  versions: {
    type: [noteVersionSchema],
    default: []
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, { timestamps: true });

module.exports = mongoose.model('Note', noteSchema);

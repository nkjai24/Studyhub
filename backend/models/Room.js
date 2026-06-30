const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  created_by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  members: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  target_group: {
    type: String,
    enum: ['school', 'college'],
    required: true
  },
  created_at: {
    type: Date,
    default: Date.now
  }
});

roomSchema.index({ name: 'text' });

module.exports = mongoose.model('Room', roomSchema);

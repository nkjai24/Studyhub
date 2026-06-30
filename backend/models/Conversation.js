const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema({
  participants: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }],
  last_message: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message'
  },
  created_at: {
    type: Date,
    default: Date.now
  },
  updated_at: {
    type: Date,
    default: Date.now
  }
});

// Index for fast conversation lookup by participants
conversationSchema.index({ participants: 1 });

// Update the updated_at field before saving
conversationSchema.pre('save', async function() {
  this.updated_at = Date.now();
});

module.exports = mongoose.model('Conversation', conversationSchema);

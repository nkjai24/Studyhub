const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema({
  roomId: { type: String, required: true, index: true },
  name: { type: String, required: true },
  type: { 
    type: String, 
    enum: ['pdf', 'ppt', 'pptx', 'docx', 'doc', 'zip', 'image', 'video', 'audio', 'other'], 
    required: true 
  },
  url: { type: String, required: true },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  size: { type: Number, default: 0 },
  isPinned: { type: Boolean, default: false },
  views: { type: Number, default: 0 },
  downloads: { type: Number, default: 0 },
  tags: [String]
}, { timestamps: true });

resourceSchema.index({ name: 'text', type: 'text' });

module.exports = mongoose.model('Resource', resourceSchema);

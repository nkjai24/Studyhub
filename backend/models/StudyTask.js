const mongoose = require('mongoose');

const studyTaskSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true },
  subject: { type: String, default: 'General' },
  description: { type: String, default: '' },
  dueDate: { type: Date, index: true },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  status: { type: String, enum: ['todo', 'in_progress', 'done'], default: 'todo' },
  estimatedMinutes: { type: Number, default: 30 },
  completedAt: { type: Date, default: null },
  roomId: { type: String, default: null } // optional: link to a study room
}, { timestamps: true });

// Compound index for user's tasks sorted by due date
studyTaskSchema.index({ userId: 1, dueDate: 1, status: 1 });

module.exports = mongoose.model('StudyTask', studyTaskSchema);

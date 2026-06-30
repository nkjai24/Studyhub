const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  meetingCode: { type: String, required: true, index: true },
  meetingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Meeting' },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  displayName: { type: String, required: true },
  role: { type: String, enum: ['host', 'participant'], default: 'participant' },
  joinedAt: { type: Date, default: Date.now },
  leftAt: { type: Date, default: null },
  durationSeconds: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Attendance', attendanceSchema);

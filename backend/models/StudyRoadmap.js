const mongoose = require('mongoose');

const studyRoadmapSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  subject: { type: String, required: true },
  goal: { type: String, required: true },
  duration: { type: Number, default: 30 },
  roadmap: { type: String, required: true }
}, { timestamps: true });

module.exports = mongoose.model('StudyRoadmap', studyRoadmapSchema);

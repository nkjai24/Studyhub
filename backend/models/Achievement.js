const mongoose = require('mongoose');

const achievementSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, required: true }, // e.g., 'study_streak', 'top_contributor'
  title: { type: String, required: true },
  description: String,
  icon: String,
  unlockedAt: { type: Date, default: Date.now },
  xpAwarded: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Achievement', achievementSchema);

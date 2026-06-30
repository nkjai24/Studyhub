const mongoose = require('mongoose');

const aiUsageSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  windowStart: { type: Date, required: true },
  count: { type: Number, default: 0 }
}, { timestamps: true });

// Compound index: one document per user per hour window
aiUsageSchema.index({ userId: 1, windowStart: 1 }, { unique: true });

// Auto-expire documents after 2 hours (cleanup)
aiUsageSchema.index({ windowStart: 1 }, { expireAfterSeconds: 7200 });

module.exports = mongoose.model('AIUsage', aiUsageSchema);

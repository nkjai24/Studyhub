const mongoose = require('mongoose');

const flashcardDeckSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  roomId: { type: String, default: null, index: true },
  title: { type: String, required: true },
  subject: { type: String, default: 'General' },
  isPublic: { type: Boolean, default: false }, // share to room members
  cards: [{
    front: { type: String, required: true },
    back: { type: String, required: true },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    // Spaced repetition: next review timestamp
    nextReview: { type: Date, default: Date.now },
    reviewCount: { type: Number, default: 0 }
  }],
  // Study session stats
  studyCount: { type: Number, default: 0 },
  lastStudied: { type: Date, default: null },
  averageScore: { type: Number, default: 0 } // percentage of cards answered correctly across all sessions
}, { timestamps: true });

flashcardDeckSchema.index({ userId: 1, createdAt: -1 });
flashcardDeckSchema.index({ roomId: 1, isPublic: 1 });

module.exports = mongoose.model('FlashcardDeck', flashcardDeckSchema);

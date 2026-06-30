const mongoose = require('mongoose');

const flashcardSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  roomId: { type: String, index: true },
  resourceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Resource' },
  title: { type: String, default: 'AI Flashcard Deck' },
  cards: [
    {
      front: { type: String, required: true },
      back: { type: String, required: true }
    }
  ]
}, { timestamps: true });

module.exports = mongoose.model('Flashcard', flashcardSchema);

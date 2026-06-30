/**
 * routes/flashcards.js — Flashcard System API
 *
 * GET    /api/flashcards               - user's decks + public room decks
 * POST   /api/flashcards               - create deck
 * GET    /api/flashcards/:id           - get single deck with all cards
 * PUT    /api/flashcards/:id           - update deck (title, subject, isPublic)
 * POST   /api/flashcards/:id/cards     - add card(s) to deck
 * DELETE /api/flashcards/:id/cards/:cardId - remove a card
 * POST   /api/flashcards/:id/study     - record study session result
 * GET    /api/flashcards/:id/progress  - spaced repetition card queue
 * DELETE /api/flashcards/:id           - delete deck
 */
const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const FlashcardDeck = require('../models/FlashcardDeck');

// ─── GET /api/flashcards ───────────────────────────────────────────────────────
router.get('/', auth, async (req, res) => {
  try {
    const { roomId } = req.query;
    const query = {
      $or: [
        { userId: req.user._id },
        ...(roomId ? [{ roomId, isPublic: true }] : [])
      ]
    };
    const decks = await FlashcardDeck.find(query)
      .populate('userId', 'displayName avatarUrl')
      .select('-cards') // don't send all cards in list view
      .sort({ updatedAt: -1 });
    res.json({ success: true, decks });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── GET /api/flashcards/:id ──────────────────────────────────────────────────
router.get('/:id', auth, async (req, res) => {
  try {
    const deck = await FlashcardDeck.findById(req.params.id)
      .populate('userId', 'displayName avatarUrl');
    if (!deck) return res.status(404).json({ success: false, message: 'Deck not found' });

    // Allow access if owner or public deck in a room
    const isOwner = String(deck.userId._id || deck.userId) === String(req.user._id);
    if (!isOwner && !deck.isPublic) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    res.json({ success: true, deck });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── POST /api/flashcards — create deck ───────────────────────────────────────
router.post('/', auth, async (req, res) => {
  try {
    const { title, subject, isPublic, roomId, cards } = req.body;
    if (!title?.trim()) return res.status(400).json({ success: false, message: 'Title is required' });

    const deck = await FlashcardDeck.create({
      userId: req.user._id,
      title: title.trim(),
      subject: subject || 'General',
      isPublic: isPublic || false,
      roomId: roomId || null,
      cards: (cards || []).map(c => ({
        front: c.front?.trim() || '',
        back: c.back?.trim() || '',
        difficulty: c.difficulty || 'medium'
      })).filter(c => c.front && c.back)
    });

    res.status(201).json({ success: true, deck });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── PUT /api/flashcards/:id — update deck metadata ──────────────────────────
router.put('/:id', auth, async (req, res) => {
  try {
    const { title, subject, isPublic } = req.body;
    const deck = await FlashcardDeck.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: { title, subject, isPublic } },
      { new: true }
    );
    if (!deck) return res.status(404).json({ success: false, message: 'Deck not found' });
    res.json({ success: true, deck });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── POST /api/flashcards/:id/cards — add card(s) ────────────────────────────
router.post('/:id/cards', auth, async (req, res) => {
  try {
    const { cards } = req.body; // array of { front, back, difficulty }
    if (!Array.isArray(cards) || cards.length === 0) {
      return res.status(400).json({ success: false, message: 'cards array is required' });
    }
    const newCards = cards
      .map(c => ({ front: c.front?.trim(), back: c.back?.trim(), difficulty: c.difficulty || 'medium' }))
      .filter(c => c.front && c.back);

    const deck = await FlashcardDeck.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $push: { cards: { $each: newCards } } },
      { new: true }
    );
    if (!deck) return res.status(404).json({ success: false, message: 'Deck not found' });
    res.json({ success: true, deck });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── DELETE /api/flashcards/:id/cards/:cardId ─────────────────────────────────
router.delete('/:id/cards/:cardId', auth, async (req, res) => {
  try {
    const deck = await FlashcardDeck.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $pull: { cards: { _id: req.params.cardId } } },
      { new: true }
    );
    if (!deck) return res.status(404).json({ success: false, message: 'Deck not found' });
    res.json({ success: true, deck });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── POST /api/flashcards/:id/study — record study session ───────────────────
/**
 * Body: { results: [{ cardId, correct: bool }] }
 * Updates: studyCount, lastStudied, averageScore, card difficulty & nextReview
 */
router.post('/:id/study', auth, async (req, res) => {
  try {
    const { results } = req.body;
    if (!Array.isArray(results)) return res.status(400).json({ success: false, message: 'results array required' });

    const deck = await FlashcardDeck.findById(req.params.id);
    if (!deck) return res.status(404).json({ success: false, message: 'Deck not found' });

    const isOwner = String(deck.userId) === String(req.user._id);
    if (!isOwner && !deck.isPublic) return res.status(403).json({ success: false, message: 'Access denied' });

    // Spaced repetition intervals (days)
    const intervals = { easy: 7, medium: 3, hard: 1 };

    // Update each card based on result
    let correct = 0;
    for (const r of results) {
      const card = deck.cards.id(r.cardId);
      if (!card) continue;
      if (r.correct) {
        correct++;
        // Promote difficulty
        if (card.difficulty === 'hard') card.difficulty = 'medium';
        else if (card.difficulty === 'medium') card.difficulty = 'easy';
      } else {
        // Demote difficulty
        if (card.difficulty === 'easy') card.difficulty = 'medium';
        else card.difficulty = 'hard';
      }
      card.reviewCount = (card.reviewCount || 0) + 1;
      const daysUntilNext = intervals[card.difficulty];
      card.nextReview = new Date(Date.now() + daysUntilNext * 24 * 60 * 60 * 1000);
    }

    // Update session stats
    const sessionScore = results.length > 0 ? Math.round((correct / results.length) * 100) : 0;
    const prevAvg = deck.averageScore || 0;
    const prevCount = deck.studyCount || 0;
    // Rolling average
    deck.averageScore = prevCount === 0
      ? sessionScore
      : Math.round((prevAvg * prevCount + sessionScore) / (prevCount + 1));
    deck.studyCount = prevCount + 1;
    deck.lastStudied = new Date();

    await deck.save();
    res.json({ success: true, sessionScore, averageScore: deck.averageScore, studyCount: deck.studyCount });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── GET /api/flashcards/:id/progress — due cards for review ────────────────
router.get('/:id/progress', auth, async (req, res) => {
  try {
    const deck = await FlashcardDeck.findById(req.params.id);
    if (!deck) return res.status(404).json({ success: false, message: 'Deck not found' });

    const now = new Date();
    const dueCards = deck.cards.filter(c => !c.nextReview || c.nextReview <= now);
    const byDifficulty = { easy: 0, medium: 0, hard: 0 };
    deck.cards.forEach(c => byDifficulty[c.difficulty || 'medium']++);

    res.json({
      success: true,
      total: deck.cards.length,
      due: dueCards.length,
      byDifficulty,
      studyCount: deck.studyCount,
      lastStudied: deck.lastStudied,
      averageScore: deck.averageScore
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── DELETE /api/flashcards/:id ───────────────────────────────────────────────
router.delete('/:id', auth, async (req, res) => {
  try {
    const deck = await FlashcardDeck.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!deck) return res.status(404).json({ success: false, message: 'Deck not found' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

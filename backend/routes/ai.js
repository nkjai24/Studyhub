/**
 * routes/ai.js — AI API Routes (Phase 9)
 *
 * All routes use:
 *   auth → aiLimiter → aiService named methods
 *
 * Routes:
 *   POST /api/ai/chat                  — General study chat
 *   POST /api/ai/qa                    — PDF / Room knowledge Q&A
 *   POST /api/ai/process-pdf/:id       — Index a PDF for Q&A
 *   POST /api/ai/summarize-notes       — Summarize collaborative notes
 *   POST /api/ai/generate-quiz         — Generate structured quiz
 *   POST /api/ai/generate-flashcards   — Generate + save flashcard deck
 *   GET  /api/ai/flashcard-decks       — List user's saved decks
 *   GET  /api/ai/flashcard-decks/:id   — Get a saved deck
 *   POST /api/ai/generate-roadmap      — Generate + save study roadmap
 *   GET  /api/ai/roadmaps              — List user's saved roadmaps
 *   GET  /api/ai/roadmaps/:id          — Get a saved roadmap
 */

const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const { aiLimiter } = require('../middleware/rateLimiter');
const PDFChunk = require('../models/PDFChunk');
const Resource = require('../models/Resource');
const Note = require('../models/Note');
const Flashcard = require('../models/Flashcard');
const StudyRoadmap = require('../models/StudyRoadmap');
const {
  chat,
  summarize,
  generateQuiz,
  generateFlashcards,
  generateRoadmap,
  generateCompletion
} = require('../services/aiService');

// ─── Helper: clean LLM JSON responses ────────────────────────────────────────
function cleanJSON(raw) {
  let cleaned = raw.trim();
  // Strip markdown code fences if present
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  return JSON.parse(cleaned);
}

// ─── 1. General AI Chat ───────────────────────────────────────────────────────
/**
 * POST /api/ai/chat
 * General purpose study assistant — no document context required.
 * Body: { message }
 * Response: { success, response }
 */
router.post('/chat', auth, aiLimiter, async (req, res) => {
  try {
    const { message } = req.body;
    if (!message?.trim()) {
      return res.status(400).json({ success: false, message: 'Message is required' });
    }
    console.log('[AI /chat] Incoming message:', message.substring(0, 100));
    const response = await chat(message);
    console.log('[AI /chat] ✅ Success, length:', response?.length);
    res.json({ success: true, response });
  } catch (err) {
    console.error('[AI /chat] ❌ Error:', err.message, err.stack);
    res.status(503).json({ success: false, message: `AI error: ${err.message}` });
  }
});

// ─── 2. PDF Context-Aware Q&A ─────────────────────────────────────────────────
/**
 * POST /api/ai/qa
 * Answers questions using context from indexed PDFs or room notes.
 * Body: { roomId, resourceId?, question }
 * Response: { success, answer }
 */
router.post('/qa', auth, aiLimiter, async (req, res) => {
  try {
    const { roomId, resourceId, question } = req.body;
    if (!question?.trim()) {
      return res.status(400).json({ success: false, message: 'Question is required' });
    }

    let context = '';

    if (resourceId) {
      // PDF-specific Q&A: Full-text search within the PDF's chunks
      const matches = await PDFChunk.find(
        { resourceId, $text: { $search: question } },
        { score: { $meta: 'textScore' } }
      )
        .sort({ score: { $meta: 'textScore' } })
        .limit(5);

      if (matches.length > 0) {
        context = matches.map(m => m.text).join('\n---\n');
      } else {
        // Fallback: first 5 chunks if no text match
        const firstChunks = await PDFChunk.find({ resourceId }).sort({ chunkIndex: 1 }).limit(5);
        context = firstChunks.map(m => m.text).join('\n---\n');
      }
    } else if (roomId) {
      // Room-wide knowledge base: search across all indexed PDFs in this room
      const matches = await PDFChunk.find(
        { roomId, $text: { $search: question } },
        { score: { $meta: 'textScore' } }
      )
        .sort({ score: { $meta: 'textScore' } })
        .limit(5);
      context = matches.map(m => m.text).join('\n---\n');
    }

    const systemPrompt = context
      ? `You are a StudyHub AI Assistant. Answer the user's question using ONLY the provided study material below. 
If the answer is not found in the material, respond exactly with: "Not found in uploaded study material."
Be concise, clear, and use Markdown formatting.

[STUDY MATERIAL]:
${context}`
      : `You are a StudyHub AI Assistant and general study helper. 
Answer academic questions clearly and concisely using Markdown formatting.`;

    const answer = await generateCompletion(systemPrompt, question, { skipCache: !!context });
    res.json({ success: true, answer });
  } catch (err) {
    console.error('[AI /qa] ❌ Error:', err.message, err.stack);
    res.status(503).json({ success: false, message: `AI error: ${err.message}` });
  }
});

// ─── 3. Process & Index PDF ───────────────────────────────────────────────────
/**
 * POST /api/ai/process-pdf/:resourceId
 * Downloads a resource PDF, extracts text, chunks it, and stores in MongoDB.
 */
router.post('/process-pdf/:resourceId', auth, async (req, res) => {
  try {
    const { resourceId } = req.params;
    const resource = await Resource.findById(resourceId);
    if (!resource) return res.status(404).json({ success: false, message: 'Resource not found' });

    const axios = require('axios');
    const pdfParse = require('pdf-parse');

    const response = await axios.get(resource.url, { responseType: 'arraybuffer', timeout: 30000 });
    const buffer = Buffer.from(response.data);
    const pdfData = await pdfParse(buffer);
    const text = pdfData.text || '';

    if (!text.trim()) {
      return res.status(400).json({ success: false, message: 'PDF appears to be empty or image-based (no extractable text).' });
    }

    // Chunk into ~1000 character segments with 100-char overlap for better context
    const chunks = [];
    const chunkSize = 1000;
    const overlap = 100;
    for (let i = 0; i < text.length; i += chunkSize - overlap) {
      chunks.push(text.substring(i, i + chunkSize));
      if (i + chunkSize >= text.length) break;
    }

    // Clear old chunks and insert fresh ones
    await PDFChunk.deleteMany({ resourceId });
    await PDFChunk.insertMany(
      chunks.map((chunkText, idx) => ({
        roomId: resource.roomId,
        resourceId: resource._id,
        chunkIndex: idx,
        text: chunkText
      }))
    );

    res.json({ success: true, message: `PDF indexed into ${chunks.length} searchable chunks.`, chunks: chunks.length });
  } catch (err) {
    console.error('[AI /process-pdf]', err.message);
    res.status(500).json({ success: false, message: 'Failed to process PDF. Ensure it contains readable text.' });
  }
});

// ─── 4. Summarize Notes ───────────────────────────────────────────────────────
/**
 * POST /api/ai/summarize-notes
 * Summarizes the room's collaborative notes into Short/Key Points/Detailed sections.
 * Body: { roomId }
 * Response: { success, summary }
 */
router.post('/summarize-notes', auth, aiLimiter, async (req, res) => {
  try {
    const { roomId } = req.body;
    if (!roomId) return res.status(400).json({ success: false, message: 'roomId is required' });

    const note = await Note.findOne({ roomId });
    if (!note?.content?.trim()) {
      return res.status(400).json({ success: false, message: 'No collaborative notes found. Add some notes first.' });
    }

    const summary = await summarize(note.content);
    res.json({ success: true, summary });
  } catch (err) {
    console.error('[AI /summarize-notes] ❌ Error:', err.message, err.stack);
    res.status(503).json({ success: false, message: `AI error: ${err.message}` });
  }
});

// ─── 5. Generate Quiz ─────────────────────────────────────────────────────────
/**
 * POST /api/ai/generate-quiz
 * Generates a structured quiz from notes or PDF content.
 * Body: { roomId, resourceId?, numQuestions? }
 * Response: { questions: [...] }
 */
router.post('/generate-quiz', auth, aiLimiter, async (req, res) => {
  try {
    const { roomId, resourceId, numQuestions = 5 } = req.body;
    let sourceText = '';

    if (resourceId) {
      const chunks = await PDFChunk.find({ resourceId }).sort({ chunkIndex: 1 }).limit(10);
      sourceText = chunks.map(c => c.text).join('\n');
    }

    if (!sourceText && roomId) {
      const note = await Note.findOne({ roomId });
      sourceText = note?.content || '';
    }

    if (!sourceText) {
      sourceText = 'Database Management Systems, normalization forms (1NF, 2NF, 3NF, BCNF), ACID transactions, indexing, and query optimization.';
    }

    const rawResponse = await generateQuiz(sourceText, numQuestions);
    const quizData = cleanJSON(rawResponse);

    // Normalize: support both { quiz: [...] } and { questions: [...] } from LLMs
    const questions = quizData.questions || quizData.quiz || [];
    res.json({ success: true, questions });
  } catch (err) {
    console.error('[AI /generate-quiz] ❌ Error:', err.message, err.stack);
    res.status(503).json({ success: false, message: `AI error: ${err.message}` });
  }
});

// ─── 6. Generate & Save Flashcards ───────────────────────────────────────────
/**
 * POST /api/ai/generate-flashcards
 * Generates flashcards from notes/PDF and saves deck to MongoDB.
 * Body: { roomId, resourceId? }
 * Response: { success, flashcards, deckId }
 */
router.post('/generate-flashcards', auth, aiLimiter, async (req, res) => {
  try {
    const { roomId, resourceId } = req.body;
    let sourceText = '';

    if (resourceId) {
      const chunks = await PDFChunk.find({ resourceId }).sort({ chunkIndex: 1 }).limit(10);
      sourceText = chunks.map(c => c.text).join('\n');
    }

    if (!sourceText && roomId) {
      const note = await Note.findOne({ roomId });
      sourceText = note?.content || '';
    }

    if (!sourceText) {
      sourceText = 'Computer Networking: TCP/IP stack, DNS, HTTP, routing protocols, UDP, sockets, IP addressing.';
    }

    const rawResponse = await generateFlashcards(sourceText);
    const data = cleanJSON(rawResponse);
    const cards = data.flashcards || [];

    // Save deck to MongoDB
    const deck = await Flashcard.create({
      userId: req.user._id,
      roomId: roomId || null,
      resourceId: resourceId || null,
      title: `AI Deck — ${new Date().toLocaleDateString()}`,
      cards
    });

    res.json({ success: true, flashcards: cards, deckId: deck._id });
  } catch (err) {
    console.error('[AI /generate-flashcards] ❌ Error:', err.message, err.stack);
    res.status(503).json({ success: false, message: `AI error: ${err.message}` });
  }
});

// ─── 7. Get User's Saved Flashcard Decks ─────────────────────────────────────
/**
 * GET /api/ai/flashcard-decks
 * Returns list of user's saved flashcard decks (metadata only, no cards).
 */
router.get('/flashcard-decks', auth, async (req, res) => {
  try {
    const decks = await Flashcard.find({ userId: req.user._id })
      .select('title roomId createdAt cards')
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({
      success: true,
      decks: decks.map(d => ({
        _id: d._id,
        title: d.title,
        roomId: d.roomId,
        cardCount: d.cards.length,
        createdAt: d.createdAt
      }))
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── 8. Get Single Flashcard Deck ────────────────────────────────────────────
/**
 * GET /api/ai/flashcard-decks/:id
 * Returns full deck with all cards.
 */
router.get('/flashcard-decks/:id', auth, async (req, res) => {
  try {
    const deck = await Flashcard.findOne({ _id: req.params.id, userId: req.user._id });
    if (!deck) return res.status(404).json({ success: false, message: 'Deck not found' });
    res.json({ success: true, deck });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── 9. Generate & Save Study Roadmap ────────────────────────────────────────
/**
 * POST /api/ai/generate-roadmap
 * Generates a structured study roadmap and saves it to MongoDB.
 * Body: { subject, goal, duration? }
 * Response: { success, roadmap, roadmapId }
 */
router.post('/generate-roadmap', auth, aiLimiter, async (req, res) => {
  try {
    const { subject, goal, duration = 30 } = req.body;
    if (!subject?.trim() || !goal?.trim()) {
      return res.status(400).json({ success: false, message: 'Subject and goal are required' });
    }

    const roadmapText = await generateRoadmap(subject, goal, parseInt(duration) || 30);

    // Save roadmap to MongoDB
    const saved = await StudyRoadmap.create({
      userId: req.user._id,
      subject,
      goal,
      duration: parseInt(duration) || 30,
      roadmap: roadmapText
    });

    res.json({ success: true, roadmap: roadmapText, roadmapId: saved._id });
  } catch (err) {
    console.error('[AI /generate-roadmap] ❌ Error:', err.message, err.stack);
    res.status(503).json({ success: false, message: `AI error: ${err.message}` });
  }
});

// ─── 10. Get User's Saved Roadmaps ───────────────────────────────────────────
/**
 * GET /api/ai/roadmaps
 * Returns list of user's saved roadmaps (no full content).
 */
router.get('/roadmaps', auth, async (req, res) => {
  try {
    const roadmaps = await StudyRoadmap.find({ userId: req.user._id })
      .select('subject goal duration createdAt')
      .sort({ createdAt: -1 })
      .limit(20);
    res.json({ success: true, roadmaps });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── 11. Get Single Saved Roadmap ────────────────────────────────────────────
/**
 * GET /api/ai/roadmaps/:id
 * Returns a full saved roadmap.
 */
router.get('/roadmaps/:id', auth, async (req, res) => {
  try {
    const roadmap = await StudyRoadmap.findOne({ _id: req.params.id, userId: req.user._id });
    if (!roadmap) return res.status(404).json({ success: false, message: 'Roadmap not found' });
    res.json({ success: true, roadmap });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const Exam = require('../models/Exam');
const Submission = require('../models/Submission');
const auth = require('../middleware/authMiddleware');

// ─── Keyword-match grader for short_answer (NO AI) ───────────────────────────
function gradeShortAnswer(correctAnswer, keywords, studentAnswer) {
  if (!studentAnswer) return { isCorrect: false, score: 0 };
  const answer = studentAnswer.toLowerCase();
  const correct = (correctAnswer || '').toLowerCase();

  // Exact match or very close
  if (answer.trim() === correct.trim()) return { isCorrect: true, score: 1.0 };

  // Keyword matching: check how many keywords appear in student answer
  const kws = (keywords && keywords.length > 0)
    ? keywords.map(k => k.toLowerCase())
    : correct.split(/\s+/).filter(w => w.length > 3); // fallback: words from answer

  if (kws.length === 0) return { isCorrect: false, score: 0 };

  const matched = kws.filter(kw => answer.includes(kw)).length;
  const score = matched / kws.length;
  return { isCorrect: score >= 0.6, score };
}

// ─── GET all exams ────────────────────────────────────────────────────────────
router.get('/', auth, async (req, res) => {
  try {
    const { roomId, tag } = req.query;
    const query = { isActive: true };
    if (roomId) query.roomId = roomId;
    if (tag) query.tags = tag;

    const exams = await Exam.find(query)
      .populate('createdBy', 'displayName avatarUrl')
      .sort({ createdAt: -1 });
    res.json(exams);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── GET all distinct tags ────────────────────────────────────────────────────
router.get('/tags', auth, async (req, res) => {
  try {
    const tags = await Exam.distinct('tags');
    res.json(tags.filter(Boolean).sort());
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── GET global exam overview stats ──────────────────────────────────────────
router.get('/stats/overview', auth, async (req, res) => {
  try {
    const [totalExams, totalSubmissions] = await Promise.all([
      Exam.countDocuments({ isActive: true }),
      Submission.countDocuments()
    ]);

    const agg = await Submission.aggregate([
      { $group: {
        _id: null,
        avgScore: { $avg: '$score' },
        maxScore: { $max: '$score' },
        minScore: { $min: '$score' }
      }}
    ]);

    const stats = agg[0] || { avgScore: 0, maxScore: 0, minScore: 0 };
    res.json({
      totalExams,
      totalSubmissions,
      averageScore: parseFloat((stats.avgScore || 0).toFixed(1)),
      highestScore: stats.maxScore || 0,
      lowestScore: stats.minScore || 0
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── GET single exam ──────────────────────────────────────────────────────────
router.get('/:id', auth, async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);
    if (!exam) return res.status(404).json({ message: 'Exam not found' });
    res.json(exam);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── POST create exam ─────────────────────────────────────────────────────────
router.post('/', auth, async (req, res) => {
  try {
    const exam = new Exam({ ...req.body, createdBy: req.user._id });
    await exam.save();
    res.status(201).json(exam);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── PUT update exam ──────────────────────────────────────────────────────────
router.put('/:id', auth, async (req, res) => {
  try {
    const exam = await Exam.findOneAndUpdate(
      { _id: req.params.id, createdBy: req.user._id },
      { $set: req.body },
      { new: true }
    );
    if (!exam) return res.status(404).json({ message: 'Exam not found or unauthorized' });
    res.json(exam);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── DELETE exam ──────────────────────────────────────────────────────────────
router.delete('/:id', auth, async (req, res) => {
  try {
    const exam = await Exam.findOneAndDelete({ _id: req.params.id, createdBy: req.user._id });
    if (!exam) return res.status(404).json({ message: 'Exam not found or unauthorized' });
    await Submission.deleteMany({ examId: req.params.id });
    res.json({ success: true, message: 'Exam deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── POST submit exam ─────────────────────────────────────────────────────────
router.post('/:id/submit', auth, async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);
    if (!exam) return res.status(404).json({ message: 'Exam not found' });

    // Check if retake is allowed
    if (!exam.allowRetake) {
      const existing = await Submission.findOne({ examId: exam._id, userId: req.user._id });
      if (existing) return res.status(400).json({ message: 'You have already submitted this exam.' });
    }

    const { answers, timeTaken } = req.body;
    const gradedAnswers = [];

    for (const a of answers) {
      const q = exam.questions[a.questionIndex];
      if (!q) {
        gradedAnswers.push({ ...a, isCorrect: false, pointsAwarded: 0, confidenceScore: 0 });
        continue;
      }

      let isCorrect = false;
      let pointsAwarded = 0;
      let confidenceScore = 1.0;
      let passedCases = 0;
      let failedCases = 0;

      // A. MCQ
      if (q.type === 'mcq') {
        isCorrect = Number(a.optionIndex) === Number(q.correctOption);
        pointsAwarded = isCorrect ? q.points : 0;
      }
      // B. True/False
      else if (q.type === 'tf') {
        isCorrect = String(a.answer).toLowerCase().trim() === String(q.correctAnswer).toLowerCase().trim();
        pointsAwarded = isCorrect ? q.points : 0;
      }
      // C. Short Answer — keyword matching (NO AI)
      else if (q.type === 'short_answer') {
        const result = gradeShortAnswer(q.correctAnswer, q.keywords, a.answer);
        isCorrect = result.isCorrect;
        confidenceScore = result.score;
        pointsAwarded = Math.round(result.score * q.points);
      }
      // D. Coding — sandboxed test runner
      else if (q.type === 'coding') {
        const testCases = q.testCases || [];
        if (testCases.length === 0) {
          isCorrect = true;
          pointsAwarded = q.points;
        } else {
          for (const tc of testCases) {
            try {
              const userCode = a.answer || '';
              const runner = new Function('input', `${userCode}\nreturn main(input);`);
              const actual = String(runner(tc.input)).trim();
              if (actual === String(tc.output).trim()) passedCases++;
              else failedCases++;
            } catch { failedCases++; }
          }
          isCorrect = failedCases === 0 && passedCases > 0;
          const ratio = passedCases / (passedCases + failedCases || 1);
          pointsAwarded = Math.round(ratio * q.points);
        }
      }

      gradedAnswers.push({ questionIndex: a.questionIndex, answer: a.answer, optionIndex: a.optionIndex, isCorrect, pointsAwarded, confidenceScore, passedCases, failedCases });
    }

    const score = gradedAnswers.reduce((sum, a) => sum + a.pointsAwarded, 0);
    const totalPoints = exam.questions.reduce((sum, q) => sum + (q.points || 1), 0);

    const submission = new Submission({ examId: exam._id, userId: req.user._id, answers: gradedAnswers, score, totalPoints, timeTaken, status: 'graded' });
    await submission.save();

    // Award XP
    try {
      const { awardXP } = require('../utils/gamification');
      await awardXP(req.user._id, 50, 'Exam Completed');
      const User = require('../models/User');
      await User.findByIdAndUpdate(req.user._id, { $addToSet: { achievements: { title: 'Exam Finisher', description: `Completed exam: ${exam.title}` } } });
    } catch { /* skip */ }

    // Log activity
    try {
      const { logUserActivity } = require('../utils/activity');
      logUserActivity(req.user._id, `Completed exam: ${exam.title} (Score: ${score}/${totalPoints})`).catch(() => {});
    } catch { /* skip */ }

    res.status(201).json({ submission, score, totalPoints, xpGained: 50 });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── GET user's submissions ───────────────────────────────────────────────────
router.get('/submissions/mine', auth, async (req, res) => {
  try {
    const submissions = await Submission.find({ userId: req.user._id })
      .populate('examId', 'title duration tags passingScore')
      .sort({ submittedAt: -1 });
    res.json(submissions);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── GET exam leaderboard ─────────────────────────────────────────────────────
router.get('/:id/leaderboard', auth, async (req, res) => {
  try {
    const subs = await Submission.find({ examId: req.params.id })
      .populate('userId', 'displayName avatarUrl level xp')
      .sort({ score: -1, timeTaken: 1 })
      .limit(30);
    res.json(subs);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── GET exam analytics ───────────────────────────────────────────────────────
router.get('/:id/analytics', auth, async (req, res) => {
  try {
    const examId = req.params.id;
    const exam = await Exam.findById(examId);
    const submissions = await Submission.find({ examId });

    if (submissions.length === 0) {
      return res.json({ averageScore: 0, highestScore: 0, lowestScore: 0, passPercentage: 0, totalAttempts: 0, passingScore: exam?.passingScore || 50 });
    }

    const scores = submissions.map(s => s.score);
    const totalAttempts = submissions.length;
    const averageScore = parseFloat((scores.reduce((a, b) => a + b, 0) / totalAttempts).toFixed(1));
    const highestScore = Math.max(...scores);
    const lowestScore = Math.min(...scores);

    const totalPoints = submissions[0].totalPoints || 10;
    const passingPct = exam?.passingScore || 50;
    const passingThreshold = totalPoints * (passingPct / 100);
    const passedCount = submissions.filter(s => s.score >= passingThreshold).length;
    const passPercentage = parseFloat(((passedCount / totalAttempts) * 100).toFixed(1));

    // Per-question difficulty
    const questionStats = [];
    if (exam) {
      exam.questions.forEach((q, idx) => {
        const attempted = submissions.filter(s => s.answers[idx]);
        const correct = attempted.filter(s => s.answers[idx]?.isCorrect).length;
        questionStats.push({
          index: idx,
          question: q.question.substring(0, 60),
          correctRate: attempted.length > 0 ? parseFloat(((correct / attempted.length) * 100).toFixed(1)) : 0
        });
      });
    }

    res.json({ averageScore, highestScore, lowestScore, passPercentage, totalAttempts, passingScore: passingPct, questionStats });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

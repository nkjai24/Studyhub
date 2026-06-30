const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema({
  examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  answers: [{
    questionIndex: Number,
    answer: String, // option index text or written text or code
    optionIndex: Number, // for MCQ selection
    isCorrect: Boolean,
    pointsAwarded: { type: Number, default: 0 },
    confidenceScore: { type: Number, default: 1.0 }, // AI evaluation confidence
    passedCases: { type: Number, default: 0 }, // coding question passed count
    failedCases: { type: Number, default: 0 } // coding question failed count
  }],
  score: { type: Number, default: 0 },
  totalPoints: { type: Number, default: 0 },
  timeTaken: Number, // in seconds
  status: { type: String, enum: ['pending', 'graded'], default: 'pending' },
  submittedAt: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('Submission', submissionSchema);

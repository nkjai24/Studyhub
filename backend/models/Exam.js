const mongoose = require('mongoose');

const examSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: String,
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  roomId: { type: String, required: true, index: true },
  duration: { type: Number, required: true }, // in minutes
  tags: { type: [String], default: [] }, // subject tags e.g. ['Math', 'CS', 'Physics']
  passingScore: { type: Number, default: 50 }, // percentage 0-100
  allowRetake: { type: Boolean, default: false },
  questions: [{
    type: { type: String, enum: ['mcq', 'tf', 'short_answer', 'coding'], default: 'mcq' },
    question: { type: String, required: true },
    options: [String],
    correctOption: Number,
    correctAnswer: String,
    keywords: [String], // key terms for keyword-match grading of short_answer
    testCases: [{
      input: String,
      output: String
    }],
    points: { type: Number, default: 1 }
  }],
  isActive: { type: Boolean, default: true },
  startTime: Date,
  endTime: Date
}, { timestamps: true });

examSchema.index({ title: 'text', tags: 1 });

module.exports = mongoose.model('Exam', examSchema);

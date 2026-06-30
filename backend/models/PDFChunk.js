const mongoose = require('mongoose');

const pdfChunkSchema = new mongoose.Schema({
  roomId: { type: String, required: true, index: true },
  resourceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Resource', required: true },
  chunkIndex: { type: Number, required: true },
  text: { type: String, required: true }
}, { timestamps: true });

// Add text index to support full text searches within a PDF or room knowledge base
pdfChunkSchema.index({ text: 'text' });

module.exports = mongoose.model('PDFChunk', pdfChunkSchema);

const formatUrl = (url) => {
  if (!url) return url;
  const isProduction = process.env.NODE_ENV === 'production';
  const backendUrl = 'https://studyhub-backend-rxk1.onrender.com';
  
  let formatted = url;
  if (formatted.includes('localhost:5000')) {
    formatted = formatted.replace(/https?:\/\/localhost:5000/g, backendUrl);
  }
  if (isProduction && formatted.startsWith('http://studyhub-backend-rxk1.onrender.com')) {
    formatted = formatted.replace(/^http:\/\//i, 'https://');
  }
  return formatted;
};

const resourceSchema = new mongoose.Schema({
  roomId: { type: String, required: true, index: true },
  name: { type: String, required: true },
  type: { 
    type: String, 
    enum: ['pdf', 'ppt', 'pptx', 'docx', 'doc', 'zip', 'image', 'video', 'audio', 'other'], 
    required: true 
  },
  url: { type: String, required: true, get: formatUrl },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  size: { type: Number, default: 0 },
  isPinned: { type: Boolean, default: false },
  views: { type: Number, default: 0 },
  downloads: { type: Number, default: 0 },
  tags: [String]
}, { 
  timestamps: true,
  toJSON: { getters: true },
  toObject: { getters: true }
});

resourceSchema.index({ name: 'text', type: 'text' });

module.exports = mongoose.model('Resource', resourceSchema);

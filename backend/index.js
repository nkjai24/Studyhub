require('dotenv').config({ path: __dirname + '/.env' });
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const roomRoutes = require('./routes/rooms');
const Message = require('./models/Message');
const Room = require('./models/Room');
const Notification = require('./models/Notification');
const WhiteboardSticky = require('./models/WhiteboardSticky');
const PomodoroSession = require('./models/PomodoroSession');

const multer = require('multer');
const path = require('path');
const fs = require('fs');
const authMiddleware = require('./middleware/authMiddleware');
const messageRoutes = require('./routes/messages');

const cookieParser = require('cookie-parser');
const logger = require('./services/logger');
const { apiLimiter } = require('./middleware/rateLimiter');

const app = express();
const server = http.createServer(app);

// Build allowed origins list — production frontend + local dev
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:8080',
  'http://localhost:5173'
].filter(Boolean).map(url => url.replace(/\/$/, ''));

const checkOrigin = (origin, callback) => {
  if (!origin) return callback(null, true); // Allow server-to-server requests
  const cleanedOrigin = origin.replace(/\/$/, '');
  if (allowedOrigins.includes(cleanedOrigin)) {
    return callback(null, true);
  }
  // Allow all vercel deployment URLs and studyhub custom domains
  if (cleanedOrigin.endsWith('.vercel.app') || cleanedOrigin.includes('studyhub')) {
    return callback(null, true);
  }
  return callback(new Error(`CORS: origin ${origin} not allowed`));
};

const io = new Server(server, {
  cors: {
    origin: checkOrigin,
    methods: ['GET', 'POST', 'DELETE', 'PUT', 'PATCH'],
    credentials: true
  }
});

app.use(cors({
  origin: checkOrigin,
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());
app.use(apiLimiter);
app.use('/uploads', express.static('uploads'));

// Global logging middleware
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.originalUrl}`);
  next();
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/upload', require('./routes/upload'));
app.use('/api/conversations', require('./routes/conversations'));
app.use('/api/users', require('./routes/users'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/notes', require('./routes/notes'));
app.use('/api/sticky-notes', require('./routes/stickyNotes'));
app.use('/api/meetings', require('./routes/meetings'));
app.use('/api/exams', require('./routes/exams'));
app.use('/api/search', require('./routes/search'));
app.use('/api/friends', require('./routes/friends'));
app.use('/api', require('./routes/whiteboard'));
app.use('/api', require('./routes/resources'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/planner', require('./routes/planner'));
app.use('/api/flashcards', require('./routes/flashcards'));
app.use('/api/ai', require('./routes/ai'));

/* Database Connection and Server Startup */
(async () => {
  // ── AI environment diagnostic (printed once at startup) ──────────────────
  console.log('');
  console.log('══════════════════════════════════════════');
  console.log('  AI ENVIRONMENT CHECK');
  console.log('  AI_PROVIDER    :', process.env.AI_PROVIDER || '(not set — defaults to groq)');
  console.log('  GROQ_API_KEY   :', process.env.GROQ_API_KEY ? `✅ loaded (${process.env.GROQ_API_KEY.slice(0,8)}...)` : '❌ MISSING');
  console.log('  OPENAI_API_KEY :', process.env.OPENAI_API_KEY ? '✅ loaded' : '(not set)');
  console.log('  OLLAMA_HOST    :', process.env.OLLAMA_HOST || '(not set — defaults to localhost:11434)');
  console.log('══════════════════════════════════════════');
  console.log('');

  try {
    console.log('🔗 Connecting to MongoDB...');
    // Attempt primary connection using environment URI
    await mongoose.connect(process.env.MONGODB_URI, {
      // Optional mongoose options can be added here
    });
    console.log('✅ MongoDB connected');
  } catch (primaryErr) {
    console.error('❌ Primary MongoDB connection failed:', primaryErr.message);
    console.log('⚙️ Falling back to in‑memory MongoDB for development/testing');
    try {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      const mongod = await MongoMemoryServer.create();
      const uri = mongod.getUri();
      await mongoose.connect(uri);
      console.log('✅ In‑memory MongoDB connected');
    } catch (fallbackErr) {
      console.error('❌ In‑memory MongoDB connection failed:', fallbackErr);
      process.exit(1);
    }
  }

  // Initialize Socket.IO after DB is ready
  const { initSocket } = require('./socket');
  initSocket(io);

  // Meeting Cleanup Task (Runs every 30 minutes)
  const Meeting = require('./models/Meeting');
  setInterval(async () => {
    try {
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
      const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000);

      // 1. Clean up meetings older than 6 hours
      await Meeting.updateMany(
        { active: true, lastActivityAt: { $lt: sixHoursAgo } },
        { active: false, status: 'expired' }
      );

      // 2. Clean up meetings with 0 participants that were active but are now stale
      await Meeting.updateMany(
        { active: true, participants: { $size: 0 }, lastActivityAt: { $lt: tenMinutesAgo } },
        { active: false, status: 'expired' }
      );
    } catch (err) {
      console.error('[Cleanup Error]', err);
    }
  }, 30 * 60 * 1000);

  // Admin / Force End Route
  app.post('/api/meetings/:code/force-end', authMiddleware, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
    try {
      const { code } = req.params;
      await Meeting.findOneAndUpdate({ meetingCode: code.toUpperCase() }, { active: false, status: 'ended' });
      io.to(`meeting-${code.toUpperCase()}`).emit('meeting:ended');
      io.socketsLeave(`meeting-${code.toUpperCase()}`);
      res.status(200).json({ success: true, message: 'Forced termination successful' });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

  // Start HTTP server after all initialization
  const PORT = process.env.PORT || 5000;
  server.listen(PORT, '0.0.0.0', () => console.log(`🚀 Server running on port ${PORT}`));
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`❌ Port ${PORT} is already in use. Kill the other process or use a different PORT in .env`);
      process.exit(1);
    } else {
      throw err;
    }
  });
})();

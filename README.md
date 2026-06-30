<div align="center">

# 📚 StudyHub

**A real-time collaborative study platform for students**

[![Live Demo](https://img.shields.io/badge/Live-studyhubmeet.vercel.app-blue?style=for-the-badge)](https://studyhubmeet.vercel.app)
[![Backend](https://img.shields.io/badge/API-Render-green?style=for-the-badge)](https://studyhub-backend-rxk1.onrender.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

</div>

---

## ✨ Features

### 🏠 Study Rooms
- Create and join topic-specific study rooms
- Real-time group chat with message threading, replies, edits, and deletions
- File sharing (images, documents, audio, video) via Cloudinary

### 💬 Direct Messages
- Private one-on-one DMs with file attachments
- Seen/delivered receipts
- Friends system with friend requests and blocking

### 🎨 Collaborative Whiteboard
- Real-time shared drawing canvas synced via Socket.IO
- Sticky notes
- Version history with restore

### 📝 Collaborative Notes
- Room-level shared notes with autosave
- Version history and restore
- Rule-based notes summarizer (difficulty estimate + reading level)

### 🎥 Video Meetings
- Create/join meetings via 6-character code
- Waiting room + host approval flow
- Host controls (mute, kick)
- Attendance tracking
- Meeting analytics (duration, participants, messages)
- Share meeting link to any device

### 📅 Study Planner
- Create tasks with priority, due dates, and subject tags
- Due Today / Due Tomorrow / Overdue filters
- Completion rate statistics

### 🃏 Flashcards
- Create decks with front/back cards
- Flip study mode with spaced repetition intervals
- Study count, last studied, and average score tracking

### 📝 Exam Zone
- Create custom MCQ / True-False / Short Answer / Coding exams
- Auto-grading with keyword matching for short answers
- Leaderboard and per-exam analytics (avg/highest/lowest score, pass rate)

### 🔍 Global Search
- Search across users, rooms, messages, files, notes, and exams in parallel

### 🤖 AI Assistant (Groq / llama-3.3-70b-versatile)
- Study chat assistant
- PDF Q&A from uploaded resources
- AI quiz, flashcard, and study roadmap generation
- Notes summarization

### 📚 Resource Library
- Upload, search, filter, preview, and download study resources
- PDF indexing for AI Q&A

### 🏆 Leaderboard & XP System
- XP rewards for activity
- Level progression
- Global and room leaderboards

### 📊 Analytics Dashboard
- Personal activity stats
- Room usage analytics
- Global admin stats

---

## 🖼️ Screenshots

> _Screenshots coming soon — deploy and capture your own at [studyhubmeet.vercel.app](https://studyhubmeet.vercel.app)_

| Dashboard | Study Room | Meetings |
|-----------|-----------|---------|
| _placeholder_ | _placeholder_ | _placeholder_ |

| Exam Zone | Flashcards | AI Assistant |
|-----------|-----------|-------------|
| _placeholder_ | _placeholder_ | _placeholder_ |

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18, TypeScript, Vite, TailwindCSS, shadcn/ui, Framer Motion |
| **Backend** | Node.js, Express.js, Socket.IO |
| **Database** | MongoDB Atlas + Mongoose |
| **Auth** | JWT (JSON Web Tokens) |
| **AI** | Groq SDK (llama-3.3-70b-versatile) |
| **File Storage** | Cloudinary |
| **Email** | Nodemailer (Gmail SMTP) |
| **Deployment** | Vercel (frontend) + Render (backend) |

---

## 🚀 Local Development Setup

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)
- A [Groq API key](https://console.groq.com) (free tier available)
- A [Cloudinary account](https://cloudinary.com) (free tier available)

### 1. Clone the repository
```bash
git clone https://github.com/nkjai24/StudyHub.git
cd StudyHub
```

### 2. Install frontend dependencies
```bash
npm install
```

### 3. Install backend dependencies
```bash
cd backend
npm install
cd ..
```

### 4. Configure environment variables

**Frontend** — create `.env` in the project root:
```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

**Backend** — create `backend/.env`:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/studyhub
JWT_SECRET=your_strong_random_secret_here
FRONTEND_URL=http://localhost:8080
AI_PROVIDER=groq
GROQ_API_KEY=gsk_your_key_here
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
EMAIL_USER=your@gmail.com
EMAIL_PASS=your_gmail_app_password
```

### 5. Start development servers

**Terminal 1 — Backend:**
```bash
cd backend
npm run dev
```

**Terminal 2 — Frontend:**
```bash
npm run dev
```

Open [http://localhost:8080](http://localhost:8080)

---

## ☁️ Production Deployment

### Frontend → Vercel

1. Push code to GitHub
2. Go to [vercel.com](https://vercel.com) → **Import Project** → select your repo
3. Set **Framework Preset** to `Vite`
4. Set **Root Directory** to `/` (project root)
5. Add **Environment Variables** in Vercel dashboard:

| Variable | Value |
|----------|-------|
| `VITE_API_URL` | `https://studyhub-backend-rxk1.onrender.com/api` |
| `VITE_SOCKET_URL` | `https://studyhub-backend-rxk1.onrender.com` |

6. Click **Deploy**

> `vercel.json` in the root handles SPA routing — all routes correctly return `index.html`.

---

### Backend → Render

1. Go to [render.com](https://render.com) → **New Web Service** → Connect GitHub repo
2. Set **Root Directory** to `backend`
3. Set **Build Command** to `npm install`
4. Set **Start Command** to `node index.js`
5. Add **Environment Variables** in Render dashboard:

| Variable | Value |
|----------|-------|
| `PORT` | `5000` |
| `NODE_ENV` | `production` |
| `MONGODB_URI` | Your MongoDB Atlas connection string |
| `JWT_SECRET` | A 64-character random string |
| `FRONTEND_URL` | `https://studyhubmeet.vercel.app` |
| `AI_PROVIDER` | `groq` |
| `GROQ_API_KEY` | Your Groq API key |
| `CLOUDINARY_CLOUD_NAME` | Your Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Your Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Your Cloudinary API secret |
| `EMAIL_USER` | Your Gmail address |
| `EMAIL_PASS` | Your Gmail App Password |

6. Click **Create Web Service**

---

### Database → MongoDB Atlas

1. Create a free cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Create a database user with read/write permissions
3. Whitelist `0.0.0.0/0` (allow all IPs — required for Render)
4. Copy the connection string into `MONGODB_URI`

---

## 📁 Project Structure

```
StudyHub/
├── src/                    # React frontend
│   ├── components/         # Reusable UI components
│   ├── pages/              # Route-level page components
│   ├── routes/             # React Router configuration
│   ├── services/           # Axios API client
│   ├── sockets/            # Socket.IO client
│   ├── stores/             # Zustand state stores
│   └── lib/                # Utilities and helpers
├── backend/                # Express backend
│   ├── controllers/        # Route handler logic
│   ├── middleware/         # Auth, rate limiting
│   ├── models/             # Mongoose schemas
│   ├── routes/             # Express routers
│   ├── services/           # AI service, logger
│   ├── socket/             # Socket.IO event handlers
│   └── utils/              # Helpers (noteSummarizer, etc.)
├── public/                 # Static assets
├── vercel.json             # Vercel SPA routing config
└── .env.example            # Environment variable template
```

---

## 🔒 Security Notes

- `.env` files are excluded from git via `.gitignore`
- JWT tokens are stored in `localStorage` with auth middleware on all protected routes
- Rate limiting: 100 req/15min (global), 30 req/hr (AI routes)
- CORS restricted to `FRONTEND_URL` + localhost in development

---

## 📄 License

MIT © 2024 StudyHub

---

<div align="center">
Made with ❤️ for students everywhere
</div>

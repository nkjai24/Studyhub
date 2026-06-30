/**
 * aiService.js — Central AI Service (Phase 9)
 *
 * Architecture:
 *   Frontend → API Route → aiService.js → Groq (llama-3.3-70b-versatile)
 *
 * Provider fallback order:
 *   Groq → OpenAI → Ollama → Educational Simulation
 *
 * Features:
 *   - Official groq-sdk (not raw axios)
 *   - Named methods for every AI feature
 *   - In-memory prompt cache (TTL: 1 hour)
 *   - Graceful error handling — never crashes backend
 */

const Groq = require('groq-sdk');

// ─── In-Memory Cache ─────────────────────────────────────────────────────────
const cache = new Map(); // key → { value, expiresAt }
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function setCache(key, value) {
  // Limit cache size to 200 entries to avoid memory bloat
  if (cache.size >= 200) {
    const firstKey = cache.keys().next().value;
    cache.delete(firstKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

// ─── Core Completion Engine ───────────────────────────────────────────────────
/**
 * generateCompletion(systemPrompt, userPrompt)
 * Low-level method — all named methods call this internally.
 * Supports caching, provider fallback, and graceful error handling.
 */
exports.generateCompletion = async (systemPrompt, userPrompt, { skipCache = false } = {}) => {
  const cacheKey = `${systemPrompt}|||${userPrompt}`;

  // Cache lookup (skip for real-time chat)
  if (!skipCache) {
    const cached = getCached(cacheKey);
    if (cached) {
      console.log('[AI] Cache hit');
      return cached;
    }
  }

  const groqKey = process.env.GROQ_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;
  const ollamaHost = process.env.OLLAMA_HOST || 'http://localhost:11434';
  const provider = process.env.AI_PROVIDER || 'groq';

  console.log(`[AI] Request | provider=${provider} | groqKey=${groqKey ? '✅' : '❌ MISSING'} | prompt="${userPrompt.substring(0, 80).replace(/\n/g,' ')}..."`);

  // 1. Groq Provider — Official SDK, llama-3.3-70b-versatile
  if (provider === 'groq') {
    if (!groqKey) {
      console.error('[AI] GROQ_API_KEY is not set in .env — falling through to simulation mode');
    } else {
      try {
        console.log('[AI] Calling Groq API (llama-3.3-70b-versatile)...');
        const groq = new Groq({ apiKey: groqKey });
        const completion = await groq.chat.completions.create({
          model: 'llama-3.3-70b-versatile',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.5,
          max_tokens: 4096
        });
        const result = completion.choices[0].message.content;
        console.log(`[AI] Groq ✅ — response length: ${result.length} chars`);
        if (!skipCache) setCache(cacheKey, result);
        return result;
      } catch (err) {
        console.error('[AI] Groq FAILED:', err.message);
        if (err.status) console.error('[AI] Groq HTTP status:', err.status);
        if (err.error) console.error('[AI] Groq error body:', JSON.stringify(err.error));
      }
    }
  }

  // 2. OpenAI Fallback
  if (openaiKey) {
    try {
      const axios = require('axios');
      const response = await axios.post('https://api.openai.com/v1/chat/completions', {
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.5
      }, {
        headers: { 'Authorization': `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
        timeout: 15000
      });
      const result = response.data.choices[0].message.content;
      if (!skipCache) setCache(cacheKey, result);
      return result;
    } catch (err) {
      console.error('[AI] OpenAI failed:', err.message);
    }
  }

  // 3. Local Ollama Fallback
  try {
    const axios = require('axios');
    const response = await axios.post(`${ollamaHost}/api/chat`, {
      model: 'llama3',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      options: { temperature: 0.5 },
      stream: false
    }, { timeout: 5000 });
    const result = response.data.message.content;
    if (!skipCache) setCache(cacheKey, result);
    return result;
  } catch (err) {
    console.warn('[AI] Ollama offline. Falling back to simulation mode.');
  }

  // 4. Educational Simulation Fallback
  return simulateEducationalAI(systemPrompt, userPrompt);
};

// ─── Named Methods (Used by All Routes) ──────────────────────────────────────

/**
 * chat(prompt) — General study chat assistant
 */
exports.chat = async (prompt) => {
  const systemPrompt = `You are StudyHub AI, an expert academic assistant embedded inside a collaborative study platform. 
Help students understand concepts, solve problems, and prepare for exams. 
Be concise, clear, and use Markdown formatting for structured responses.
Never refuse academic questions. Be encouraging and precise.`;
  return exports.generateCompletion(systemPrompt, prompt, { skipCache: true });
};

/**
 * summarize(text) — Summarize collaborative notes
 */
exports.summarize = async (text) => {
  const systemPrompt = `You are an expert educational summarizer. Analyze the provided notes and output three clearly labelled Markdown sections:
1. ### Short Summary — 2-3 sentences overview
2. ### Key Points — 5-8 bullet points of the most important concepts
3. ### Detailed Summary — Comprehensive explanation covering all topics
Keep it professional, structured, and easy to study from.`;
  return exports.generateCompletion(systemPrompt, `Notes Content:\n${text}`);
};

/**
 * generateQuiz(text, count) — Generate structured MCQ/TF/Short Answer quiz
 */
exports.generateQuiz = async (text, count = 5) => {
  const systemPrompt = `You are a quiz master. Create exactly ${count} questions from the provided study material.
Output ONLY a valid JSON object with this EXACT structure (no markdown, no explanation text):
{
  "questions": [
    {
      "question": "Question text here?",
      "type": "mcq",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "Option A",
      "explanation": "Why this is the correct answer."
    }
  ]
}
Types: "mcq" (4 options), "tf" (True/False options), "short" (empty options array).
Mix question types. Always include an explanation field.`;
  return exports.generateCompletion(systemPrompt, `Study Material:\n${text}`);
};

/**
 * generateFlashcards(text) — Generate double-sided flashcard deck
 */
exports.generateFlashcards = async (text) => {
  const systemPrompt = `You are a flashcard generator. Extract 8-12 key concepts and definitions from the text.
Output ONLY a valid JSON object (no markdown wrappers):
{
  "flashcards": [
    { "front": "Concept or Term", "back": "Clear, concise definition or explanation" }
  ]
}`;
  return exports.generateCompletion(systemPrompt, `Study Material:\n${text}`);
};

/**
 * generateRoadmap(subject, goal, duration) — Create a day-by-day study plan
 */
exports.generateRoadmap = async (subject, goal, duration = 30) => {
  const systemPrompt = `You are a master study mentor. Design a highly detailed ${duration}-day learning roadmap.
Use clear Markdown with:
- Weekly sections (## Week 1, ## Week 2, etc.)
- Daily breakdown (- **Day X-Y**: Topics)
- *Milestone* checkpoints at end of each week
- Recommended resources or practice exercises
Make it actionable, specific, and motivating.`;
  return exports.generateCompletion(systemPrompt, `Subject: ${subject}\nGoal: ${goal}\nDuration: ${duration} Days`);
};

/**
 * evaluateAnswer(question, answer) — Grade a student's answer
 */
exports.evaluateAnswer = async (question, answer) => {
  const systemPrompt = `You are an expert academic evaluator. 
Evaluate the student's answer to the question below.
Respond in Markdown with:
1. **Score**: X/10
2. **Verdict**: Correct / Partially Correct / Incorrect
3. **Feedback**: Detailed constructive explanation
4. **Model Answer**: What a perfect answer looks like`;
  return exports.generateCompletion(systemPrompt, `Question: ${question}\nStudent Answer: ${answer}`, { skipCache: true });
};

// ─── Simulation Fallback ──────────────────────────────────────────────────────
function simulateEducationalAI(systemPrompt, userPrompt) {
  const promptLower = userPrompt.toLowerCase();

  if (promptLower.includes('quiz') || systemPrompt.includes('quiz master')) {
    return JSON.stringify({
      questions: [
        {
          question: "What does DBMS stand for? (Offline Mode)",
          type: "mcq",
          options: ["Database Management System", "Data Binary Management Service", "Distributed Block Memory System", "Database Module Store"],
          answer: "Database Management System",
          explanation: "DBMS stands for Database Management System — software that manages storage, retrieval, and manipulation of data."
        },
        {
          question: "A primary key can contain NULL values.",
          type: "tf",
          options: ["True", "False"],
          answer: "False",
          explanation: "Primary keys must be unique and NOT NULL. They uniquely identify each row in a table."
        },
        {
          question: "Which normal form removes transitive dependencies?",
          type: "mcq",
          options: ["1NF", "2NF", "3NF", "BCNF"],
          answer: "3NF",
          explanation: "Third Normal Form (3NF) removes transitive dependencies — non-key attributes depending on other non-key attributes."
        },
        {
          question: "Explain the purpose of indexing in databases.",
          type: "short",
          options: [],
          answer: "Indexes create a separate data structure (like a B-Tree) that allows faster data retrieval without scanning the entire table.",
          explanation: "Indexing trades storage space for query speed improvements."
        },
        {
          question: "ACID transactions guarantee data reliability.",
          type: "tf",
          options: ["True", "False"],
          answer: "True",
          explanation: "ACID (Atomicity, Consistency, Isolation, Durability) ensures reliable database transactions."
        }
      ]
    });
  }

  if (promptLower.includes('flashcard') || systemPrompt.includes('flashcard')) {
    return JSON.stringify({
      flashcards: [
        { front: "ACID Transactions", back: "Atomicity, Consistency, Isolation, Durability — 4 properties guaranteeing reliable database transactions." },
        { front: "BCNF", back: "Boyce-Codd Normal Form — stronger than 3NF; every determinant must be a candidate key." },
        { front: "Paging vs Segmentation", back: "Paging: fixed-size memory blocks. Segmentation: variable-size logical units. Both manage virtual memory." },
        { front: "TCP 3-Way Handshake", back: "SYN → SYN-ACK → ACK. Establishes a reliable connection before data transfer." },
        { front: "Race Condition", back: "A bug where output depends on the timing/order of uncontrolled concurrent threads." },
        { front: "Deadlock", back: "Two or more processes permanently blocked waiting for resources held by each other in a circular chain." }
      ]
    });
  }

  if (promptLower.includes('roadmap') || systemPrompt.includes('roadmap')) {
    return `## Week 1: Foundations\n- **Day 1-2**: Core concepts and terminology\n- **Day 3-5**: Key algorithms and data structures\n- **Day 6-7**: Practice problems\n*Milestone*: Complete fundamentals review\n\n## Week 2: Intermediate Topics\n- **Day 8-10**: Advanced concepts\n- **Day 11-14**: Applied exercises\n*Milestone*: Build a practice project\n\n## Week 3-4: Mastery\n- **Day 15-21**: Deep dives and edge cases\n- **Day 22-28**: Mock tests and revision\n- **Day 29-30**: Final review and exam simulation\n*Milestone*: Ready for interviews/exams`;
  }

  if (promptLower.includes('summarize') || promptLower.includes('summary') || systemPrompt.includes('summarizer')) {
    return `### Short Summary\nThis material covers foundational concepts in computer science including database systems, operating systems, and networking protocols.\n\n### Key Points\n- ACID compliance ensures transaction reliability\n- Normalization (1NF-3NF) reduces data redundancy\n- Indexing (B-Trees) speeds up query performance\n- Virtual memory extends available RAM through paging\n- TCP provides reliable, ordered data transmission\n\n### Detailed Summary\nRelational databases organize data in tables linked via primary and foreign keys. Schema normalization progressively eliminates redundancy: 1NF ensures atomic values, 2NF removes partial dependencies, 3NF removes transitive dependencies. ACID transactions use locking protocols (2PL) to prevent concurrent anomalies. Operating systems manage processes, memory, and I/O through abstractions like virtual memory, scheduling algorithms, and file systems.`;
  }

  return `### StudyHub AI (Offline Mode)\n\nRegarding your question about **"${userPrompt.substring(0, 100)}"**:\n\nI'm currently running in offline simulation mode. Connect a Groq API key in the backend \`.env\` file to get full AI responses powered by **llama-3.3-70b-versatile**.\n\n**Quick study tip**: Break complex topics into smaller subtopics, use the Pomodoro timer for focused sessions, and generate flashcards from your notes for active recall practice.`;
}

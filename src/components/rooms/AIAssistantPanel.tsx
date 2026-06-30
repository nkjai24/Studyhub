import { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { 
  Sparkles, MessageSquare, BookOpen, Layers, Milestone, 
  HelpCircle, CheckCircle2, History, AlertTriangle,
  RefreshCw, FileText, Send, Loader2, ArrowLeft, ArrowRight,
  RotateCcw, ChevronDown, ChevronUp, Clock
} from 'lucide-react';
import { cn } from '@/lib/utils';
import api from '@/services/api';
import { toast } from 'sonner';
import { useAuthStore } from '@/stores/useAuthStore';

interface AIAssistantPanelProps {
  roomId: string;
}

interface PdfResource {
  _id: string;
  name: string;
}

interface QuizQuestion {
  id?: string;
  question: string;
  type: 'mcq' | 'tf' | 'short';
  options: string[];
  answer: string;
  explanation?: string;
}

interface Flashcard {
  front: string;
  back: string;
}

interface SavedDeck {
  _id: string;
  title: string;
  roomId: string;
  cardCount: number;
  createdAt: string;
}

interface SavedRoadmap {
  _id: string;
  subject: string;
  goal: string;
  duration: number;
  createdAt: string;
}

type Mode = 'chat' | 'summary' | 'quiz' | 'flashcards' | 'roadmap';

// Rate limit banner
function RateLimitBanner({ onDismiss }: { onDismiss: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="mx-0 mb-3 p-3 rounded-xl bg-orange-500/10 border border-orange-500/30 flex items-start gap-2.5"
    >
      <AlertTriangle className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
      <div className="flex-1">
        <p className="text-[10px] font-black uppercase tracking-wider text-orange-400">AI Limit Reached</p>
        <p className="text-[10px] text-orange-300/70 mt-0.5">30 AI requests per hour. Limit resets at the top of the hour.</p>
      </div>
      <button onClick={onDismiss} className="text-orange-400/50 hover:text-orange-400 text-xs">✕</button>
    </motion.div>
  );
}

export function AIAssistantPanel({ roomId }: AIAssistantPanelProps) {
  const { user } = useAuthStore();

  const [mode, setMode] = useState<Mode>('chat');
  const [pdfs, setPdfs] = useState<PdfResource[]>([]);
  const [selectedPdf, setSelectedPdf] = useState<string>('');
  const [isProcessingPdf, setIsProcessingPdf] = useState(false);
  const [isRateLimited, setIsRateLimited] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Chat state
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);

  // Summary state
  const [summary, setSummary] = useState('');
  const [isSummaryLoading, setIsSummaryLoading] = useState(false);

  // Quiz state
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizLength, setQuizLength] = useState<5 | 10 | 20>(5);
  const [isQuizLoading, setIsQuizLoading] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [shortAnswers, setShortAnswers] = useState<Record<string, string>>({});
  const [showQuizResults, setShowQuizResults] = useState(false);
  const [expandedExplanations, setExpandedExplanations] = useState<Record<string, boolean>>({});

  // Flashcards state
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [activeCardIdx, setActiveCardIdx] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const [isCardsLoading, setIsCardsLoading] = useState(false);
  const [savedDecks, setSavedDecks] = useState<SavedDeck[]>([]);
  const [showDecks, setShowDecks] = useState(false);

  // Roadmap state
  const [roadmapSubject, setRoadmapSubject] = useState('');
  const [roadmapGoal, setRoadmapGoal] = useState('');
  const [roadmapDuration, setRoadmapDuration] = useState('30');
  const [roadmapResult, setRoadmapResult] = useState('');
  const [isRoadmapLoading, setIsRoadmapLoading] = useState(false);
  const [savedRoadmaps, setSavedRoadmaps] = useState<SavedRoadmap[]>([]);
  const [showRoadmaps, setShowRoadmaps] = useState(false);

  // ─── Data Fetching ───────────────────────────────────────────────────────────
  const fetchRoomPdfs = useCallback(async () => {
    try {
      const { data } = await api.get(`/rooms/${roomId}/resources`, { params: { type: 'pdf' } });
      if (Array.isArray(data)) setPdfs(data);
    } catch { /* skip */ }
  }, [roomId]);

  const fetchSavedDecks = useCallback(async () => {
    try {
      const { data } = await api.get('/ai/flashcard-decks');
      if (data.success) setSavedDecks(data.decks);
    } catch { /* skip */ }
  }, []);

  const fetchSavedRoadmaps = useCallback(async () => {
    try {
      const { data } = await api.get('/ai/roadmaps');
      if (data.success) setSavedRoadmaps(data.roadmaps);
    } catch { /* skip */ }
  }, []);

  useEffect(() => { fetchRoomPdfs(); }, [fetchRoomPdfs]);
  useEffect(() => { if (mode === 'flashcards') fetchSavedDecks(); }, [mode, fetchSavedDecks]);
  useEffect(() => { if (mode === 'roadmap') fetchSavedRoadmaps(); }, [mode, fetchSavedRoadmaps]);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  // ─── Shared 429 handler ──────────────────────────────────────────────────────
  const handle429 = (err: any): boolean => {
    if (err?.response?.status === 429) {
      setIsRateLimited(true);
      return true;
    }
    return false;
  };

  // ─── Handlers ────────────────────────────────────────────────────────────────
  const handleProcessPdf = async (resId: string) => {
    try {
      setIsProcessingPdf(true);
      toast.info('Extracting and indexing PDF content…');
      await api.post(`/ai/process-pdf/${resId}`);
      toast.success('PDF indexed! You can now ask questions about it.');
    } catch {
      toast.error('Failed to process PDF. Ensure it contains readable text.');
    } finally {
      setIsProcessingPdf(false);
    }
  };

  const handleSendChat = async () => {
    if (!chatInput.trim() || isChatLoading) return;
    const userMsg = chatInput.trim();
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setChatInput('');
    setIsChatLoading(true);

    try {
      let data: any;
      if (selectedPdf) {
        // PDF-scoped Q&A
        const res = await api.post('/ai/qa', { roomId, resourceId: selectedPdf, question: userMsg });
        data = { response: res.data.answer };
      } else {
        // General AI chat
        const res = await api.post('/ai/chat', { message: userMsg });
        data = res.data;
      }
      setMessages(prev => [...prev, { role: 'assistant', content: data.response || data.answer || '' }]);
    } catch (err: any) {
      if (!handle429(err)) toast.error('AI service error. Please try again.');
      setMessages(prev => [...prev, { role: 'assistant', content: '_AI service temporarily unavailable. Please try again._' }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleGenerateSummary = async () => {
    try {
      setIsSummaryLoading(true);
      const { data } = await api.post('/ai/summarize-notes', { roomId });
      setSummary(data.summary);
    } catch (err: any) {
      if (!handle429(err)) toast.error(err?.response?.data?.message || 'No notes available to summarize');
    } finally {
      setIsSummaryLoading(false);
    }
  };

  const handleGenerateQuiz = async () => {
    try {
      setIsQuizLoading(true);
      setShowQuizResults(false);
      setSelectedAnswers({});
      setShortAnswers({});
      setExpandedExplanations({});
      const { data } = await api.post('/ai/generate-quiz', {
        roomId,
        resourceId: selectedPdf || undefined,
        numQuestions: quizLength
      });
      const questions = data.questions || data.quiz || [];
      setQuizQuestions(questions);
    } catch (err: any) {
      if (!handle429(err)) toast.error('Failed to generate quiz');
    } finally {
      setIsQuizLoading(false);
    }
  };

  const handleGenerateFlashcards = async () => {
    try {
      setIsCardsLoading(true);
      const { data } = await api.post('/ai/generate-flashcards', {
        roomId,
        resourceId: selectedPdf || undefined
      });
      if (data.flashcards) {
        setFlashcards(data.flashcards);
        setActiveCardIdx(0);
        setIsCardFlipped(false);
        if (data.deckId) {
          toast.success('Flashcard deck saved!');
          fetchSavedDecks();
        }
      }
    } catch (err: any) {
      if (!handle429(err)) toast.error('Failed to generate flashcards');
    } finally {
      setIsCardsLoading(false);
    }
  };

  const handleLoadDeck = async (deckId: string) => {
    try {
      const { data } = await api.get(`/ai/flashcard-decks/${deckId}`);
      if (data.deck) {
        setFlashcards(data.deck.cards);
        setActiveCardIdx(0);
        setIsCardFlipped(false);
        setShowDecks(false);
        toast.success(`Loaded "${data.deck.title}"`);
      }
    } catch {
      toast.error('Failed to load deck');
    }
  };

  const handleGenerateRoadmap = async () => {
    if (!roadmapSubject.trim() || !roadmapGoal.trim()) {
      toast.error('Please enter a subject and a goal');
      return;
    }
    try {
      setIsRoadmapLoading(true);
      const { data } = await api.post('/ai/generate-roadmap', {
        subject: roadmapSubject,
        goal: roadmapGoal,
        duration: parseInt(roadmapDuration) || 30
      });
      setRoadmapResult(data.roadmap);
      if (data.roadmapId) {
        toast.success('Roadmap saved!');
        fetchSavedRoadmaps();
      }
    } catch (err: any) {
      if (!handle429(err)) toast.error('Failed to generate study roadmap');
    } finally {
      setIsRoadmapLoading(false);
    }
  };

  const handleLoadRoadmap = async (roadmapId: string) => {
    try {
      const { data } = await api.get(`/ai/roadmaps/${roadmapId}`);
      if (data.roadmap) {
        setRoadmapSubject(data.roadmap.subject);
        setRoadmapGoal(data.roadmap.goal);
        setRoadmapDuration(String(data.roadmap.duration));
        setRoadmapResult(data.roadmap.roadmap);
        setShowRoadmaps(false);
        toast.success('Roadmap loaded!');
      }
    } catch {
      toast.error('Failed to load roadmap');
    }
  };

  const quizScore = () => {
    let correct = 0;
    quizQuestions.forEach(q => {
      if (q.type !== 'short' && selectedAnswers[q.id || q.question] === q.answer) correct++;
    });
    return correct;
  };

  // ─── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="flex-1 flex flex-col bg-[#020617] rounded-3xl border border-white/5 overflow-hidden shadow-2xl p-6 relative min-h-[500px]">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center text-primary">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black uppercase tracking-widest text-white italic">AI Study Companion</h2>
            <p className="text-[10px] text-muted-foreground">Powered by Groq · llama-3.3-70b-versatile</p>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {(['chat', 'summary', 'quiz', 'flashcards', 'roadmap'] as const).map(m => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={cn(
                "px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all whitespace-nowrap",
                mode === m ? "bg-primary text-white shadow-lg shadow-primary/20" : "bg-card text-slate-400 hover:text-white hover:bg-white/5"
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Rate Limit Banner */}
      <AnimatePresence>
        {isRateLimited && <RateLimitBanner onDismiss={() => setIsRateLimited(false)} />}
      </AnimatePresence>

      {/* PDF Source Selector */}
      {['chat', 'quiz', 'flashcards'].includes(mode) && (
        <div className="py-3 border-b border-white/5 flex flex-wrap items-center gap-3 bg-white/[0.01] px-4 -mx-6 text-xs text-muted-foreground">
          <BookOpen className="w-4 h-4 text-primary" />
          <span>Source:</span>
          <select
            value={selectedPdf}
            onChange={e => {
              setSelectedPdf(e.target.value);
              if (e.target.value) handleProcessPdf(e.target.value);
            }}
            className="bg-card border border-white/10 rounded-xl text-xs px-3 py-1.5 text-white outline-none cursor-pointer focus:border-primary max-w-xs"
          >
            <option value="">Room Notes & Documents (Default)</option>
            {pdfs.map(pdf => (
              <option key={pdf._id} value={pdf._id}>{pdf.name}</option>
            ))}
          </select>
          {isProcessingPdf && (
            <span className="flex items-center gap-1.5 text-primary text-[10px] font-bold animate-pulse">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Indexing PDF…
            </span>
          )}
        </div>
      )}

      {/* ── Mode Bodies ─────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-h-0 py-4 overflow-hidden">

        {/* A. Chat */}
        {mode === 'chat' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto space-y-3 custom-scrollbar pr-2 mb-4">
              {messages.length === 0 && (
                <div className="text-center py-16 opacity-30">
                  <MessageSquare className="w-12 h-12 mx-auto mb-3 text-slate-500" />
                  <p className="text-xs font-black uppercase tracking-widest">
                    {selectedPdf ? 'Ask questions about the selected PDF' : 'Ask anything — general chat or room notes Q&A'}
                  </p>
                </div>
              )}
              {messages.map((m, idx) => (
                <div key={idx} className={cn("flex flex-col gap-1", m.role === 'user' ? 'items-end' : 'items-start')}>
                  <span className="text-[9px] font-black uppercase tracking-wider text-slate-500">
                    {m.role === 'user' ? (user?.displayName || 'You') : '✦ AI'}
                  </span>
                  <div className={cn(
                    "px-4 py-2.5 rounded-2xl text-xs max-w-[88%] leading-relaxed",
                    m.role === 'user'
                      ? 'bg-primary/20 border border-primary/30 text-white'
                      : 'bg-card border border-white/5 text-slate-300 prose prose-invert prose-xs'
                  )}>
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                  </div>
                </div>
              ))}
              {isChatLoading && (
                <div className="flex flex-col gap-1 items-start">
                  <span className="text-[9px] font-black uppercase tracking-wider text-slate-500">✦ AI</span>
                  <div className="px-4 py-2.5 rounded-2xl bg-card border border-white/5 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    <span className="text-xs text-muted-foreground">Thinking…</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="flex gap-2 border-t border-white/5 pt-3 shrink-0">
              <input
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSendChat()}
                placeholder={selectedPdf ? 'Ask about the PDF…' : 'Ask anything…'}
                className="flex-1 bg-card border border-white/10 rounded-xl px-4 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-primary/50"
                disabled={isChatLoading}
              />
              <button
                onClick={handleSendChat}
                disabled={isChatLoading || !chatInput.trim()}
                className="w-10 h-10 bg-primary hover:bg-primary/90 disabled:opacity-40 text-white rounded-xl flex items-center justify-center shrink-0 shadow-lg shadow-primary/20 transition-all"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* B. Summary */}
        {mode === 'summary' && (
          <div className="flex-1 flex flex-col overflow-y-auto custom-scrollbar pr-2">
            <div className="flex justify-between items-center mb-4 shrink-0">
              <span className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Collaborative Notes Summarizer</span>
              <button
                onClick={handleGenerateSummary}
                disabled={isSummaryLoading}
                className="px-4 py-2 bg-primary hover:bg-primary/90 disabled:opacity-40 text-white rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-1.5 transition-all"
              >
                {isSummaryLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                Summarize Notes
              </button>
            </div>

            {summary ? (
              <div className="p-5 rounded-2xl bg-card border border-white/5 text-slate-300 text-xs leading-relaxed prose prose-invert max-w-none">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{summary}</ReactMarkdown>
              </div>
            ) : (
              <div className="text-center py-20 opacity-30">
                <FileText className="w-12 h-12 mx-auto mb-3" />
                <p className="text-xs font-black uppercase tracking-widest">Click summarize to compile structured study notes</p>
              </div>
            )}
          </div>
        )}

        {/* C. Quiz */}
        {mode === 'quiz' && (
          <div className="flex-1 flex flex-col overflow-y-auto custom-scrollbar pr-2">
            {quizQuestions.length === 0 ? (
              <div className="text-center py-16">
                <HelpCircle className="w-12 h-12 mx-auto mb-4 opacity-30 text-slate-500" />
                <h4 className="text-xs font-black uppercase tracking-widest text-white mb-2">Practice Quiz Generator</h4>
                <p className="text-xs text-muted-foreground max-w-xs mx-auto mb-5">
                  Generate MCQ, True/False, and short-answer questions from your notes or PDF.
                </p>
                <div className="flex items-center justify-center gap-3">
                  <select
                    value={quizLength}
                    onChange={e => setQuizLength(parseInt(e.target.value) as any)}
                    className="bg-card border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white"
                  >
                    <option value={5}>5 Questions</option>
                    <option value={10}>10 Questions</option>
                    <option value={20}>20 Questions</option>
                  </select>
                  <button
                    onClick={handleGenerateQuiz}
                    disabled={isQuizLoading}
                    className="px-4 py-2 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 disabled:opacity-40 transition-all"
                  >
                    {isQuizLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    Generate Quiz
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between shrink-0">
                  <span className="text-[10px] font-black uppercase text-slate-500">
                    Quiz · {quizQuestions.length} Questions
                    {showQuizResults && ` · Score: ${quizScore()}/${quizQuestions.filter(q => q.type !== 'short').length}`}
                  </span>
                  <div className="flex gap-2">
                    <button onClick={handleGenerateQuiz} disabled={isQuizLoading} className="text-[10px] text-primary hover:underline font-bold flex items-center gap-1">
                      <RotateCcw className="w-3 h-3" /> New
                    </button>
                    <button onClick={() => setQuizQuestions([])} className="text-[10px] text-slate-400 hover:text-white">Reset</button>
                  </div>
                </div>

                <div className="space-y-4">
                  {quizQuestions.map((q, idx) => {
                    const qKey = q.id || q.question;
                    return (
                      <div key={qKey} className="p-4 rounded-2xl bg-card border border-white/5">
                        <div className="flex items-start gap-2 mb-3">
                          <span className="text-[9px] font-black text-primary bg-primary/10 rounded-lg px-2 py-0.5 shrink-0 mt-0.5">
                            {q.type.toUpperCase()}
                          </span>
                          <p className="text-xs font-bold text-white">Q{idx + 1}. {q.question}</p>
                        </div>

                        {(q.type === 'mcq' || q.type === 'tf') && (
                          <div className="grid gap-2">
                            {q.options.map(opt => {
                              const isSelected = selectedAnswers[qKey] === opt;
                              const isCorrect = q.answer === opt;
                              return (
                                <button
                                  key={opt}
                                  onClick={() => !showQuizResults && setSelectedAnswers(prev => ({ ...prev, [qKey]: opt }))}
                                  className={cn(
                                    "w-full text-left p-2.5 rounded-xl text-xs border transition-all",
                                    showQuizResults
                                      ? isCorrect
                                        ? "bg-green-500/10 border-green-500/30 text-green-400 font-bold"
                                        : isSelected
                                          ? "bg-red-500/10 border-red-500/30 text-red-400"
                                          : "bg-white/[0.01] border-white/5 text-slate-500"
                                      : isSelected
                                        ? "bg-primary/20 border-primary/40 text-primary font-bold"
                                        : "bg-white/[0.01] border-white/5 text-slate-300 hover:bg-white/5"
                                  )}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {q.type === 'short' && (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={shortAnswers[qKey] || ''}
                              onChange={e => !showQuizResults && setShortAnswers(prev => ({ ...prev, [qKey]: e.target.value }))}
                              placeholder="Type your answer…"
                              className="w-full bg-background border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                              disabled={showQuizResults}
                            />
                            {showQuizResults && (
                              <p className="text-[10px] text-green-400 font-bold bg-green-500/10 border border-green-500/20 p-2 rounded-lg">
                                Model Answer: {q.answer}
                              </p>
                            )}
                          </div>
                        )}

                        {/* Explanation (after submission) */}
                        {showQuizResults && q.explanation && (
                          <div className="mt-2">
                            <button
                              onClick={() => setExpandedExplanations(prev => ({ ...prev, [qKey]: !prev[qKey] }))}
                              className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-primary/70 hover:text-primary"
                            >
                              {expandedExplanations[qKey] ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              {expandedExplanations[qKey] ? 'Hide' : 'Show'} Explanation
                            </button>
                            {expandedExplanations[qKey] && (
                              <p className="mt-1.5 text-[10px] text-slate-400 bg-white/[0.02] rounded-lg p-2 border border-white/5 leading-relaxed">
                                {q.explanation}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {!showQuizResults ? (
                  <button
                    onClick={() => setShowQuizResults(true)}
                    className="w-full py-3 bg-primary hover:bg-primary/90 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all"
                  >
                    Submit & Grade Answers
                  </button>
                ) : (
                  <div className="p-4 rounded-2xl bg-primary/5 border border-primary/20 text-center">
                    <CheckCircle2 className="w-8 h-8 text-primary mx-auto mb-2" />
                    <p className="text-sm font-black text-white">
                      {quizScore()} / {quizQuestions.filter(q => q.type !== 'short').length} Correct
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-1 mb-3">
                      {quizScore() === quizQuestions.filter(q => q.type !== 'short').length ? '🎉 Perfect score!' : 'Review explanations above'}
                    </p>
                    <div className="flex gap-2">
                      <button onClick={handleGenerateQuiz} className="flex-1 py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-1">
                        <RefreshCw className="w-3.5 h-3.5" /> New Quiz
                      </button>
                      <button onClick={() => setQuizQuestions([])} className="px-5 py-2 bg-card border border-white/10 text-white rounded-xl text-xs font-black uppercase">
                        Close
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* D. Flashcards */}
        {mode === 'flashcards' && (
          <div className="flex-1 flex flex-col overflow-y-auto custom-scrollbar">
            {/* Saved Decks Toggle */}
            {savedDecks.length > 0 && (
              <div className="mb-3 shrink-0">
                <button
                  onClick={() => setShowDecks(!showDecks)}
                  className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-primary/70 hover:text-primary transition-colors"
                >
                  <History className="w-3.5 h-3.5" />
                  {showDecks ? 'Hide' : 'Load'} Saved Decks ({savedDecks.length})
                  {showDecks ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
                <AnimatePresence>
                  {showDecks && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-2 space-y-1.5 overflow-hidden"
                    >
                      {savedDecks.map(deck => (
                        <button
                          key={deck._id}
                          onClick={() => handleLoadDeck(deck._id)}
                          className="w-full flex items-center justify-between p-2.5 rounded-xl bg-card border border-white/5 hover:border-primary/30 text-left transition-all group"
                        >
                          <span className="text-[10px] font-bold text-white group-hover:text-primary">{deck.title}</span>
                          <span className="text-[9px] text-slate-500">{deck.cardCount} cards</span>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {flashcards.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
                <Layers className="w-12 h-12 mx-auto mb-4 opacity-30 text-slate-500" />
                <h4 className="text-xs font-black uppercase tracking-widest text-white mb-2">Interactive Flashcards</h4>
                <p className="text-xs text-muted-foreground max-w-xs mx-auto mb-5">
                  Convert notes or PDFs into double-sided flashcards. Decks are saved automatically.
                </p>
                <button
                  onClick={handleGenerateFlashcards}
                  disabled={isCardsLoading}
                  className="px-5 py-2.5 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 mx-auto disabled:opacity-40 transition-all"
                >
                  {isCardsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  Generate Deck
                </button>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center">
                <div className="w-full max-w-md flex flex-col items-center">
                  {/* Progress */}
                  <div className="flex justify-between items-center w-full mb-3 text-[10px] text-muted-foreground uppercase font-black">
                    <span>Card {activeCardIdx + 1} of {flashcards.length}</span>
                    <div className="flex gap-2">
                      <button
                        onClick={handleGenerateFlashcards}
                        disabled={isCardsLoading}
                        className="flex items-center gap-1 text-primary hover:underline"
                      >
                        <RotateCcw className="w-3 h-3" /> New Deck
                      </button>
                      <button onClick={() => setFlashcards([])} className="text-slate-500 hover:text-white">Clear</button>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-1 bg-white/5 rounded-full mb-4">
                    <div
                      className="h-full bg-primary rounded-full transition-all"
                      style={{ width: `${((activeCardIdx + 1) / flashcards.length) * 100}%` }}
                    />
                  </div>

                  {/* Flip Card */}
                  <div
                    onClick={() => setIsCardFlipped(!isCardFlipped)}
                    className="w-full h-52 bg-card border border-white/10 rounded-2xl flex items-center justify-center p-6 text-center cursor-pointer transition-all hover:border-primary/40 relative select-none shadow-xl"
                  >
                    <AnimatePresence mode="wait">
                      {!isCardFlipped ? (
                        <motion.div key="front" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center gap-3">
                          <span className="text-[8px] font-black uppercase tracking-widest text-primary/50">Term</span>
                          <p className="text-sm font-black text-white leading-snug">{flashcards[activeCardIdx].front}</p>
                          <p className="absolute bottom-3 left-0 right-0 text-[8px] font-black uppercase tracking-widest text-slate-600">Click to flip</p>
                        </motion.div>
                      ) : (
                        <motion.div key="back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center gap-3">
                          <span className="text-[8px] font-black uppercase tracking-widest text-accent/50">Definition</span>
                          <p className="text-xs text-slate-300 leading-relaxed font-medium">{flashcards[activeCardIdx].back}</p>
                          <p className="absolute bottom-3 left-0 right-0 text-[8px] font-black uppercase tracking-widest text-primary">Click to flip back</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Controls */}
                  <div className="flex gap-4 mt-5">
                    <button
                      disabled={activeCardIdx === 0}
                      onClick={() => { setActiveCardIdx(v => v - 1); setIsCardFlipped(false); }}
                      className="p-2.5 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 text-white disabled:opacity-30 transition-all"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setIsCardFlipped(!isCardFlipped)}
                      className="px-4 py-2 bg-primary/10 border border-primary/20 text-primary rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-primary/20 transition-all"
                    >
                      Flip
                    </button>
                    <button
                      disabled={activeCardIdx === flashcards.length - 1}
                      onClick={() => { setActiveCardIdx(v => v + 1); setIsCardFlipped(false); }}
                      className="p-2.5 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 text-white disabled:opacity-30 transition-all"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* E. Study Roadmap */}
        {mode === 'roadmap' && (
          <div className="flex-1 flex flex-col overflow-y-auto custom-scrollbar pr-2">
            {/* Saved Roadmaps Toggle */}
            {savedRoadmaps.length > 0 && (
              <div className="mb-3 shrink-0">
                <button
                  onClick={() => setShowRoadmaps(!showRoadmaps)}
                  className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-primary/70 hover:text-primary transition-colors"
                >
                  <History className="w-3.5 h-3.5" />
                  {showRoadmaps ? 'Hide' : 'Load'} Saved Roadmaps ({savedRoadmaps.length})
                  {showRoadmaps ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
                <AnimatePresence>
                  {showRoadmaps && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-2 space-y-1.5 overflow-hidden"
                    >
                      {savedRoadmaps.map(r => (
                        <button
                          key={r._id}
                          onClick={() => handleLoadRoadmap(r._id)}
                          className="w-full flex items-center justify-between p-2.5 rounded-xl bg-card border border-white/5 hover:border-primary/30 text-left transition-all group"
                        >
                          <div>
                            <p className="text-[10px] font-bold text-white group-hover:text-primary">{r.subject}</p>
                            <p className="text-[9px] text-slate-500">{r.goal}</p>
                          </div>
                          <div className="flex items-center gap-1 text-[9px] text-slate-500">
                            <Clock className="w-3 h-3" /> {r.duration}d
                          </div>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {!roadmapResult ? (
              <div className="space-y-4 max-w-md mx-auto w-full">
                <div className="text-center mb-4">
                  <Milestone className="w-12 h-12 mx-auto mb-3 opacity-30 text-slate-500" />
                  <h4 className="text-xs font-black uppercase tracking-widest text-white">Study Roadmap Generator</h4>
                  <p className="text-[10px] text-muted-foreground mt-0.5">Generate a structured day-by-day study plan with weekly milestones. Saved automatically.</p>
                </div>

                <div className="space-y-2">
                  <input
                    type="text"
                    value={roadmapSubject}
                    onChange={e => setRoadmapSubject(e.target.value)}
                    placeholder="Subject (e.g. Operating Systems)"
                    className="w-full bg-card border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-primary/50"
                  />
                  <input
                    type="text"
                    value={roadmapGoal}
                    onChange={e => setRoadmapGoal(e.target.value)}
                    placeholder="Goal (e.g. Placement Interview, Semester Exam)"
                    className="w-full bg-card border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-primary/50"
                  />
                  <select
                    value={roadmapDuration}
                    onChange={e => setRoadmapDuration(e.target.value)}
                    className="w-full bg-card border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="15">15 Days</option>
                    <option value="30">30 Days</option>
                    <option value="60">60 Days</option>
                    <option value="90">90 Days</option>
                  </select>
                </div>

                <button
                  onClick={handleGenerateRoadmap}
                  disabled={isRoadmapLoading}
                  className="w-full py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-1.5 disabled:opacity-40 transition-all"
                >
                  {isRoadmapLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  Generate Roadmap
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex justify-between items-center shrink-0">
                  <div>
                    <span className="text-[10px] font-black uppercase text-slate-500">Study Roadmap</span>
                    <p className="text-[9px] text-slate-600">{roadmapSubject} · {roadmapDuration} Days</p>
                  </div>
                  <button
                    onClick={() => setRoadmapResult('')}
                    className="text-xs text-primary hover:underline font-bold"
                  >
                    New Plan
                  </button>
                </div>
                <div className="p-5 rounded-2xl bg-card border border-white/5 text-slate-300 text-xs leading-relaxed prose prose-invert max-w-none">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{roadmapResult}</ReactMarkdown>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

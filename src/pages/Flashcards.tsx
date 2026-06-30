import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '@/services/api';
import { 
  Layers, Plus, Trash2, X, Edit3, ChevronRight, ArrowLeft, 
  ArrowRight, BookOpen, Globe, Lock, RotateCcw, CheckCircle2,
  XCircle, Clock, BarChart2, Loader2, Hash
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface Card {
  _id: string;
  front: string;
  back: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

interface Deck {
  _id: string;
  title: string;
  subject: string;
  isPublic: boolean;
  userId: { displayName: string; avatarUrl?: string } | string;
  studyCount: number;
  lastStudied: string | null;
  averageScore: number;
  cards?: Card[];
  createdAt: string;
}

interface Progress {
  total: number;
  due: number;
  byDifficulty: { easy: number; medium: number; hard: number };
  studyCount: number;
  lastStudied: string | null;
  averageScore: number;
}

const DIFF_COLORS = {
  easy: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  medium: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  hard: 'text-red-400 bg-red-500/10 border-red-500/20',
};

export default function Flashcards() {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'list' | 'study' | 'progress'>('list');
  const [activeDeck, setActiveDeck] = useState<Deck | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [sessionResults, setSessionResults] = useState<{ cardId: string; correct: boolean }[]>([]);
  const [sessionDone, setSessionDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Modals
  const [showCreateDeck, setShowCreateDeck] = useState(false);
  const [showAddCard, setShowAddCard] = useState(false);
  const [deckForm, setDeckForm] = useState({ title: '', subject: '', isPublic: false });
  const [cardForms, setCardForms] = useState([{ front: '', back: '', difficulty: 'medium' }]);
  const [saving, setSaving] = useState(false);

  const fetchDecks = useCallback(async () => {
    try {
      const { data } = await api.get('/flashcards');
      setDecks(data.decks || []);
    } catch { toast.error('Failed to load decks'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchDecks(); }, [fetchDecks]);

  const fetchProgress = async (deckId: string) => {
    try {
      const { data } = await api.get(`/flashcards/${deckId}/progress`);
      setProgress(data);
    } catch { /* skip */ }
  };

  const openStudy = async (deck: Deck) => {
    try {
      const { data } = await api.get(`/flashcards/${deck._id}`);
      const fullDeck = data.deck;
      if (!fullDeck.cards || fullDeck.cards.length === 0) {
        toast.error('No cards in this deck. Add some cards first.');
        return;
      }
      setActiveDeck(fullDeck);
      setCardIdx(0);
      setFlipped(false);
      setSessionResults([]);
      setSessionDone(false);
      await fetchProgress(deck._id);
      setView('study');
    } catch { toast.error('Failed to load deck'); }
  };

  const handleFlip = () => setFlipped(v => !v);

  const handleAnswer = (correct: boolean) => {
    if (!activeDeck?.cards) return;
    const card = activeDeck.cards[cardIdx];
    setSessionResults(prev => [...prev, { cardId: card._id, correct }]);
    if (cardIdx < activeDeck.cards.length - 1) {
      setCardIdx(v => v + 1);
      setFlipped(false);
    } else {
      setSessionDone(true);
    }
  };

  const handleSubmitSession = async () => {
    if (!activeDeck || sessionResults.length === 0) return;
    setSubmitting(true);
    try {
      await api.post(`/flashcards/${activeDeck._id}/study`, { results: sessionResults });
      const correct = sessionResults.filter(r => r.correct).length;
      const score = Math.round((correct / sessionResults.length) * 100);
      toast.success(`Session complete! Score: ${score}%`);
      fetchDecks();
      setView('list');
    } catch { toast.error('Failed to save session'); }
    finally { setSubmitting(false); }
  };

  const handleCreateDeck = async () => {
    if (!deckForm.title.trim()) { toast.error('Title required'); return; }
    setSaving(true);
    try {
      await api.post('/flashcards', deckForm);
      toast.success('Deck created!');
      setShowCreateDeck(false);
      setDeckForm({ title: '', subject: '', isPublic: false });
      fetchDecks();
    } catch { toast.error('Failed to create deck'); }
    finally { setSaving(false); }
  };

  const handleAddCards = async () => {
    if (!activeDeck) return;
    const validCards = cardForms.filter(c => c.front.trim() && c.back.trim());
    if (validCards.length === 0) { toast.error('Add at least one card with front and back'); return; }
    setSaving(true);
    try {
      await api.post(`/flashcards/${activeDeck._id}/cards`, { cards: validCards });
      toast.success(`${validCards.length} card(s) added!`);
      setShowAddCard(false);
      setCardForms([{ front: '', back: '', difficulty: 'medium' }]);
      fetchDecks();
    } catch { toast.error('Failed to add cards'); }
    finally { setSaving(false); }
  };

  const handleDeleteDeck = async (id: string) => {
    if (!confirm('Delete this deck and all its cards?')) return;
    try {
      await api.delete(`/flashcards/${id}`);
      setDecks(prev => prev.filter(d => d._id !== id));
      toast.success('Deck deleted');
    } catch { toast.error('Failed to delete deck'); }
  };

  // ─── Study View ──────────────────────────────────────────────────────────────
  if (view === 'study' && activeDeck?.cards) {
    const cards = activeDeck.cards;
    const card = cards[cardIdx];

    if (sessionDone) {
      const correct = sessionResults.filter(r => r.correct).length;
      const score = Math.round((correct / sessionResults.length) * 100);
      return (
        <div className="flex flex-col h-full bg-[#020617] text-white items-center justify-center p-6">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center max-w-sm">
            <div className="w-20 h-20 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center mx-auto mb-4">
              <span className="text-3xl font-black text-primary">{score}%</span>
            </div>
            <h3 className="text-2xl font-black uppercase italic mb-1">Session Complete!</h3>
            <p className="text-slate-400 text-sm mb-2">{correct} / {sessionResults.length} correct</p>
            <div className="flex gap-2 mt-6">
              <button onClick={() => { setCardIdx(0); setFlipped(false); setSessionResults([]); setSessionDone(false); }}
                className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center gap-1">
                <RotateCcw className="w-3.5 h-3.5" /> Retry
              </button>
              <button onClick={handleSubmitSession} disabled={submitting}
                className="flex-1 py-2.5 bg-primary hover:bg-primary/90 disabled:opacity-40 rounded-xl text-xs font-black uppercase text-white transition-all">
                {submitting ? 'Saving…' : 'Save & Exit'}
              </button>
            </div>
          </motion.div>
        </div>
      );
    }

    return (
      <div className="flex flex-col h-full bg-[#020617] text-white overflow-hidden">
        <div className="h-14 px-6 flex items-center justify-between border-b border-white/5 shrink-0">
          <button onClick={() => setView('list')} className="flex items-center gap-2 text-slate-400 hover:text-white text-xs font-black uppercase tracking-widest transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <span className="text-[10px] font-black uppercase text-slate-500">{activeDeck.title} · {cardIdx + 1}/{cards.length}</span>
          <span className="text-[10px] font-black uppercase text-slate-600">
            ✓ {sessionResults.filter(r => r.correct).length} · ✗ {sessionResults.filter(r => !r.correct).length}
          </span>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center p-6">
          {/* Progress */}
          <div className="w-full max-w-lg mb-6">
            <div className="h-1 bg-white/5 rounded-full">
              <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${(cardIdx / cards.length) * 100}%` }} />
            </div>
          </div>

          {/* Card */}
          <motion.div
            key={`${cardIdx}-${flipped}`}
            initial={{ rotateY: 90, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            transition={{ duration: 0.2 }}
            onClick={handleFlip}
            className="w-full max-w-lg h-56 bg-card border border-white/10 rounded-3xl flex flex-col items-center justify-center p-8 text-center cursor-pointer hover:border-primary/30 transition-all select-none shadow-2xl"
          >
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-600 mb-3">
              {flipped ? 'Answer' : 'Question'}
            </span>
            <p className={cn("font-bold leading-snug", flipped ? "text-sm text-slate-300" : "text-lg text-white")}>
              {flipped ? card.back : card.front}
            </p>
            {!flipped && <p className="text-[9px] text-slate-600 mt-4">Click to reveal answer</p>}
          </motion.div>

          {/* Difficulty badge */}
          <div className="mt-3">
            <span className={cn("text-[9px] font-black uppercase tracking-wider px-2 py-1 rounded-lg border", DIFF_COLORS[card.difficulty])}>
              {card.difficulty}
            </span>
          </div>

          {/* Grade buttons (only show after flip) */}
          <AnimatePresence>
            {flipped && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex gap-4 mt-6">
                <button onClick={() => handleAnswer(false)}
                  className="flex flex-col items-center gap-1.5 px-6 py-3 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-2xl text-red-400 transition-all">
                  <XCircle className="w-5 h-5" />
                  <span className="text-[9px] font-black uppercase tracking-widest">Again</span>
                </button>
                <button onClick={() => handleAnswer(true)}
                  className="flex flex-col items-center gap-1.5 px-6 py-3 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 rounded-2xl text-emerald-400 transition-all">
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="text-[9px] font-black uppercase tracking-widest">Got It</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  }

  // ─── Deck List View ──────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full bg-[#020617] text-white overflow-hidden">
      <div className="h-14 px-6 flex items-center justify-between border-b border-white/5 bg-white/[0.02] shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
            <Layers className="w-4 h-4 text-violet-400" />
          </div>
          <h2 className="font-black text-lg uppercase tracking-tight italic">Flashcards</h2>
        </div>
        <button onClick={() => setShowCreateDeck(true)} className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-primary/90 transition-all">
          <Plus className="w-4 h-4" /> New Deck
        </button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
        {loading ? (
          <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
        ) : decks.length === 0 ? (
          <div className="text-center py-20 opacity-20">
            <Layers className="w-16 h-16 mx-auto mb-4" />
            <p className="text-sm font-black uppercase tracking-widest">No decks yet</p>
            <button onClick={() => setShowCreateDeck(true)} className="mt-4 px-4 py-2 bg-white/5 rounded-xl text-xs font-black uppercase hover:bg-white/10 transition-all opacity-100">
              Create your first deck
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-5xl mx-auto">
            <AnimatePresence initial={false}>
              {decks.map((deck, i) => (
                <motion.div
                  key={deck._id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: i * 0.04 }}
                  className="group bg-white/[0.03] border border-white/5 rounded-3xl p-5 flex flex-col gap-4 hover:border-primary/20 hover:bg-white/[0.05] transition-all"
                >
                  {/* Deck Header */}
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-black uppercase italic text-sm truncate">{deck.title}</p>
                        {deck.isPublic ? <Globe className="w-3 h-3 text-primary shrink-0" /> : <Lock className="w-3 h-3 text-slate-600 shrink-0" />}
                      </div>
                      <p className="text-[10px] text-slate-500 flex items-center gap-1">
                        <Hash className="w-3 h-3" />{deck.subject}
                      </p>
                    </div>
                    <button onClick={() => handleDeleteDeck(deck._id)}
                      className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all shrink-0">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Stats */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Sessions', value: deck.studyCount },
                      { label: 'Avg Score', value: `${deck.averageScore}%` },
                      { label: 'Last Study', value: deck.lastStudied ? format(new Date(deck.lastStudied), 'MMM d') : '—' },
                    ].map(({ label, value }) => (
                      <div key={label} className="text-center">
                        <p className="text-sm font-black text-white">{value}</p>
                        <p className="text-[8px] font-black uppercase tracking-wider text-slate-600">{label}</p>
                      </div>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2">
                    <button
                      onClick={() => { setActiveDeck(deck); setShowAddCard(true); }}
                      className="flex-1 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-[10px] font-black uppercase tracking-wider text-slate-400 hover:text-white transition-all flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Add Cards
                    </button>
                    <button onClick={() => openStudy(deck)}
                      className="flex-1 py-2 bg-primary/10 hover:bg-primary/20 border border-primary/20 rounded-xl text-[10px] font-black uppercase tracking-wider text-primary hover:text-white transition-all flex items-center justify-center gap-1"
                    >
                      Study <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Create Deck Modal */}
      <AnimatePresence>
        {showCreateDeck && (
          <Modal title="New Flashcard Deck" onClose={() => setShowCreateDeck(false)}>
            <div className="space-y-3">
              <input value={deckForm.title} onChange={e => setDeckForm(f => ({ ...f, title: e.target.value }))}
                placeholder="Deck title *" className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-primary/50" />
              <input value={deckForm.subject} onChange={e => setDeckForm(f => ({ ...f, subject: e.target.value }))}
                placeholder="Subject (e.g. Biology)" className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-primary/50" />
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={deckForm.isPublic} onChange={e => setDeckForm(f => ({ ...f, isPublic: e.target.checked }))} className="w-4 h-4 rounded accent-primary" />
                <span className="text-sm text-slate-300">Share with room members</span>
              </label>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setShowCreateDeck(false)} className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-black uppercase transition-all">Cancel</button>
              <button onClick={handleCreateDeck} disabled={saving} className="flex-1 py-2.5 bg-primary hover:bg-primary/90 disabled:opacity-40 text-white rounded-xl text-xs font-black uppercase transition-all">
                {saving ? 'Creating…' : 'Create Deck'}
              </button>
            </div>
          </Modal>
        )}
      </AnimatePresence>

      {/* Add Cards Modal */}
      <AnimatePresence>
        {showAddCard && activeDeck && (
          <Modal title={`Add Cards to "${activeDeck.title}"`} onClose={() => setShowAddCard(false)} wide>
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1 custom-scrollbar">
              {cardForms.map((c, i) => (
                <div key={i} className="grid grid-cols-2 gap-2 p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                  <textarea value={c.front} onChange={e => setCardForms(f => f.map((card, idx) => idx === i ? { ...card, front: e.target.value } : card))}
                    placeholder="Front (question/term)" rows={2}
                    className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-600 resize-none focus:outline-none focus:border-primary/50" />
                  <textarea value={c.back} onChange={e => setCardForms(f => f.map((card, idx) => idx === i ? { ...card, back: e.target.value } : card))}
                    placeholder="Back (answer/definition)" rows={2}
                    className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-600 resize-none focus:outline-none focus:border-primary/50" />
                  <select value={c.difficulty} onChange={e => setCardForms(f => f.map((card, idx) => idx === i ? { ...card, difficulty: e.target.value } : card))}
                    className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white col-span-2">
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              ))}
            </div>
            <button onClick={() => setCardForms(f => [...f, { front: '', back: '', difficulty: 'medium' }])}
              className="mt-2 text-[10px] font-black uppercase tracking-wider text-primary hover:underline flex items-center gap-1">
              <Plus className="w-3 h-3" /> Add Another Card
            </button>
            <div className="flex gap-3 mt-4">
              <button onClick={() => setShowAddCard(false)} className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-black uppercase transition-all">Cancel</button>
              <button onClick={handleAddCards} disabled={saving} className="flex-1 py-2.5 bg-primary hover:bg-primary/90 disabled:opacity-40 text-white rounded-xl text-xs font-black uppercase transition-all">
                {saving ? 'Adding…' : 'Add Cards'}
              </button>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
        className={cn("bg-[#0a0f1e] border border-white/10 rounded-3xl p-6 shadow-2xl w-full", wide ? "max-w-xl" : "max-w-md")}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-black uppercase italic text-base">{title}</h3>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-white/10 text-slate-500 hover:text-white transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}

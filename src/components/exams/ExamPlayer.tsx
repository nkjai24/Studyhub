import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Clock, ChevronLeft, ChevronRight, Send, CheckCircle2, Code2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface Question {
  _id?: string;
  type: 'mcq' | 'tf' | 'short_answer' | 'coding';
  question: string;
  options?: string[];
  correctOption?: number;
  correctAnswer?: string;
  testCases?: { input: string; output: string }[];
  points: number;
}

interface ExamPlayerProps {
  exam: {
    _id: string;
    title: string;
    duration: number;
    questions: Question[];
  };
  questions: Question[];
  onSubmit: (answers: any[], timeTaken: number) => void;
}

export function ExamPlayer({ exam, questions, onSubmit }: ExamPlayerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState<Record<number, number>>({});
  const [shortAnswers, setShortAnswers] = useState<Record<number, string>>({});
  const [tfAnswers, setTfAnswers] = useState<Record<number, string>>({});
  const [codeAnswers, setCodeAnswers] = useState<Record<number, string>>({});
  const [timeLeft, setTimeLeft] = useState(exam.duration * 60);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const startTime = useRef(Date.now());

  useEffect(() => {
    if (timeLeft <= 0) { handleFinalSubmit(); return; }
    const timer = setInterval(() => setTimeLeft(t => t - 1), 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  const handleFinalSubmit = () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    const timeTaken = Math.floor((Date.now() - startTime.current) / 1000);

    const answers = questions.map((q, idx) => {
      if (q.type === 'mcq') {
        return { questionIndex: idx, optionIndex: selectedOptions[idx] ?? -1, answer: q.options?.[selectedOptions[idx]] ?? '' };
      } else if (q.type === 'tf') {
        return { questionIndex: idx, answer: tfAnswers[idx] ?? '' };
      } else if (q.type === 'coding') {
        return { questionIndex: idx, answer: codeAnswers[idx] ?? '' };
      } else {
        return { questionIndex: idx, answer: shortAnswers[idx] ?? '' };
      }
    });

    onSubmit(answers, timeTaken);
  };

  const handleConfirmSubmit = () => {
    const unanswered = questions.filter((q, i) => {
      if (q.type === 'mcq') return selectedOptions[i] === undefined;
      if (q.type === 'tf') return !tfAnswers[i];
      if (q.type === 'coding') return !codeAnswers[i];
      return !shortAnswers[i];
    }).length;

    if (unanswered > 0) {
      toast.warning(`${unanswered} question${unanswered > 1 ? 's' : ''} unanswered. Submit anyway?`, {
        action: { label: 'Submit', onClick: handleFinalSubmit }
      });
    } else {
      handleFinalSubmit();
    }
  };

  const formatTime = (s: number) => {
    const min = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  const toggleFlag = (idx: number) => {
    setFlagged(prev => {
      const n = new Set(prev);
      n.has(idx) ? n.delete(idx) : n.add(idx);
      return n;
    });
  };

  const isAnswered = (idx: number) => {
    const q = questions[idx];
    if (q.type === 'mcq') return selectedOptions[idx] !== undefined;
    if (q.type === 'tf') return !!tfAnswers[idx];
    if (q.type === 'coding') return !!codeAnswers[idx]?.trim();
    return !!shortAnswers[idx]?.trim();
  };

  const currentQuestion = questions[currentIndex];
  const progress = ((currentIndex + 1) / questions.length) * 100;
  const timeWarning = timeLeft < 120;
  const timeCritical = timeLeft < 30;

  return (
    <div className="flex flex-col h-full bg-[#020617] text-white min-h-[600px]">
      {/* Header */}
      <div className={cn(
        "sticky top-0 z-20 h-16 px-6 flex items-center justify-between border-b border-white/5 backdrop-blur-xl transition-colors",
        timeCritical ? "bg-red-500/10 border-red-500/20" : "bg-white/[0.02]"
      )}>
        <div>
          <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Active Exam</p>
          <h2 className="font-black italic uppercase text-sm truncate max-w-[200px] sm:max-w-sm">{exam.title}</h2>
        </div>

        <div className={cn(
          "flex items-center gap-2 px-4 py-2 rounded-2xl border font-mono font-black text-lg transition-all",
          timeCritical ? "bg-red-500/20 border-red-500/40 text-red-400 animate-pulse shadow-[0_0_20px_rgba(239,68,68,0.3)]" :
          timeWarning ? "bg-amber-500/20 border-amber-500/40 text-amber-400" :
          "bg-white/5 border-white/10 text-white"
        )}>
          <Clock className="w-4 h-4" />
          {formatTime(timeLeft)}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="relative">
        <Progress value={progress} className="h-1 rounded-none bg-white/5" />
      </div>

      {/* Question Navigation Map */}
      <div className="px-6 py-3 border-b border-white/5 bg-white/[0.01] flex gap-1.5 flex-wrap">
        {questions.map((_, i) => (
          <button
            key={i}
            onClick={() => setCurrentIndex(i)}
            className={cn(
              "w-8 h-8 rounded-lg text-[10px] font-black transition-all border",
              i === currentIndex ? "bg-primary text-white border-primary shadow-[0_0_10px_rgba(99,102,241,0.5)]" :
              isAnswered(i) ? "bg-green-500/20 text-green-400 border-green-500/30" :
              flagged.has(i) ? "bg-amber-500/20 text-amber-400 border-amber-500/30" :
              "bg-white/5 text-slate-500 border-white/5 hover:border-primary/30"
            )}
          >
            {i + 1}
          </button>
        ))}
      </div>

      {/* Question Content */}
      <div className="flex-1 overflow-y-auto px-6 py-8 flex flex-col items-center custom-scrollbar">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-2xl"
          >
            {/* Question Header */}
            <div className="mb-8 flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  <span className="px-2.5 py-1 bg-primary/10 rounded-full text-primary text-[9px] font-black uppercase tracking-widest border border-primary/20">
                    Q{currentIndex + 1} of {questions.length}
                  </span>
                  <span className="px-2.5 py-1 bg-white/5 rounded-full text-slate-400 text-[9px] font-black uppercase tracking-widest border border-white/5">
                    {currentQuestion.points} {currentQuestion.points === 1 ? 'pt' : 'pts'}
                  </span>
                  <span className={cn(
                    "px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border",
                    currentQuestion.type === 'mcq' ? "bg-blue-500/10 text-blue-400 border-blue-500/20" :
                    currentQuestion.type === 'tf' ? "bg-purple-500/10 text-purple-400 border-purple-500/20" :
                    currentQuestion.type === 'coding' ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" :
                    "bg-amber-500/10 text-amber-400 border-amber-500/20"
                  )}>
                    {currentQuestion.type === 'tf' ? 'True/False' :
                     currentQuestion.type === 'mcq' ? 'Multiple Choice' :
                     currentQuestion.type === 'coding' ? 'Coding' : 'Short Answer'}
                  </span>
                  {flagged.has(currentIndex) && (
                    <span className="px-2.5 py-1 bg-amber-500/10 rounded-full text-amber-400 text-[9px] font-black uppercase tracking-widest border border-amber-500/20">
                      ⚑ Flagged
                    </span>
                  )}
                </div>
                <h3 className="text-2xl font-black leading-tight">{currentQuestion.question}</h3>
              </div>
              <button
                onClick={() => toggleFlag(currentIndex)}
                className={cn("flex-shrink-0 w-9 h-9 rounded-xl border flex items-center justify-center transition-all text-lg",
                  flagged.has(currentIndex) ? "bg-amber-500/20 border-amber-500/30 text-amber-400" : "bg-white/5 border-white/10 text-slate-600 hover:border-amber-500/30"
                )}
              >
                ⚑
              </button>
            </div>

            {/* A. MCQ Options */}
            {currentQuestion.type === 'mcq' && currentQuestion.options && (
              <div className="grid gap-3">
                {currentQuestion.options.map((opt, idx) => {
                  const isSelected = selectedOptions[currentIndex] === idx;
                  return (
                    <motion.button
                      key={idx}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => setSelectedOptions(prev => ({ ...prev, [currentIndex]: idx }))}
                      className={cn(
                        "w-full text-left px-5 py-4 rounded-2xl border-2 transition-all flex items-center gap-4",
                        isSelected
                          ? "bg-primary/10 border-primary shadow-[0_0_20px_-5px_rgba(99,102,241,0.4)] text-white"
                          : "bg-white/[0.03] border-white/5 hover:border-white/20 hover:bg-white/[0.06] text-slate-300"
                      )}
                    >
                      <div className={cn(
                        "w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all",
                        isSelected ? "border-primary bg-primary" : "border-white/20"
                      )}>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-white" />}
                      </div>
                      <span className="font-semibold">{opt}</span>
                    </motion.button>
                  );
                })}
              </div>
            )}

            {/* B. True / False */}
            {currentQuestion.type === 'tf' && (
              <div className="grid grid-cols-2 gap-4">
                {['True', 'False'].map(choice => {
                  const isSelected = tfAnswers[currentIndex] === choice;
                  return (
                    <motion.button
                      key={choice}
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setTfAnswers(prev => ({ ...prev, [currentIndex]: choice }))}
                      className={cn(
                        "py-6 text-center rounded-2xl border-2 font-black text-xl transition-all",
                        isSelected
                          ? choice === 'True'
                            ? "bg-emerald-500/15 border-emerald-500 text-emerald-300"
                            : "bg-red-500/15 border-red-500 text-red-300"
                          : "bg-white/[0.03] border-white/10 hover:border-white/30 text-slate-300"
                      )}
                    >
                      {choice === 'True' ? '✓ True' : '✗ False'}
                    </motion.button>
                  );
                })}
              </div>
            )}

            {/* C. Short Answer */}
            {currentQuestion.type === 'short_answer' && (
              <textarea
                value={shortAnswers[currentIndex] || ''}
                onChange={e => setShortAnswers(prev => ({ ...prev, [currentIndex]: e.target.value }))}
                placeholder="Type your answer here. Be concise and precise..."
                rows={6}
                className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white resize-none focus:outline-none focus:border-primary/50 placeholder:text-slate-600 font-medium"
              />
            )}

            {/* D. Coding Question */}
            {currentQuestion.type === 'coding' && (
              <div className="space-y-4">
                {/* Test Cases Preview */}
                {currentQuestion.testCases && currentQuestion.testCases.length > 0 && (
                  <div className="bg-black/40 border border-white/5 rounded-2xl p-4 space-y-2">
                    <p className="text-[9px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                      <Code2 className="w-3.5 h-3.5" /> Test Cases
                    </p>
                    {currentQuestion.testCases.map((tc, tci) => (
                      <div key={tci} className="flex gap-4 text-xs font-mono bg-white/[0.03] rounded-xl p-2.5">
                        <span className="text-slate-500">Input:</span>
                        <code className="text-amber-300 flex-1">{tc.input || 'None'}</code>
                        <span className="text-slate-500">→ Expected:</span>
                        <code className="text-green-300">{tc.output}</code>
                      </div>
                    ))}
                  </div>
                )}

                <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  Write a JavaScript function named <code className="text-primary">main(input)</code> that returns the correct output:
                </p>
                <textarea
                  value={codeAnswers[currentIndex] || ''}
                  onChange={e => setCodeAnswers(prev => ({ ...prev, [currentIndex]: e.target.value }))}
                  placeholder={`function main(input) {\n  // Your solution here\n  return result;\n}`}
                  rows={12}
                  spellCheck={false}
                  className="w-full bg-black/60 border border-white/10 rounded-2xl p-4 text-emerald-300 font-mono text-sm resize-none focus:outline-none focus:border-emerald-500/50 placeholder:text-slate-700"
                />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer Navigation */}
      <div className="px-6 py-4 border-t border-white/5 bg-white/[0.02] flex items-center justify-between gap-3 flex-shrink-0">
        <Button
          variant="ghost"
          onClick={() => setCurrentIndex(i => i - 1)}
          disabled={currentIndex === 0 || isSubmitting}
          className="h-12 px-6 rounded-2xl border border-white/10 hover:bg-white/10 font-black uppercase tracking-widest text-[10px] disabled:opacity-20"
        >
          <ChevronLeft className="w-4 h-4 mr-1" /> Prev
        </Button>

        <div className="text-center">
          <p className="text-[9px] font-black uppercase tracking-widest text-slate-600">
            {questions.filter((_, i) => isAnswered(i)).length} / {questions.length} Answered
          </p>
        </div>

        {currentIndex < questions.length - 1 ? (
          <Button
            onClick={() => setCurrentIndex(i => i + 1)}
            disabled={isSubmitting}
            className="h-12 px-6 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 font-black uppercase tracking-widest text-[10px]"
          >
            Next <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        ) : (
          <Button
            onClick={handleConfirmSubmit}
            disabled={isSubmitting}
            className="h-12 px-8 rounded-2xl bg-primary hover:bg-primary/90 font-black uppercase tracking-widest text-[10px] shadow-[0_8px_20px_-4px_rgba(99,102,241,0.5)] transition-all hover:scale-105 active:scale-95"
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-t-transparent border-white rounded-full animate-spin" /> Submitting...</span>
            ) : (
              <><Send className="w-4 h-4 mr-2" /> Submit Exam</>
            )}
          </Button>
        )}
      </div>
    </div>
  );
}

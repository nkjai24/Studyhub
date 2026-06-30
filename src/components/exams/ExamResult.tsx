import { Button } from '@/components/ui/button';
import { Trophy, CheckCircle2, XCircle, Home, ChevronDown, ChevronUp, Star, Clock, Code2, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import { cn } from '@/lib/utils';

interface SubmissionAnswer {
  questionIndex: number;
  optionIndex?: number;
  answer?: string;
  isCorrect: boolean;
  pointsAwarded: number;
  confidenceScore?: number;
  passedCases?: number;
  failedCases?: number;
}

interface Submission {
  score: number;
  totalPoints: number;
  timeTaken: number;
  answers: SubmissionAnswer[];
}

interface Question {
  type: 'mcq' | 'tf' | 'short_answer' | 'coding';
  question: string;
  options?: string[];
  correctOption?: number;
  correctAnswer?: string;
  testCases?: { input: string; output: string }[];
  points: number;
}

interface ExamResultProps {
  exam: { title: string };
  questions: Question[];
  submission: Submission;
  onClose: () => void;
}

export function ExamResult({ exam, questions, submission, onClose }: ExamResultProps) {
  const [showReview, setShowReview] = useState(false);

  const { score, totalPoints, timeTaken, answers } = submission;
  const percentage = totalPoints > 0 ? Math.round((score / totalPoints) * 100) : 0;

  const formatTime = (s: number) => {
    const min = Math.floor(s / 60);
    const sec = s % 60;
    return `${min}m ${sec}s`;
  };

  const grade = percentage >= 90 ? { label: 'A+', color: 'text-emerald-400' } :
                percentage >= 80 ? { label: 'A',  color: 'text-green-400' } :
                percentage >= 70 ? { label: 'B',  color: 'text-primary' } :
                percentage >= 60 ? { label: 'C',  color: 'text-amber-400' } :
                                   { label: 'F',  color: 'text-red-400' };

  const correct   = answers.filter(a => a.isCorrect).length;
  const incorrect = answers.filter(a => !a.isCorrect).length;
  const aiGraded  = answers.filter(a => typeof a.confidenceScore === 'number' && a.confidenceScore < 1).length;
  const codingPassed = answers.reduce((sum, a) => sum + (a.passedCases || 0), 0);
  const codingFailed = answers.reduce((sum, a) => sum + (a.failedCases || 0), 0);

  return (
    <div className="min-h-screen bg-[#020617] text-white flex flex-col items-center justify-start p-6 sm:p-10">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-3xl"
      >
        {/* Celebration Header */}
        <div className="relative rounded-[2.5rem] overflow-hidden border border-white/5 bg-gradient-to-br from-primary/10 via-purple-500/5 to-amber-500/5 p-10 mb-6 text-center">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.15),transparent_70%)]" />
          <div className="relative">
            <div className="w-20 h-20 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-amber-500/20 shadow-[0_0_40px_rgba(245,158,11,0.2)]">
              <Trophy className="w-10 h-10 text-amber-500" />
            </div>
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-2">{exam.title}</p>
            <h1 className="text-4xl font-black uppercase italic leading-none mb-6">
              {percentage >= 70 ? '🎉 Excellent Work!' : percentage >= 50 ? '💪 Good Effort!' : '📚 Keep Studying!'}
            </h1>

            <div className="flex items-center justify-center gap-8">
              <div>
                <p className={cn("text-7xl font-black", grade.color)}>{grade.label}</p>
                <p className="text-[9px] font-black uppercase tracking-widest text-slate-600 mt-1">Grade</p>
              </div>
              <div className="w-px h-20 bg-white/10" />
              <div>
                <p className="text-7xl font-black">{percentage}<span className="text-3xl text-slate-500">%</span></p>
                <p className="text-[9px] font-black uppercase tracking-widest text-slate-600 mt-1">Score</p>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          {[
            { label: 'Score', value: `${score}/${totalPoints}`, icon: Star, color: 'text-amber-400' },
            { label: 'Correct', value: correct, icon: CheckCircle2, color: 'text-green-400' },
            { label: 'Incorrect', value: incorrect, icon: XCircle, color: 'text-red-400' },
            { label: 'Time Taken', value: formatTime(timeTaken || 0), icon: Clock, color: 'text-primary' },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="bg-white/[0.03] border border-white/5 rounded-2xl p-4 text-center">
              <Icon className={cn("w-5 h-5 mx-auto mb-2", color)} />
              <p className="text-xl font-black">{value}</p>
              <p className="text-[9px] font-black uppercase tracking-widest text-slate-600 mt-0.5">{label}</p>
            </div>
          ))}
        </div>

        {/* Coding & AI Grading Summary Row */}
        {(codingPassed > 0 || codingFailed > 0 || aiGraded > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            {codingPassed + codingFailed > 0 && (
              <>
                <div className="bg-emerald-500/5 border border-emerald-500/15 rounded-2xl p-4 text-center">
                  <Code2 className="w-5 h-5 mx-auto mb-2 text-emerald-400" />
                  <p className="text-xl font-black text-emerald-400">{codingPassed}</p>
                  <p className="text-[9px] font-black uppercase tracking-widest text-slate-600">Test Cases Passed</p>
                </div>
                <div className="bg-red-500/5 border border-red-500/15 rounded-2xl p-4 text-center">
                  <XCircle className="w-5 h-5 mx-auto mb-2 text-red-400" />
                  <p className="text-xl font-black text-red-400">{codingFailed}</p>
                  <p className="text-[9px] font-black uppercase tracking-widest text-slate-600">Test Cases Failed</p>
                </div>
              </>
            )}
            {aiGraded > 0 && (
              <div className="bg-primary/5 border border-primary/15 rounded-2xl p-4 text-center">
                <AlertTriangle className="w-5 h-5 mx-auto mb-2 text-primary" />
                <p className="text-xl font-black text-primary">{aiGraded}</p>
                <p className="text-[9px] font-black uppercase tracking-widest text-slate-600">AI-Graded Answers</p>
              </div>
            )}
          </div>
        )}

        {/* Progress Bar */}
        <div className="mb-6 bg-white/[0.03] border border-white/5 rounded-2xl p-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">Accuracy</span>
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">{percentage}%</span>
          </div>
          <div className="h-3 bg-white/5 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${percentage}%` }}
              transition={{ duration: 1, ease: 'easeOut' }}
              className={cn("h-full rounded-full", 
                percentage >= 70 ? "bg-gradient-to-r from-primary to-purple-500" : 
                percentage >= 50 ? "bg-gradient-to-r from-amber-500 to-orange-500" : 
                "bg-gradient-to-r from-red-500 to-red-600"
              )}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <Button
            onClick={() => setShowReview(!showReview)}
            variant="ghost"
            className="flex-1 h-12 rounded-2xl border border-white/10 hover:bg-white/5 font-black uppercase tracking-widest text-[10px]"
          >
            {showReview ? <ChevronUp className="w-4 h-4 mr-2" /> : <ChevronDown className="w-4 h-4 mr-2" />}
            {showReview ? 'Hide Review' : 'Review Answers'}
          </Button>
          <Button
            onClick={onClose}
            className="flex-1 h-12 rounded-2xl bg-primary hover:bg-primary/90 font-black uppercase tracking-widest text-[10px] shadow-[0_8px_20px_-4px_rgba(99,102,241,0.5)]"
          >
            <Home className="w-4 h-4 mr-2" /> Back to Exams
          </Button>
        </div>

        {/* Detailed Review */}
        <AnimatePresence>
          {showReview && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden space-y-4"
            >
              <h3 className="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-4">Question Review</h3>
              {questions.map((q, qi) => {
                const ans = answers.find(a => a.questionIndex === qi);
                const isCorrect = ans?.isCorrect ?? false;

                return (
                  <motion.div
                    key={qi}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: qi * 0.04 }}
                    className={cn(
                      "rounded-2xl border p-5",
                      isCorrect ? "bg-green-500/5 border-green-500/20" : "bg-red-500/5 border-red-500/20"
                    )}
                  >
                    <div className="flex items-start gap-3 mb-4">
                      {isCorrect
                        ? <CheckCircle2 className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0" />
                        : <XCircle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
                      }
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className={cn(
                            "text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border",
                            q.type === 'mcq' ? "bg-blue-500/10 text-blue-400 border-blue-500/20" :
                            q.type === 'tf' ? "bg-purple-500/10 text-purple-400 border-purple-500/20" :
                            q.type === 'coding' ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" :
                            "bg-amber-500/10 text-amber-400 border-amber-500/20"
                          )}>
                            {q.type === 'tf' ? 'True/False' : q.type === 'mcq' ? 'MCQ' : q.type === 'coding' ? 'Coding' : 'Short Answer'}
                          </span>
                          <span className="text-[8px] font-black text-slate-600 uppercase">{ans?.pointsAwarded ?? 0}/{q.points} pts</span>
                          {typeof ans?.confidenceScore === 'number' && q.type === 'short_answer' && (
                            <span className="text-[8px] font-black uppercase tracking-widest text-primary">
                              AI Confidence: {Math.round((ans.confidenceScore || 0) * 100)}%
                            </span>
                          )}
                        </div>
                        <p className="font-bold leading-snug">{qi + 1}. {q.question}</p>
                      </div>
                    </div>

                    {/* MCQ Review */}
                    {q.type === 'mcq' && q.options && (
                      <div className="grid gap-2 ml-8">
                        {q.options.map((opt, oi) => {
                          const chosen = ans?.optionIndex === oi;
                          const correct = q.correctOption === oi;
                          return (
                            <div
                              key={oi}
                              className={cn(
                                "px-4 py-2.5 rounded-xl text-sm border flex justify-between items-center",
                                correct ? "bg-green-500/10 border-green-500/30 text-green-300 font-bold" :
                                chosen && !correct ? "bg-red-500/10 border-red-500/30 text-red-300 font-bold" :
                                "bg-white/[0.02] border-white/5 text-slate-500"
                              )}
                            >
                              <span>{opt}</span>
                              {correct && <span className="text-[9px] font-black uppercase tracking-widest text-green-500">✓ Correct</span>}
                              {chosen && !correct && <span className="text-[9px] font-black uppercase tracking-widest text-red-400">Your Answer</span>}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* True/False Review */}
                    {q.type === 'tf' && (
                      <div className="ml-8 space-y-2">
                        {ans?.answer && (
                          <div className="px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm">
                            <span className="text-[9px] font-black uppercase text-slate-600 block mb-1">Your Answer</span>
                            <span className={cn("font-bold", ans.answer === q.correctAnswer ? "text-green-400" : "text-red-400")}>
                              {ans.answer}
                            </span>
                          </div>
                        )}
                        {q.correctAnswer && (
                          <div className="px-4 py-2 bg-green-500/10 border border-green-500/20 rounded-xl text-sm">
                            <span className="text-[9px] font-black uppercase text-green-600 block mb-1">Correct Answer</span>
                            <span className="text-green-300 font-bold">{q.correctAnswer}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Short Answer Review */}
                    {q.type === 'short_answer' && (
                      <div className="ml-8 space-y-2">
                        {ans?.answer && (
                          <div className="px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm">
                            <span className="text-[9px] font-black uppercase text-slate-600 block mb-1">Your Answer</span>
                            {ans.answer}
                          </div>
                        )}
                        {q.correctAnswer && (
                          <div className="px-4 py-2 bg-green-500/10 border border-green-500/20 rounded-xl text-sm">
                            <span className="text-[9px] font-black uppercase text-green-600 block mb-1">Model Answer / Keywords</span>
                            <span className="text-green-300 font-bold">{q.correctAnswer}</span>
                          </div>
                        )}
                        {typeof ans?.confidenceScore === 'number' && (
                          <div className="mt-2">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[9px] font-black uppercase text-slate-500">AI Grading Confidence</span>
                              <span className="text-[9px] font-black text-primary">{Math.round((ans.confidenceScore || 0) * 100)}%</span>
                            </div>
                            <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-primary rounded-full transition-all"
                                style={{ width: `${(ans.confidenceScore || 0) * 100}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Coding Review */}
                    {q.type === 'coding' && (
                      <div className="ml-8 space-y-3">
                        {/* Submitted Code */}
                        {ans?.answer && (
                          <div className="bg-black/60 border border-white/5 rounded-xl p-3">
                            <span className="text-[9px] font-black uppercase text-slate-600 block mb-2">Submitted Code</span>
                            <pre className="text-xs font-mono text-emerald-300 whitespace-pre-wrap overflow-x-auto max-h-36">{ans.answer}</pre>
                          </div>
                        )}
                        {/* Test Case Results */}
                        {(ans?.passedCases !== undefined || ans?.failedCases !== undefined) && (
                          <div className="flex gap-3">
                            <div className="flex-1 px-4 py-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-center">
                              <p className="text-lg font-black text-emerald-400">{ans?.passedCases ?? 0}</p>
                              <p className="text-[8px] font-black uppercase text-emerald-600">Tests Passed</p>
                            </div>
                            <div className="flex-1 px-4 py-2.5 bg-red-500/10 border border-red-500/20 rounded-xl text-center">
                              <p className="text-lg font-black text-red-400">{ans?.failedCases ?? 0}</p>
                              <p className="text-[8px] font-black uppercase text-red-600">Tests Failed</p>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

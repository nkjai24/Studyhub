import { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '@/stores/useAuthStore';
import api, { apiService } from '@/lib/api-service';
import { ExamPlayer } from '@/components/exams/ExamPlayer';
import { ExamResult } from '@/components/exams/ExamResult';
import { 
  Trophy, AlertCircle, Loader2, Plus, BookOpen, 
  Clock, Target, ChevronRight, FlaskConical, BarChart2,
  Calendar, Award, Hash, CheckCircle, HelpCircle, Play,
  Trash2, X, PlusCircle, Sparkles
} from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

type ViewState = 'LIST' | 'PLAYER' | 'RESULT';

interface Question {
  type: 'mcq' | 'tf' | 'short_answer' | 'coding';
  question: string;
  options: string[];
  correctOption?: number;
  correctAnswer?: string;
  keywords?: string[];
  points: number;
}

interface Exam {
  _id: string;
  title: string;
  description: string;
  duration: number;
  questions: Question[];
  createdBy?: { displayName: string; avatarUrl?: string };
  createdAt: string;
  tags?: string[];
  passingScore?: number;
  allowRetake?: boolean;
}

interface Submission {
  _id: string;
  examId: Exam | string;
  score: number;
  totalPoints: number;
  answers: any[];
  timeTaken: number;
  submittedAt: string;
}

interface ExamAnalytics {
  averageScore: number;
  highestScore: number;
  lowestScore: number;
  passPercentage: number;
  totalAttempts: number;
  passingScore: number;
  questionStats?: { index: number; question: string; correctRate: number }[];
}

export default function ExamZone() {
  const { user } = useAuthStore();
  const [view, setView] = useState<ViewState>('LIST');
  const [activeTab, setActiveTab] = useState<'all' | 'mine'>('all');
  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState<Exam[]>([]);
  const [mySubmissions, setMySubmissions] = useState<Submission[]>([]);
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [lastSubmission, setLastSubmission] = useState<any>(null);

  // Filter & Search
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [allTags, setAllTags] = useState<string[]>([]);

  // Analytics Modal
  const [analyticsExam, setAnalyticsExam] = useState<Exam | null>(null);
  const [analytics, setAnalytics] = useState<ExamAnalytics | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // Create Exam Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newExamTitle, setNewExamTitle] = useState('');
  const [newExamDesc, setNewExamDesc] = useState('');
  const [newExamDuration, setNewExamDuration] = useState(30);
  const [newExamTags, setNewExamTags] = useState('');
  const [newExamPassing, setNewExamPassing] = useState(50);
  const [newExamRetake, setNewExamRetake] = useState(true);
  const [newExamQuestions, setNewExamQuestions] = useState<Question[]>([
    { type: 'mcq', question: '', options: ['', '', '', ''], correctOption: 0, points: 1 }
  ]);
  const [creating, setCreating] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [examsRes, subsRes, tagsRes] = await Promise.all([
        api.get('/exams', { params: { tag: selectedTag || undefined } }),
        apiService.exams.getMySubmissions(),
        api.get('/exams/tags')
      ]);
      setExams(examsRes.data || []);
      setMySubmissions(subsRes.data || []);
      setAllTags(tagsRes.data || []);
    } catch (err: any) {
      if (err?.response?.status !== 404) {
        console.error('[ExamZone] fetch error:', err);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedTag]);

  useEffect(() => {
    if (user) fetchData();
  }, [user, fetchData]);

  const handleStartExam = (exam: Exam) => {
    const alreadyDone = mySubmissions.some(s => {
      const id = typeof s.examId === 'string' ? s.examId : s.examId?._id;
      return id === exam._id;
    });

    if (alreadyDone && !exam.allowRetake) {
      toast.warning("You've already completed this exam and retakes are not allowed!");
      return;
    }
    setActiveExam(exam);
    setView('PLAYER');
  };

  const handleSubmit = async (answers: any[], timeTaken: number) => {
    if (!activeExam) return;
    try {
      const { data } = await apiService.exams.submit(activeExam._id, { answers, timeTaken });
      setLastSubmission(data);
      setMySubmissions(prev => [...prev, { ...data.submission, examId: activeExam }]);
      setView('RESULT');
      toast.success('🎉 Exam submitted and graded!');
      fetchData();
    } catch (err) {
      toast.error('Failed to submit exam');
    }
  };

  const handleOpenAnalytics = async (exam: Exam) => {
    setAnalyticsExam(exam);
    setLoadingAnalytics(true);
    try {
      const { data } = await api.get(`/exams/${exam._id}/analytics`);
      setAnalytics(data);
    } catch {
      toast.error('Failed to load analytics');
    } finally {
      setLoadingAnalytics(false);
    }
  };

  const handleDeleteExam = async (examId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this exam and all its submissions?')) return;
    try {
      await api.delete(`/exams/${examId}`);
      toast.success('Exam deleted successfully');
      fetchData();
    } catch {
      toast.error('Failed to delete exam');
    }
  };

  const handleAddQuestion = () => {
    setNewExamQuestions(prev => [
      ...prev,
      { type: 'mcq', question: '', options: ['', '', '', ''], correctOption: 0, points: 1 }
    ]);
  };

  const handleRemoveQuestion = (idx: number) => {
    if (newExamQuestions.length === 1) return;
    setNewExamQuestions(prev => prev.filter((_, i) => i !== idx));
  };

  const handleQuestionChange = (idx: number, field: keyof Question, value: any) => {
    setNewExamQuestions(prev => prev.map((q, i) => {
      if (i !== idx) return q;
      return { ...q, [field]: value };
    }));
  };

  const handleOptionChange = (qIdx: number, optIdx: number, val: string) => {
    setNewExamQuestions(prev => prev.map((q, i) => {
      if (i !== qIdx) return q;
      const opts = [...(q.options || [])];
      opts[optIdx] = val;
      return { ...q, options: opts };
    }));
  };

  const handleCreateExam = async () => {
    if (!newExamTitle.trim()) return toast.error('Exam title is required');
    if (newExamQuestions.some(q => !q.question.trim())) return toast.error('All questions must have text');

    setCreating(true);
    try {
      const tagsArray = newExamTags.split(',').map(t => t.trim()).filter(Boolean);
      await api.post('/exams', {
        title: newExamTitle,
        description: newExamDesc,
        duration: newExamDuration,
        passingScore: newExamPassing,
        allowRetake: newExamRetake,
        tags: tagsArray,
        questions: newExamQuestions,
        roomId: 'general' // fallback room ID
      });
      toast.success('Exam created successfully!');
      setShowCreateModal(false);
      fetchData();
    } catch {
      toast.error('Failed to create exam');
    } finally {
      setCreating(false);
    }
  };

  const getSubPercentage = (sub: Submission) => {
    return sub.totalPoints > 0 ? Math.round((sub.score / sub.totalPoints) * 100) : 0;
  };

  function openCreate() {
    setNewExamTitle('');
    setNewExamDesc('');
    setNewExamDuration(30);
    setNewExamTags('');
    setNewExamPassing(50);
    setNewExamRetake(true);
    setNewExamQuestions([{ type: 'mcq', question: '', options: ['', '', '', ''], correctOption: 0, points: 1 }]);
    setShowCreateModal(true);
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-white">
        <div className="relative w-14 h-14">
          <div className="absolute inset-0 rounded-full border-2 border-primary/20" />
          <div className="absolute inset-0 rounded-full border-2 border-t-primary animate-spin" />
        </div>
        <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Loading Exams...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#020617] overflow-hidden text-white">
      {/* Header */}
      <div className="h-14 px-6 flex items-center border-b border-white/5 bg-white/[0.02] backdrop-blur-sm flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
            <FlaskConical className="w-4 h-4 text-amber-500" />
          </div>
          <h2 className="font-black text-lg uppercase tracking-tight italic">Exam Laboratory</h2>
        </div>
        {view === 'LIST' ? (
          <button
            onClick={openCreate}
            className="ml-auto flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-primary/95 transition-all"
          >
            <Plus className="w-4 h-4" /> Create Exam
          </button>
        ) : (
          <button
            onClick={() => { if (confirm('Discard attempt and exit?')) setView('LIST'); }}
            className="ml-auto text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-red-400 transition-colors"
          >
            Exit Player
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <AnimatePresence mode="wait">
          {view === 'LIST' && (
            <motion.div
              key="list"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="p-6 max-w-5xl mx-auto space-y-6"
            >
              {/* Hero */}
              <div className="relative rounded-[2.5rem] bg-gradient-to-br from-amber-500/10 via-primary/10 to-purple-500/10 border border-white/5 p-8 overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl pointer-events-none" />
                <div className="relative">
                  <Trophy className="w-10 h-10 text-amber-500 mb-3" />
                  <h1 className="text-3xl font-black uppercase italic tracking-tight leading-none mb-2">
                    Test Your <span className="text-amber-500">Knowledge</span>
                  </h1>
                  <p className="text-slate-400 text-xs max-w-md mb-6">
                    Practice with custom mock exams, evaluate your performance, and benchmark with detailed question-level stats.
                  </p>
                  <div className="flex gap-6">
                    <div>
                      <p className="text-xl font-black">{exams.length}</p>
                      <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Active Exams</p>
                    </div>
                    <div>
                      <p className="text-xl font-black">{mySubmissions.length}</p>
                      <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Attempts</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <div className="flex gap-2">
                  <button
                    onClick={() => setActiveTab('all')}
                    className={cn(
                      "px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all",
                      activeTab === 'all' ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
                    )}
                  >
                    All Exams
                  </button>
                  <button
                    onClick={() => setActiveTab('mine')}
                    className={cn(
                      "px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all",
                      activeTab === 'mine' ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
                    )}
                  >
                    My Submissions ({mySubmissions.length})
                  </button>
                </div>

                {/* Tag Filters */}
                {activeTab === 'all' && allTags.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto max-w-xs sm:max-w-md">
                    <button
                      onClick={() => setSelectedTag('')}
                      className={cn(
                        "px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all",
                        !selectedTag ? "bg-primary/20 text-primary border border-primary/30" : "bg-white/5 text-slate-400"
                      )}
                    >
                      All Tags
                    </button>
                    {allTags.map(tag => (
                      <button
                        key={tag}
                        onClick={() => setSelectedTag(tag)}
                        className={cn(
                          "px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all",
                          selectedTag === tag ? "bg-primary/20 text-primary border border-primary/30" : "bg-white/5 text-slate-400"
                        )}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Grid content */}
              {activeTab === 'all' ? (
                exams.length === 0 ? (
                  <div className="text-center py-20 rounded-[2rem] border border-dashed border-white/5 bg-white/[0.01]">
                    <AlertCircle className="w-12 h-12 mx-auto mb-4 text-slate-600" />
                    <h3 className="text-base font-black uppercase italic mb-1 text-slate-400">No Exams Found</h3>
                    <p className="text-slate-600 text-xs">
                      {selectedTag ? `Try removing the "${selectedTag}" filter.` : 'No exams have been published yet.'}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {exams.map((exam, i) => {
                      const completed = mySubmissions.filter(s => {
                        const id = typeof s.examId === 'string' ? s.examId : s.examId?._id;
                        return id === exam._id;
                      });
                      const bestAttempt = completed.length > 0
                        ? Math.max(...completed.map(getSubPercentage))
                        : null;

                      return (
                        <motion.div
                          key={exam._id}
                          initial={{ opacity: 0, y: 15 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.03 }}
                          onClick={() => handleStartExam(exam)}
                          className={cn(
                            "group relative bg-white/[0.02] border rounded-[1.5rem] p-5 flex flex-col justify-between gap-4 transition-all border-white/5 cursor-pointer hover:bg-white/[0.05] hover:border-primary/30",
                            completed.length > 0 && !exam.allowRetake && "opacity-75"
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-3">
                              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center flex-shrink-0">
                                <BookOpen className="w-4 h-4 text-amber-500" />
                              </div>
                              <div>
                                <h3 className="font-black uppercase italic text-sm leading-tight group-hover:text-primary transition-colors">{exam.title}</h3>
                                <p className="text-slate-500 text-xs mt-1 line-clamp-1">{exam.description || 'Practice exam evaluation.'}</p>
                              </div>
                            </div>

                            {/* Badge actions */}
                            <div className="flex items-center gap-1.5 shrink-0" onClick={e => e.stopPropagation()}>
                              <button
                                onClick={() => handleOpenAnalytics(exam)}
                                title="Exam Stats"
                                className="p-1.5 bg-white/5 border border-white/10 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-all"
                              >
                                <BarChart2 className="w-3.5 h-3.5" />
                              </button>
                              {user && exam.createdBy && (typeof exam.createdBy === 'string' ? exam.createdBy === user._id : exam.createdBy._id === user._id) && (
                                <button
                                  onClick={(e) => handleDeleteExam(exam._id, e)}
                                  title="Delete Exam"
                                  className="p-1.5 bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 rounded-lg text-red-400 transition-all"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-3 text-slate-500 text-[10px]">
                              <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{exam.duration} min</span>
                              <span className="flex items-center gap-1"><Target className="w-3.5 h-3.5" />{exam.questions.length} Qs</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {exam.tags?.map(t => (
                                <Badge key={t} className="bg-white/5 border border-white/10 text-[8px] uppercase tracking-wider text-slate-400">
                                  {t}
                                </Badge>
                              ))}
                              {bestAttempt !== null && (
                                <Badge className={cn(
                                  "font-black uppercase text-[8px]",
                                  bestAttempt >= (exam.passingScore || 50) ? "bg-green-500/10 text-green-500 border border-green-500/20" : "bg-red-500/10 text-red-500 border border-red-500/20"
                                )}>
                                  Best: {bestAttempt}%
                                </Badge>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )
              ) : (
                // Submissions View
                mySubmissions.length === 0 ? (
                  <div className="text-center py-20 opacity-20">
                    <Award className="w-12 h-12 mx-auto mb-4" />
                    <p className="text-sm font-black uppercase tracking-widest">No exam attempts yet</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {mySubmissions.map((sub, i) => {
                      const examData = typeof sub.examId === 'string' ? null : sub.examId;
                      const pct = getSubPercentage(sub);
                      const passed = pct >= (examData?.passingScore || 50);
                      return (
                        <div
                          key={sub._id}
                          className="flex items-center justify-between p-4 bg-white/[0.02] border border-white/5 rounded-2xl"
                        >
                          <div className="flex items-center gap-3">
                            <div className={cn(
                              "w-8 h-8 rounded-lg flex items-center justify-center border shrink-0",
                              passed ? "bg-green-500/10 border-green-500/20 text-green-400" : "bg-red-500/10 border-red-500/20 text-red-400"
                            )}>
                              {passed ? <CheckCircle className="w-4 h-4" /> : <X className="w-4 h-4" />}
                            </div>
                            <div>
                              <p className="text-xs font-black uppercase tracking-wide">{examData?.title || 'Unknown Exam'}</p>
                              <p className="text-[10px] text-slate-500 mt-0.5">
                                Submitted on {format(new Date(sub.submittedAt), 'PPP')} · Time: {Math.round(sub.timeTaken / 60)}m {sub.timeTaken % 60}s
                              </p>
                            </div>
                          </div>

                          <div className="text-right">
                            <p className="text-xs font-black text-white">{sub.score} / {sub.totalPoints} pts</p>
                            <span className={cn(
                              "text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md border inline-block mt-1",
                              passed ? "bg-green-500/10 text-green-400 border-green-500/20" : "bg-red-500/10 text-red-400 border-red-500/20"
                            )}>
                              {pct}% · {passed ? 'Passed' : 'Failed'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              )}
            </motion.div>
          )}

          {view === 'PLAYER' && activeExam && (
            <motion.div
              key="player"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="p-4 sm:p-8 max-w-4xl mx-auto"
            >
              <ExamPlayer
                exam={activeExam}
                questions={activeExam.questions}
                onSubmit={handleSubmit}
              />
            </motion.div>
          )}

          {view === 'RESULT' && activeExam && lastSubmission && (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <ExamResult
                exam={activeExam}
                questions={activeExam.questions}
                submission={lastSubmission}
                onClose={() => setView('LIST')}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Analytics Modal */}
      <AnimatePresence>
        {analyticsExam && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setAnalyticsExam(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#0a0f1e] border border-white/10 rounded-3xl p-6 shadow-2xl w-full max-w-xl max-h-[85vh] overflow-y-auto custom-scrollbar"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="font-black uppercase italic text-base">{analyticsExam.title} Stats</h3>
                  <p className="text-[10px] text-slate-500">Analytics compiled from all user attempts</p>
                </div>
                <button onClick={() => setAnalyticsExam(null)} className="p-1.5 rounded-xl hover:bg-white/10 text-slate-500 hover:text-white transition-all">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {loadingAnalytics ? (
                <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
              ) : analytics ? (
                <div className="space-y-6">
                  {/* Grid numbers */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: 'Attempts', value: analytics.totalAttempts },
                      { label: 'Avg Score', value: `${analytics.averageScore}%` },
                      { label: 'Pass Rate', value: `${analytics.passPercentage}%` },
                      { label: 'Highest Score', value: `${analytics.highestScore} pts` },
                    ].map(({ label, value }) => (
                      <div key={label} className="bg-white/[0.02] border border-white/5 rounded-2xl p-4 text-center">
                        <p className="text-xl font-black text-white">{value}</p>
                        <p className="text-[8px] font-black uppercase tracking-wider text-slate-500 mt-0.5">{label}</p>
                      </div>
                    ))}
                  </div>

                  {/* Question stats */}
                  {analytics.questionStats && analytics.questionStats.length > 0 && (
                    <div>
                      <h4 className="text-[10px] font-black uppercase tracking-wider text-slate-500 mb-3">Question success rate</h4>
                      <div className="space-y-2">
                        {analytics.questionStats.map((q, idx) => (
                          <div key={idx} className="p-3 bg-white/[0.01] border border-white/5 rounded-xl">
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="font-bold text-slate-300">Q{q.index + 1}. {q.question}</span>
                              <span className={cn(
                                "font-black text-[10px]",
                                q.correctRate >= 70 ? "text-green-400" : q.correctRate >= 40 ? "text-amber-400" : "text-red-400"
                              )}>{q.correctRate}% Success</span>
                            </div>
                            <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                              <div
                                className={cn(
                                  "h-full rounded-full transition-all",
                                  q.correctRate >= 70 ? "bg-green-500" : q.correctRate >= 40 ? "bg-amber-500" : "bg-red-500"
                                )}
                                style={{ width: `${q.correctRate}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500 text-center py-6">Could not fetch analytics.</p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create Exam Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowCreateModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#0a0f1e] border border-white/10 rounded-3xl p-6 shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto custom-scrollbar"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-5 shrink-0">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary animate-pulse" />
                  <h3 className="font-black uppercase italic text-base">Create Mock Exam</h3>
                </div>
                <button onClick={() => setShowCreateModal(false)} className="p-1.5 rounded-xl hover:bg-white/10 text-slate-500 hover:text-white transition-all">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4">
                {/* Meta details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={newExamTitle}
                    onChange={e => setNewExamTitle(e.target.value)}
                    placeholder="Exam Title *"
                    className="bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-primary/50"
                  />
                  <input
                    value={newExamTags}
                    onChange={e => setNewExamTags(e.target.value)}
                    placeholder="Tags (comma-separated, e.g. CS, DB)"
                    className="bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-primary/50"
                  />
                </div>
                <textarea
                  value={newExamDesc}
                  onChange={e => setNewExamDesc(e.target.value)}
                  placeholder="Short Description / Syllabus details"
                  rows={2}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-primary/50 resize-none"
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[9px] uppercase font-black text-slate-500 ml-1">Duration (min)</label>
                    <input
                      type="number"
                      value={newExamDuration}
                      onChange={e => setNewExamDuration(+e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] uppercase font-black text-slate-500 ml-1">Passing Grade (%)</label>
                    <input
                      type="number"
                      value={newExamPassing}
                      onChange={e => setNewExamPassing(+e.target.value)}
                      min={10} max={100}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="flex flex-col justify-end pb-1 pl-1">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={newExamRetake}
                        onChange={e => setNewExamRetake(e.target.checked)}
                        className="w-4 h-4 rounded accent-primary"
                      />
                      <span className="text-[10px] uppercase font-black text-slate-400">Allow Retakes</span>
                    </label>
                  </div>
                </div>

                {/* Questions list */}
                <div className="border-t border-white/5 pt-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[10px] font-black uppercase tracking-wider text-slate-500">Questions ({newExamQuestions.length})</h4>
                    <button
                      onClick={handleAddQuestion}
                      className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-primary hover:underline"
                    >
                      <PlusCircle className="w-3.5 h-3.5" /> Add Question
                    </button>
                  </div>

                  <div className="space-y-4 max-h-[30vh] overflow-y-auto pr-1 custom-scrollbar">
                    {newExamQuestions.map((q, idx) => (
                      <div key={idx} className="p-3 bg-white/[0.01] border border-white/5 rounded-xl space-y-3 relative">
                        <button
                          onClick={() => handleRemoveQuestion(idx)}
                          className="absolute right-2 top-2 text-slate-500 hover:text-red-400"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div className="sm:col-span-2">
                            <label className="text-[8px] uppercase font-black text-slate-500">Q{idx + 1} Type</label>
                            <select
                              value={q.type}
                              onChange={e => handleQuestionChange(idx, 'type', e.target.value)}
                              className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
                            >
                              <option value="mcq">Multiple Choice (MCQ)</option>
                              <option value="tf">True / False</option>
                              <option value="short_answer">Short Written Answer</option>
                              <option value="coding">Coding (Sandboxed Runner)</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[8px] uppercase font-black text-slate-500">Points</label>
                            <input
                              type="number"
                              value={q.points}
                              onChange={e => handleQuestionChange(idx, 'points', +e.target.value)}
                              min={1}
                              className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
                            />
                          </div>
                        </div>

                        {/* Question Text */}
                        <textarea
                          value={q.question}
                          onChange={e => handleQuestionChange(idx, 'question', e.target.value)}
                          placeholder="What is the question text? *"
                          rows={2}
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-600 resize-none focus:outline-none focus:border-primary/50"
                        />

                        {/* Conditional options per type */}
                        {q.type === 'mcq' && (
                          <div className="space-y-2">
                            <label className="text-[8px] uppercase font-black text-slate-500">Options & Correct Answer</label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {q.options.map((opt, oIdx) => (
                                <div key={oIdx} className="flex items-center gap-1.5">
                                  <input
                                    type="radio"
                                    name={`q-${idx}-correct`}
                                    checked={q.correctOption === oIdx}
                                    onChange={() => handleQuestionChange(idx, 'correctOption', oIdx)}
                                    className="w-3.5 h-3.5 accent-primary"
                                  />
                                  <input
                                    value={opt}
                                    onChange={e => handleOptionChange(idx, oIdx, e.target.value)}
                                    placeholder={`Option ${oIdx + 1}`}
                                    className="flex-1 bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {q.type === 'tf' && (
                          <div className="space-y-1">
                            <label className="text-[8px] uppercase font-black text-slate-500">Correct Answer</label>
                            <select
                              value={q.correctAnswer}
                              onChange={e => handleQuestionChange(idx, 'correctAnswer', e.target.value)}
                              className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
                            >
                              <option value="true">True</option>
                              <option value="false">False</option>
                            </select>
                          </div>
                        )}

                        {q.type === 'short_answer' && (
                          <div className="space-y-2">
                            <div>
                              <label className="text-[8px] uppercase font-black text-slate-500">Correct Answer Exemplar</label>
                              <input
                                value={q.correctAnswer}
                                onChange={e => handleQuestionChange(idx, 'correctAnswer', e.target.value)}
                                placeholder="E.g. A database index is a data structure that improves the speed of data retrieval..."
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="text-[8px] uppercase font-black text-slate-500">Keywords (Comma-separated, for grading)</label>
                              <input
                                value={q.keywords?.join(', ')}
                                onChange={e => handleQuestionChange(idx, 'keywords', e.target.value.split(',').map(k => k.trim()).filter(Boolean))}
                                placeholder="E.g. index, retrieval, speed, table"
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white"
                              />
                            </div>
                          </div>
                        )}

                        {q.type === 'coding' && (
                          <div className="space-y-2">
                            <label className="text-[8px] uppercase font-black text-slate-500">Expected main(input) runner test case</label>
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                value={q.testCases?.[0]?.input || ''}
                                onChange={e => handleQuestionChange(idx, 'testCases', [{ input: e.target.value, output: q.testCases?.[0]?.output || '' }])}
                                placeholder="Input (e.g. 5)"
                                className="bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
                              />
                              <input
                                value={q.testCases?.[0]?.output || ''}
                                onChange={e => handleQuestionChange(idx, 'testCases', [{ input: q.testCases?.[0]?.input || '', output: e.target.value }])}
                                placeholder="Output (e.g. 25)"
                                className="bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-black uppercase transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateExam}
                  disabled={creating}
                  className="flex-1 py-2.5 bg-primary hover:bg-primary/95 text-white rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center gap-1.5"
                >
                  {creating ? 'Creating…' : 'Publish Exam'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

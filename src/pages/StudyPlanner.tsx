import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '@/services/api';
import { 
  CheckCircle2, Circle, Clock, AlertTriangle, Plus, Trash2,
  ChevronDown, Calendar, BookOpen, Zap, BarChart2, X, Edit3,
  ArrowRight, Filter
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { format, isToday, isTomorrow, isPast, parseISO } from 'date-fns';

interface Task {
  _id: string;
  title: string;
  subject: string;
  description: string;
  dueDate: string | null;
  priority: 'low' | 'medium' | 'high';
  status: 'todo' | 'in_progress' | 'done';
  estimatedMinutes: number;
  completedAt: string | null;
}

interface Stats {
  total: number;
  done: number;
  dueToday: number;
  dueTomorrow: number;
  overdue: number;
  completionRate: number;
  bySubject: { subject: string; count: number; done: number }[];
}

const PRIORITY_COLORS = {
  high: 'text-red-400 bg-red-500/10 border-red-500/20',
  medium: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  low: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
};

const STATUS_COLORS = {
  todo: 'text-slate-400',
  in_progress: 'text-blue-400',
  done: 'text-emerald-400',
};

function getDueBadge(task: Task) {
  if (!task.dueDate || task.status === 'done') return null;
  const d = parseISO(task.dueDate);
  if (isPast(d) && !isToday(d)) return { label: 'Overdue', cls: 'bg-red-500/10 text-red-400 border-red-500/20' };
  if (isToday(d)) return { label: 'Due Today', cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20' };
  if (isTomorrow(d)) return { label: 'Due Tomorrow', cls: 'bg-blue-500/10 text-blue-400 border-blue-500/20' };
  return null;
}

export default function StudyPlanner() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterDate, setFilterDate] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [showModal, setShowModal] = useState(false);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [form, setForm] = useState({ title: '', subject: '', description: '', dueDate: '', priority: 'medium', estimatedMinutes: 30 });
  const [saving, setSaving] = useState(false);

  const fetchTasks = useCallback(async () => {
    try {
      const params: any = {};
      if (filterDate) params.date = filterDate;
      if (filterStatus) params.status = filterStatus;
      const { data } = await api.get('/planner', { params });
      setTasks(data.tasks || []);
    } catch { toast.error('Failed to load tasks'); }
  }, [filterDate, filterStatus]);

  const fetchStats = useCallback(async () => {
    try {
      const { data } = await api.get('/planner/stats');
      setStats(data.stats);
    } catch { /* skip */ }
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchTasks(), fetchStats()]).finally(() => setLoading(false));
  }, [fetchTasks, fetchStats]);

  const openCreate = () => {
    setEditTask(null);
    setForm({ title: '', subject: '', description: '', dueDate: '', priority: 'medium', estimatedMinutes: 30 });
    setShowModal(true);
  };

  const openEdit = (task: Task) => {
    setEditTask(task);
    setForm({
      title: task.title, subject: task.subject, description: task.description,
      dueDate: task.dueDate ? task.dueDate.split('T')[0] : '',
      priority: task.priority, estimatedMinutes: task.estimatedMinutes
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.title.trim()) { toast.error('Title is required'); return; }
    setSaving(true);
    try {
      if (editTask) {
        await api.put(`/planner/${editTask._id}`, form);
        toast.success('Task updated');
      } else {
        await api.post('/planner', form);
        toast.success('Task created');
      }
      setShowModal(false);
      fetchTasks(); fetchStats();
    } catch { toast.error('Failed to save task'); }
    finally { setSaving(false); }
  };

  const handleStatus = async (task: Task, status: string) => {
    try {
      await api.put(`/planner/${task._id}`, { status });
      setTasks(prev => prev.map(t => t._id === task._id ? { ...t, status: status as any } : t));
      fetchStats();
    } catch { toast.error('Failed to update task'); }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/planner/${id}`);
      setTasks(prev => prev.filter(t => t._id !== id));
      fetchStats();
      toast.success('Task deleted');
    } catch { toast.error('Failed to delete task'); }
  };

  return (
    <div className="flex flex-col h-full bg-[#020617] text-white overflow-hidden">
      {/* Header */}
      <div className="h-14 px-6 flex items-center justify-between border-b border-white/5 bg-white/[0.02] shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
            <Calendar className="w-4 h-4 text-blue-400" />
          </div>
          <h2 className="font-black text-lg uppercase tracking-tight italic">Study Planner</h2>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-primary/90 transition-all">
          <Plus className="w-4 h-4" /> New Task
        </button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="p-6 max-w-5xl mx-auto space-y-6">

          {/* Stats Row */}
          {stats && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { label: 'Due Today', value: stats.dueToday, icon: Clock, cls: stats.dueToday > 0 ? 'text-amber-400' : 'text-slate-500', alert: stats.dueToday > 0 },
                { label: 'Due Tomorrow', value: stats.dueTomorrow, icon: Calendar, cls: 'text-blue-400' },
                { label: 'Overdue', value: stats.overdue, icon: AlertTriangle, cls: stats.overdue > 0 ? 'text-red-400' : 'text-slate-500', alert: stats.overdue > 0 },
                { label: 'Completed', value: stats.done, icon: CheckCircle2, cls: 'text-emerald-400' },
                { label: 'Completion', value: `${stats.completionRate}%`, icon: BarChart2, cls: 'text-primary' },
              ].map(({ label, value, icon: Icon, cls, alert }) => (
                <div key={label} className={cn("bg-white/[0.03] border rounded-2xl p-4", alert ? 'border-current/30' : 'border-white/5')}>
                  <Icon className={cn("w-4 h-4 mb-2", cls)} />
                  <p className={cn("text-2xl font-black", cls)}>{value}</p>
                  <p className="text-[9px] font-black uppercase tracking-widest text-slate-600 mt-0.5">{label}</p>
                </div>
              ))}
            </div>
          )}

          {/* Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            {[
              { label: 'All', val: '' },
              { label: 'Today', val: 'today' },
              { label: 'Tomorrow', val: 'tomorrow' },
              { label: 'Overdue', val: 'overdue' },
              { label: 'This Week', val: 'week' },
            ].map(f => (
              <button key={f.val} onClick={() => setFilterDate(f.val)} className={cn(
                "px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all",
                filterDate === f.val ? "bg-primary text-white" : "bg-white/5 text-slate-400 hover:bg-white/10"
              )}>
                {f.label}
              </button>
            ))}
            <div className="h-4 w-px bg-white/10 mx-1" />
            {['', 'todo', 'in_progress', 'done'].map(s => (
              <button key={s} onClick={() => setFilterStatus(s)} className={cn(
                "px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all",
                filterStatus === s ? "bg-white/15 text-white" : "bg-white/5 text-slate-400 hover:bg-white/10"
              )}>
                {s === '' ? 'All Status' : s.replace('_', ' ')}
              </button>
            ))}
          </div>

          {/* Task List */}
          {loading ? (
            <div className="flex items-center justify-center py-20"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>
          ) : tasks.length === 0 ? (
            <div className="text-center py-20 opacity-20">
              <Calendar className="w-16 h-16 mx-auto mb-4" />
              <p className="text-sm font-black uppercase tracking-widest">No tasks found</p>
              <button onClick={openCreate} className="mt-4 px-4 py-2 bg-white/5 rounded-xl text-xs font-black uppercase hover:bg-white/10 transition-all opacity-100">
                Create your first task
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <AnimatePresence initial={false}>
                {tasks.map((task, i) => {
                  const badge = getDueBadge(task);
                  return (
                    <motion.div
                      key={task._id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ delay: i * 0.03 }}
                      className={cn(
                        "group flex items-start gap-4 p-4 rounded-2xl border transition-all",
                        task.status === 'done'
                          ? "bg-white/[0.01] border-white/5 opacity-60"
                          : "bg-white/[0.03] border-white/5 hover:border-primary/20 hover:bg-white/[0.05]"
                      )}
                    >
                      {/* Status Toggle */}
                      <button
                        onClick={() => handleStatus(task, task.status === 'done' ? 'todo' : task.status === 'todo' ? 'in_progress' : 'done')}
                        className="mt-0.5 shrink-0"
                        title="Cycle status"
                      >
                        {task.status === 'done'
                          ? <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                          : task.status === 'in_progress'
                          ? <ArrowRight className="w-5 h-5 text-blue-400" />
                          : <Circle className="w-5 h-5 text-slate-600 hover:text-white transition-colors" />
                        }
                      </button>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className={cn("text-sm font-bold leading-tight", task.status === 'done' && 'line-through text-slate-500')}>
                            {task.title}
                          </p>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {badge && <span className={cn("text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg border", badge.cls)}>{badge.label}</span>}
                            <span className={cn("text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg border", PRIORITY_COLORS[task.priority])}>{task.priority}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 mt-1.5 text-[10px] text-slate-500">
                          <span className="flex items-center gap-1"><BookOpen className="w-3 h-3" />{task.subject}</span>
                          {task.dueDate && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{format(parseISO(task.dueDate), 'MMM d')}</span>}
                          {task.estimatedMinutes > 0 && <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{task.estimatedMinutes}m</span>}
                          <span className={STATUS_COLORS[task.status]}>{task.status.replace('_', ' ')}</span>
                        </div>
                        {task.description && <p className="text-[10px] text-slate-600 mt-1 line-clamp-1">{task.description}</p>}
                      </div>

                      {/* Actions */}
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        <button onClick={() => openEdit(task)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-500 hover:text-white transition-all">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => handleDelete(task._id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-500 hover:text-red-400 transition-all">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>

      {/* Create/Edit Modal */}
      <AnimatePresence>
        {showModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={e => e.target === e.currentTarget && setShowModal(false)}
          >
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-[#0a0f1e] border border-white/10 rounded-3xl p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-5">
                <h3 className="font-black uppercase italic text-lg">{editTask ? 'Edit Task' : 'New Task'}</h3>
                <button onClick={() => setShowModal(false)} className="p-1.5 rounded-xl hover:bg-white/10 text-slate-500 hover:text-white transition-all">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  placeholder="Task title *" className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-primary/50" />
                <div className="grid grid-cols-2 gap-3">
                  <input value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                    placeholder="Subject (e.g. Math)" className="bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-primary/50" />
                  <input type="date" value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))}
                    className="bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-primary/50" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}
                    className="bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-primary/50">
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                  </select>
                  <input type="number" value={form.estimatedMinutes} onChange={e => setForm(f => ({ ...f, estimatedMinutes: +e.target.value }))}
                    placeholder="Est. minutes" min={5} step={5}
                    className="bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-primary/50" />
                </div>
                <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="Description (optional)" rows={2}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-primary/50 resize-none" />
              </div>

              <div className="flex gap-3 mt-5">
                <button onClick={() => setShowModal(false)} className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-black uppercase transition-all">Cancel</button>
                <button onClick={handleSave} disabled={saving}
                  className="flex-1 py-2.5 bg-primary hover:bg-primary/90 disabled:opacity-40 text-white rounded-xl text-xs font-black uppercase transition-all">
                  {saving ? 'Saving…' : editTask ? 'Update Task' : 'Create Task'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import api from '@/services/api';
import { 
  Search, Users, BookOpen, MessageSquare, FileText, 
  FlaskConical, FileSearch, Hash, ChevronRight, 
  Clock, Loader2, X, Filter
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

type FilterType = 'all' | 'users' | 'rooms' | 'messages' | 'files' | 'notes' | 'exams';

const FILTERS: { key: FilterType; label: string; icon: any }[] = [
  { key: 'all', label: 'All', icon: Search },
  { key: 'users', label: 'Users', icon: Users },
  { key: 'rooms', label: 'Rooms', icon: Hash },
  { key: 'messages', label: 'Messages', icon: MessageSquare },
  { key: 'files', label: 'Files', icon: FileText },
  { key: 'notes', label: 'Notes', icon: FileSearch },
  { key: 'exams', label: 'Exams', icon: FlaskConical },
];

interface SearchResults {
  users: any[];
  rooms: any[];
  messages: any[];
  files: any[];
  meetings: any[];
  notes: any[];
  exams: any[];
  counts: Record<string, number>;
}

export default function SearchPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => { inputRef.current?.focus(); }, []);

  // Ctrl+K shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const doSearch = useCallback(async (q: string, f: FilterType) => {
    if (q.trim().length < 1) { setResults(null); return; }
    setLoading(true);
    try {
      const { data } = await api.get('/search', { params: { q, filter: f } });
      setResults(data);
    } catch { setResults(null); }
    finally { setLoading(false); }
  }, []);

  const handleInput = (val: string) => {
    setQuery(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(val, filter), 300);
  };

  const handleFilter = (f: FilterType) => {
    setFilter(f);
    if (query.trim()) doSearch(query, f);
  };

  const totalResults = results
    ? Object.entries(results.counts).filter(([k]) => k !== 'total').reduce((a, [, v]) => a + v, 0)
    : 0;

  return (
    <div className="flex flex-col h-full bg-[#020617] text-white overflow-hidden">
      {/* Search Header */}
      <div className="border-b border-white/5 bg-white/[0.02] backdrop-blur-sm px-6 py-4 shrink-0">
        <div className="max-w-3xl mx-auto">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
            <input
              ref={inputRef}
              value={query}
              onChange={e => handleInput(e.target.value)}
              placeholder="Search users, rooms, notes, exams…"
              className="w-full bg-white/5 border border-white/10 rounded-2xl pl-12 pr-12 py-3 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-primary/50 focus:bg-white/[0.07] transition-all"
            />
            {loading && <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-primary" />}
            {!loading && query && (
              <button onClick={() => { setQuery(''); setResults(null); }} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-1 mt-3 overflow-x-auto pb-1">
            {FILTERS.map(f => (
              <button
                key={f.key}
                onClick={() => handleFilter(f.key)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap",
                  filter === f.key ? "bg-primary text-white" : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
                )}
              >
                <f.icon className="w-3 h-3" />
                {f.label}
                {results && f.key !== 'all' && results.counts[f.key] > 0 && (
                  <span className="bg-white/20 rounded-full px-1.5 text-[8px]">{results.counts[f.key]}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="max-w-3xl mx-auto p-6">
          {!query && (
            <div className="text-center py-20 opacity-20">
              <Search className="w-16 h-16 mx-auto mb-4" />
              <p className="text-sm font-black uppercase tracking-widest">Start typing to search</p>
              <p className="text-xs mt-2">Ctrl+K to focus</p>
            </div>
          )}

          {query && !loading && results && totalResults === 0 && (
            <div className="text-center py-20 opacity-30">
              <Search className="w-12 h-12 mx-auto mb-4" />
              <p className="text-sm font-black uppercase tracking-widest">No results for "{query}"</p>
            </div>
          )}

          <AnimatePresence mode="wait">
            {results && totalResults > 0 && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">

                {/* Users */}
                {(filter === 'all' || filter === 'users') && results.users.length > 0 && (
                  <Section title="Users" icon={Users} count={results.users.length}>
                    {results.users.map(u => (
                      <ResultRow key={u._id} onClick={() => navigate(`/app/profile/${u._id}`)}>
                        <Avatar name={u.displayName} url={u.avatarUrl} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-white">{u.displayName}</p>
                          <p className="text-[10px] text-slate-500 truncate">{u.email} · Lv.{u.level}</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-600 shrink-0" />
                      </ResultRow>
                    ))}
                  </Section>
                )}

                {/* Rooms */}
                {(filter === 'all' || filter === 'rooms') && results.rooms.length > 0 && (
                  <Section title="Study Rooms" icon={Hash} count={results.rooms.length}>
                    {results.rooms.map(r => (
                      <ResultRow key={r._id} onClick={() => navigate(`/app/study-rooms/${r._id}`)}>
                        <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
                          <Hash className="w-4 h-4 text-emerald-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-white">{r.name}</p>
                          <p className="text-[10px] text-slate-500">{r.members?.length || 0} members</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-600 shrink-0" />
                      </ResultRow>
                    ))}
                  </Section>
                )}

                {/* Messages */}
                {(filter === 'all' || filter === 'messages') && results.messages.length > 0 && (
                  <Section title="Messages" icon={MessageSquare} count={results.messages.length}>
                    {results.messages.map(m => (
                      <ResultRow key={m._id} onClick={() => navigate(`/app/study-rooms/${m.roomId}`)}>
                        <Avatar name={m.senderId?.displayName || '?'} url={m.senderId?.avatarUrl} size="sm" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-white">{m.senderId?.displayName}</p>
                          <p className="text-[10px] text-slate-400 truncate">{m.content}</p>
                        </div>
                        <p className="text-[9px] text-slate-600 shrink-0">{m.createdAt ? format(new Date(m.createdAt), 'MMM d') : ''}</p>
                      </ResultRow>
                    ))}
                  </Section>
                )}

                {/* Files */}
                {(filter === 'all' || filter === 'files') && results.files.length > 0 && (
                  <Section title="Files" icon={FileText} count={results.files.length}>
                    {results.files.map(f => (
                      <ResultRow key={f._id} onClick={() => f.url && window.open(f.url, '_blank')}>
                        <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4 text-blue-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-white truncate">{f.name}</p>
                          <p className="text-[10px] text-slate-500">{f.uploadedBy?.displayName} · {f.type?.toUpperCase()}</p>
                        </div>
                      </ResultRow>
                    ))}
                  </Section>
                )}

                {/* Notes */}
                {(filter === 'all' || filter === 'notes') && results.notes.length > 0 && (
                  <Section title="Notes" icon={FileSearch} count={results.notes.length}>
                    {results.notes.map(n => (
                      <ResultRow key={n._id} onClick={() => navigate(`/app/study-rooms/${n.roomId}`)}>
                        <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0">
                          <FileSearch className="w-4 h-4 text-purple-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-white">{n.title || 'Untitled Notes'}</p>
                          <p className="text-[10px] text-slate-500 truncate">{n.preview}</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-600 shrink-0" />
                      </ResultRow>
                    ))}
                  </Section>
                )}

                {/* Exams */}
                {(filter === 'all' || filter === 'exams') && results.exams.length > 0 && (
                  <Section title="Exams" icon={FlaskConical} count={results.exams.length}>
                    {results.exams.map(e => (
                      <ResultRow key={e._id} onClick={() => navigate('/app/exams')}>
                        <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                          <FlaskConical className="w-4 h-4 text-amber-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-white">{e.title}</p>
                          <p className="text-[10px] text-slate-500">{e.questions?.length || 0} questions · {e.duration} min{e.tags?.length > 0 ? ` · ${e.tags.join(', ')}` : ''}</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-600 shrink-0" />
                      </ResultRow>
                    ))}
                  </Section>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function Section({ title, icon: Icon, count, children }: any) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <Icon className="w-3.5 h-3.5 text-slate-500" />
        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{title}</span>
        <span className="text-[9px] bg-white/5 rounded-full px-2 py-0.5 text-slate-500">{count}</span>
      </div>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function ResultRow({ onClick, children }: any) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/5 hover:bg-white/[0.06] hover:border-primary/20 transition-all text-left"
    >
      {children}
    </button>
  );
}

function Avatar({ name, url, size = 'md' }: { name: string; url?: string; size?: 'sm' | 'md' }) {
  const cls = size === 'sm' ? 'w-7 h-7 text-[10px]' : 'w-9 h-9 text-xs';
  if (url) return <img src={url} className={cn(cls, 'rounded-full object-cover shrink-0')} alt={name} />;
  return (
    <div className={cn(cls, 'rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center font-black text-primary shrink-0')}>
      {name?.charAt(0).toUpperCase()}
    </div>
  );
}

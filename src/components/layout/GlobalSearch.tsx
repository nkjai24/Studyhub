import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Search, Users, Hash, MessageSquare, X, Loader2, File, 
  Video, Calendar, User, Layout, Filter, ChevronDown 
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiService } from '@/lib/api-service';
import { cn } from '@/lib/utils';
import { useDebounce } from '@/hooks/useDebounce';

interface SearchResults {
  users: any[];
  rooms: any[];
  messages: any[];
  files: any[];
  meetings: any[];
}

export function GlobalSearch() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults>({ users: [], rooms: [], messages: [], files: [], meetings: [] });
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  // Filters State
  const [activeFilter, setActiveFilter] = useState<'all' | 'users' | 'rooms' | 'messages' | 'files' | 'meetings'>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [fileTypeFilter, setFileTypeFilter] = useState<'all' | 'pdf' | 'docx' | 'image' | 'video' | 'zip'>('all');

  const debouncedQuery = useDebounce(query, 300);

  // CTRL + K and ESC key handler
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen(v => !v);
      }
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 50);
  }, [isOpen]);

  const fetchResults = useCallback(async (q: string) => {
    if (q.length < 1) { 
      setResults({ users: [], rooms: [], messages: [], files: [], meetings: [] }); 
      return; 
    }
    setIsLoading(true);
    try {
      let url = `/search?q=${encodeURIComponent(q)}&filter=${activeFilter}`;
      if (dateFilter !== 'all') url += `&date=${dateFilter}`;
      if (fileTypeFilter !== 'all' && activeFilter === 'files') url += `&fileType=${fileTypeFilter}`;

      const { data } = await apiService.get(url);
      setResults({
        users: data.users || [],
        rooms: data.rooms || [],
        messages: data.messages || [],
        files: data.files || [],
        meetings: data.meetings || []
      });
    } catch {
      // silent fallback
    } finally {
      setIsLoading(false);
    }
  }, [activeFilter, dateFilter, fileTypeFilter]);

  useEffect(() => { 
    fetchResults(debouncedQuery); 
  }, [debouncedQuery, fetchResults]);

  const handleSelect = (type: string, id: string) => {
    setIsOpen(false);
    setQuery('');
    if (type === 'user') navigate(`/app/dm/${id}`);
    else if (type === 'room') navigate(`/app/study-rooms/${id}`);
    else if (type === 'meeting') navigate(`/app/meeting/${id}`);
  };

  const hasResults = 
    results.users.length > 0 || 
    results.rooms.length > 0 || 
    results.messages.length > 0 ||
    results.files.length > 0 ||
    results.meetings.length > 0;

  return (
    <>
      {/* Trigger */}
      <button
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 w-full px-3 py-2 rounded-xl bg-white/[0.03] border border-white/5 hover:bg-white/[0.06] transition-all text-slate-500 hover:text-slate-400 text-left"
      >
        <Search className="w-3.5 h-3.5 flex-shrink-0" />
        <span className="text-[10px] font-black uppercase tracking-widest flex-1">Search</span>
        <kbd className="px-1.5 py-0.5 bg-white/5 rounded text-[9px] font-black border border-white/10">⌘K</kbd>
      </button>

      {/* Search Modal */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[200] flex items-start justify-center pt-[10vh] px-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            />

            {/* Container Box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="relative w-full max-w-2xl bg-[#0f172a] border border-white/10 rounded-[1.5rem] shadow-[0_25px_80px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col max-h-[80vh]"
            >
              {/* Input Header */}
              <div className="flex items-center gap-3 px-5 py-4 border-b border-white/5 bg-black/10">
                {isLoading
                  ? <Loader2 className="w-4 h-4 text-primary animate-spin flex-shrink-0" />
                  : <Search className="w-4 h-4 text-slate-500 flex-shrink-0" />
                }
                <input
                  ref={inputRef}
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Search rooms, messages, meetings, files..."
                  className="flex-1 bg-transparent text-white text-sm font-medium placeholder:text-slate-600 focus:outline-none"
                />
                {query && (
                  <button onClick={() => setQuery('')} className="text-slate-600 hover:text-slate-400">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Advanced Search Options Banner */}
              <div className="px-5 py-2.5 border-b border-white/5 bg-white/[0.01] flex flex-wrap items-center gap-4 text-[10px]">
                {/* Category Selector */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-slate-500 font-bold uppercase">Filter:</span>
                  {(['all', 'users', 'rooms', 'messages', 'files', 'meetings'] as const).map(f => (
                    <button
                      key={f}
                      onClick={() => { setActiveFilter(f); setFileTypeFilter('all'); }}
                      className={cn(
                        "px-2.5 py-1 rounded-lg font-black uppercase tracking-wider transition-all",
                        activeFilter === f ? "bg-primary text-white" : "bg-white/5 text-slate-400 hover:text-white"
                      )}
                    >
                      {f}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3 ml-auto flex-wrap">
                  {/* Date Filter */}
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    <select
                      value={dateFilter}
                      onChange={e => setDateFilter(e.target.value as any)}
                      className="bg-transparent text-slate-400 font-bold uppercase outline-none cursor-pointer border-none p-0 focus:ring-0 text-[10px]"
                    >
                      <option value="all">Anytime</option>
                      <option value="today">Today</option>
                      <option value="week">Past Week</option>
                      <option value="month">Past Month</option>
                    </select>
                  </div>

                  {/* File Type Filter */}
                  {activeFilter === 'files' && (
                    <div className="flex items-center gap-1.5 border-l border-white/10 pl-3">
                      <Filter className="w-3.5 h-3.5 text-slate-500" />
                      <select
                        value={fileTypeFilter}
                        onChange={e => setFileTypeFilter(e.target.value as any)}
                        className="bg-transparent text-slate-400 font-bold uppercase outline-none cursor-pointer border-none p-0 focus:ring-0 text-[10px]"
                      >
                        <option value="all">All Files</option>
                        <option value="pdf">PDFs</option>
                        <option value="docx">Word</option>
                        <option value="image">Images</option>
                        <option value="video">Videos</option>
                        <option value="zip">ZIP Archives</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>

              {/* Scrollable Results List */}
              <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-4">
                {!query && (
                  <div className="py-16 text-center text-slate-600">
                    <Search className="w-12 h-12 mx-auto mb-3 opacity-30 text-primary" />
                    <p className="text-[10px] font-black uppercase tracking-widest">Type to search StudyHub</p>
                  </div>
                )}

                {query && !hasResults && !isLoading && (
                  <div className="py-16 text-center text-slate-600">
                    <p className="text-[10px] font-black uppercase tracking-widest">No matching results for "{query}"</p>
                  </div>
                )}

                {/* 1. Users */}
                {results.users.length > 0 && (
                  <div>
                    <p className="px-3 py-1 text-[9px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1.5 border-b border-white/5 pb-1">
                      <Users className="w-3.5 h-3.5 text-emerald-400" /> Users ({results.users.length})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1.5">
                      {results.users.map(u => (
                        <button
                          key={u._id}
                          onClick={() => handleSelect('user', u._id)}
                          className="flex items-center gap-3 px-3 py-2 rounded-xl bg-white/[0.01] border border-white/5 hover:border-primary/30 transition-all text-left"
                        >
                          <div className="w-8 h-8 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center font-black text-xs text-emerald-400 uppercase shrink-0">
                            {u.displayName?.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-white truncate">{u.displayName}</p>
                            <p className="text-[9px] text-muted-foreground truncate">{u.bio || 'Study squad member'}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2. Rooms */}
                {results.rooms.length > 0 && (
                  <div>
                    <p className="px-3 py-1 text-[9px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1.5 border-b border-white/5 pb-1">
                      <Hash className="w-3.5 h-3.5 text-primary" /> Study Rooms ({results.rooms.length})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1.5">
                      {results.rooms.map(r => (
                        <button
                          key={r._id}
                          onClick={() => handleSelect('room', r._id)}
                          className="flex items-center gap-3 px-3 py-2 rounded-xl bg-white/[0.01] border border-white/5 hover:border-primary/30 transition-all text-left"
                        >
                          <Hash className="w-4 h-4 text-slate-500 shrink-0" />
                          <p className="font-bold text-xs text-white uppercase italic truncate">{r.name}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Meetings */}
                {results.meetings.length > 0 && (
                  <div>
                    <p className="px-3 py-1 text-[9px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1.5 border-b border-white/5 pb-1">
                      <Video className="w-3.5 h-3.5 text-purple-400" /> Video Meetings ({results.meetings.length})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1.5">
                      {results.meetings.map(m => (
                        <button
                          key={m._id}
                          onClick={() => handleSelect('meeting', m.meetingCode)}
                          className="flex items-center gap-3 px-3 py-2 rounded-xl bg-white/[0.01] border border-white/5 hover:border-primary/30 transition-all text-left"
                        >
                          <Video className="w-4 h-4 text-purple-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-white truncate">{m.meetingName}</p>
                            <p className="text-[9px] font-black text-purple-400 uppercase tracking-widest">Code: {m.meetingCode}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 4. Files / Resources */}
                {results.files.length > 0 && (
                  <div>
                    <p className="px-3 py-1 text-[9px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1.5 border-b border-white/5 pb-1">
                      <File className="w-3.5 h-3.5 text-yellow-400" /> Files & Documents ({results.files.length})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1.5">
                      {results.files.map(f => (
                        <a
                          key={f._id}
                          href={f.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-3 px-3 py-2 rounded-xl bg-white/[0.01] border border-white/5 hover:border-primary/30 transition-all text-left"
                        >
                          <File className="w-4 h-4 text-yellow-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-xs text-white truncate">{f.name}</p>
                            <p className="text-[9px] font-black text-slate-500 uppercase">{f.type} file</p>
                          </div>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5. Messages */}
                {results.messages.length > 0 && (
                  <div>
                    <p className="px-3 py-1 text-[9px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1.5 border-b border-white/5 pb-1">
                      <MessageSquare className="w-3.5 h-3.5 text-pink-400" /> Chat Messages ({results.messages.length})
                    </p>
                    <div className="space-y-1.5 pt-1.5">
                      {results.messages.map(m => (
                        <div key={m._id} className="p-3 rounded-xl bg-white/[0.01] border border-white/5 text-left">
                          <div className="flex justify-between items-center gap-2 mb-1">
                            <p className="text-[9px] font-black uppercase tracking-widest text-primary">{m.senderName}</p>
                            <p className="text-[8px] text-slate-600">{new Date(m.createdAt).toLocaleDateString()}</p>
                          </div>
                          <p className="text-xs text-slate-300 line-clamp-2">{m.content}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-5 py-3 border-t border-white/5 flex items-center justify-between bg-black/20 text-[9px] font-black uppercase tracking-widest text-slate-600">
                <span>Press Esc to close</span>
                <span>StudyHub Advanced Search</span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

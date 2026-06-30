import { useEffect, useState, useRef, useCallback } from 'react';
import { getSocket } from '@/lib/socket-client';
import { useAuthStore } from '@/stores/useAuthStore';
import { apiService } from '@/lib/api-service';
import api from '@/services/api';
import { 
  Save, FileText, Clock, Users, Maximize2, Minimize2, 
  Bold, Italic, Underline, List, ListOrdered, Code, Heading1, Heading2,
  Download, History, BookmarkPlus, RotateCcw, X, Loader2, FileCode, File as FilePdf,
  Sparkles, BookOpen, Brain, HelpCircle, GraduationCap
} from 'lucide-react';
import { cn } from '@/lib/utils';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { toast } from 'sonner';
import { jsPDF } from 'jspdf';
import { motion, AnimatePresence } from 'framer-motion';

interface CollaborativeNotesProps {
  roomId: string;
}

interface NoteVersion {
  versionId: string;
  title: string;
  createdAt: string;
  createdBy?: { displayName: string };
}

interface NoteSummary {
  wordCount: number;
  readingTime: string;
  readingLevel: string;
  difficulty: string;
  difficultyColor: string;
  fleschScore: number;
  keywords: { word: string; count: number }[];
  keyPoints: string[];
  sections: { level: number; title: string }[];
  shortSummary: string;
}

export function CollaborativeNotes({ roomId }: CollaborativeNotesProps) {
  const { user } = useAuthStore();
  const socket = getSocket();

  const [title, setTitle] = useState("Untitled Notes");
  const [content, setContent] = useState("");
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [collaborators, setCollaborators] = useState<string[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Versioning state
  const [versions, setVersions] = useState<NoteVersion[]>([]);
  const [showVersions, setShowVersions] = useState(false);
  const [versionNameInput, setVersionNameInput] = useState('');
  const [showSaveVersionModal, setShowSaveVersionModal] = useState(false);
  const [isSavingVersion, setIsSavingVersion] = useState(false);

  // Summary State
  const [showSummary, setShowSummary] = useState(false);
  const [summaryData, setSummaryData] = useState<NoteSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isIncomingChange = useRef(false);
  const isDirty = useRef(false);
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);

  const fetchNotes = useCallback(async () => {
    try {
      const { data } = await apiService.get(`/api/notes/${roomId}`);
      if (data?.note) {
        setTitle(data.note.title || "Untitled Notes");
        setContent(data.note.content || "");
        if (data.note.updatedAt) setLastSaved(new Date(data.note.updatedAt));
      }
    } catch (err) {
      console.error("Failed to fetch notes:", err);
    }
  }, [roomId]);

  const fetchVersions = async () => {
    try {
      const { data } = await api.get(`/notes/${roomId}/versions`);
      if (data?.success) setVersions(data.versions || []);
    } catch { /* silently fallback */ }
  };

  const saveNotes = useCallback(async (t: string, c: string) => {
    if (!isDirty.current) return;
    setIsSaving(true);
    try {
      await api.put(`/notes/${roomId}`, { title: t, content: c });
      setLastSaved(new Date());
      isDirty.current = false;
    } catch (err) {
      console.error("Autosave failed:", err);
    } finally {
      setIsSaving(false);
    }
  }, [roomId]);

  // 5-second autosave interval
  useEffect(() => {
    fetchNotes();
    fetchVersions();

    const interval = setInterval(() => {
      saveNotes(title, content);
    }, 5000);

    return () => clearInterval(interval);
  }, [roomId, fetchNotes, saveNotes, title, content]);

  useEffect(() => {
    // Join note socket room
    socket.emit('note:join', { roomId, user: user?.displayName });

    const handleNoteUpdated = (data: any) => {
      if (data.roomId !== roomId) return;
      isIncomingChange.current = true;
      if (data.title !== undefined) setTitle(data.title);
      if (data.content !== undefined) setContent(data.content);
      setTimeout(() => { isIncomingChange.current = false; }, 50);
    };

    const handleCollaboratorJoined = (data: any) => {
      if (data.user) setCollaborators(prev => Array.from(new Set([...prev, data.user])));
    };

    const handleCollaboratorLeft = (data: any) => {
      if (data.user) setCollaborators(prev => prev.filter(u => u !== data.user));
    };

    socket.on('note:updated', handleNoteUpdated);
    socket.on('note:collaborator-joined', handleCollaboratorJoined);
    socket.on('note:collaborator-left', handleCollaboratorLeft);

    return () => {
      socket.emit('note:leave', { roomId, user: user?.displayName });
      socket.off('note:updated', handleNoteUpdated);
      socket.off('note:collaborator-joined', handleCollaboratorJoined);
      socket.off('note:collaborator-left', handleCollaboratorLeft);
    };
  }, [roomId, user?.displayName]);

  // Handle local typing with 500ms debounced socket emit (last-write-wins)
  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setContent(val);
    isDirty.current = true;

    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      socket.emit('note:update', { roomId, content: val, title, senderId: user?.id, senderName: user?.displayName });
    }, 500);
  };

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setTitle(val);
    isDirty.current = true;

    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      socket.emit('note:update', { roomId, content, title: val, senderId: user?.id, senderName: user?.displayName });
    }, 500);
  };

  const applyMarkdown = (prefix: string, suffix: string = prefix) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentText = textarea.value;

    const selectedText = currentText.substring(start, end);
    const before = currentText.substring(0, start);
    const after = currentText.substring(end);

    const newText = before + prefix + selectedText + suffix + after;
    setContent(newText);
    isDirty.current = true;

    socket.emit('note:update', { roomId, content: newText, title, senderId: user?.id });

    requestAnimationFrame(() => {
      textarea.focus();
      textarea.selectionStart = start + prefix.length;
      textarea.selectionEnd = end + prefix.length;
    });
  };

  const handleSaveVersion = async () => {
    try {
      setIsSavingVersion(true);
      await api.post(`/notes/${roomId}/versions`, { title: versionNameInput || undefined });
      toast.success("Note snapshot saved");
      setVersionNameInput('');
      setShowSaveVersionModal(false);
      await fetchVersions();
    } catch {
      toast.error("Failed to save version snapshot");
    } finally {
      setIsSavingVersion(false);
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    try {
      await api.post(`/notes/${roomId}/restore/${versionId}`);
      toast.success("Note restored to selected version");
      setShowVersions(false);
      await fetchNotes();
    } catch {
      toast.error("Failed to restore version");
    }
  };

  const handleSummarize = async () => {
    if (content.trim().length < 50) {
      toast.error("Notes are too short to compile summaries. Add more content first.");
      return;
    }
    setLoadingSummary(true);
    setShowSummary(true);
    try {
      const { data } = await api.post(`/notes/${roomId}/summarize`);
      if (data.success) {
        setSummaryData(data);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to generate summary");
      setShowSummary(false);
    } finally {
      setLoadingSummary(false);
    }
  };

  const exportPDF = () => {
    try {
      const pdf = new jsPDF();
      pdf.setFontSize(16);
      pdf.text(title || 'Notes', 10, 15);
      pdf.setFontSize(10);
      
      const lines = pdf.splitTextToSize(content, 180);
      pdf.text(lines, 10, 25);
      pdf.save(`${title.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}.pdf`);
      toast.success("Notes exported as PDF");
    } catch {
      toast.error("PDF Export failed");
    }
  };

  const exportTXT = () => {
    try {
      const blob = new Blob([`${title.toUpperCase()}\n\n${content}`], { type: 'text/plain' });
      const link = document.createElement('a');
      link.download = `${title.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}.txt`;
      link.href = URL.createObjectURL(blob);
      link.click();
      toast.success("Notes exported as TXT");
    } catch {
      toast.error("TXT Export failed");
    }
  };

  const exportMarkdown = () => {
    try {
      const blob = new Blob([`# ${title}\n\n${content}`], { type: 'text/markdown' });
      const link = document.createElement('a');
      link.download = `${title.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}.md`;
      link.href = URL.createObjectURL(blob);
      link.click();
      toast.success("Notes exported as Markdown");
    } catch {
      toast.error("Markdown Export failed");
    }
  };

  return (
    <div className={cn(
      "flex-1 flex flex-col bg-[#020617] rounded-3xl border border-white/5 overflow-hidden shadow-2xl transition-all duration-500 relative",
      isFullscreen && "fixed inset-0 z-50 rounded-none"
    )}>
      {/* Header */}
      <div className="h-16 px-6 flex items-center justify-between border-b border-white/5 bg-white/[0.02]">
        <div className="flex items-center gap-4 flex-1">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20">
            <FileText className="w-5 h-5 text-primary" />
          </div>
          <input 
            value={title}
            onChange={handleTitleChange}
            placeholder="Note Title..."
            className="bg-transparent border-none focus:ring-0 text-lg font-black uppercase tracking-tight text-white/90 placeholder:text-white/10 w-full max-md:max-w-[150px] italic"
          />
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white/30">
            {isSaving ? (
              <span className="flex items-center gap-2 text-primary animate-pulse">
                <Save className="w-3 h-3" /> Autosaving (5s)...
              </span>
            ) : (
              lastSaved && (
                <span className="flex items-center gap-2">
                  <Clock className="w-3 h-3" /> Last saved {lastSaved.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              )
            )}
          </div>

          {/* Collaborators Avatar Stack */}
          <div className="flex items-center -space-x-2">
            {collaborators.map((u, i) => (
              <div 
                key={u + i} 
                title={`${u} is in this note`}
                className="w-7 h-7 rounded-full border-2 border-[#020617] bg-primary flex items-center justify-center text-[10px] font-black uppercase shadow-lg text-white"
              >
                {u.charAt(0)}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button 
              onClick={handleSummarize}
              className="px-3 py-1.5 rounded-xl bg-primary/10 border border-primary/20 text-primary hover:bg-primary/20 text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-all"
              title="Compile Note Summary Metrics"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Summarize
            </button>
            <button 
              onClick={() => setShowSaveVersionModal(true)}
              className="p-2 rounded-xl bg-white/5 text-white/40 hover:bg-white/10 hover:text-white transition-colors"
              title="Save Snapshot Version"
            >
              <BookmarkPlus className="w-4 h-4" />
            </button>
            <button 
              onClick={() => { setShowVersions(!showVersions); fetchVersions(); }}
              className="p-2 rounded-xl bg-white/5 text-white/40 hover:bg-white/10 hover:text-white transition-colors"
              title="Version History"
            >
              <History className="w-4 h-4" />
            </button>
            <button 
              onClick={() => setShowPreview(!showPreview)}
              className={cn(
                "h-9 px-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                showPreview ? "bg-primary text-white" : "bg-white/5 text-white/40 hover:bg-white/10"
              )}
            >
              {showPreview ? 'Edit' : 'Preview'}
            </button>
            <button 
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="w-9 h-9 rounded-xl bg-white/5 flex items-center justify-center text-white/40 hover:bg-white/10"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Editor Toolbar */}
      {!showPreview && (
        <div className="px-6 py-2 flex items-center gap-1 border-b border-white/5 bg-white/[0.01] overflow-x-auto justify-between">
          <div className="flex items-center gap-1">
            <ToolbarBtn icon={Heading1} onClick={() => applyMarkdown("# ", "")} tooltip="Heading 1" />
            <ToolbarBtn icon={Heading2} onClick={() => applyMarkdown("## ", "")} tooltip="Heading 2" />
            <div className="w-px h-6 bg-white/10 mx-2" />
            <ToolbarBtn icon={Bold} onClick={() => applyMarkdown("**")} tooltip="Bold" />
            <ToolbarBtn icon={Italic} onClick={() => applyMarkdown("*")} tooltip="Italic" />
            <ToolbarBtn icon={Underline} onClick={() => applyMarkdown("<u>", "</u>")} tooltip="Underline" />
            <div className="w-px h-6 bg-white/10 mx-2" />
            <ToolbarBtn icon={List} onClick={() => applyMarkdown("- ", "")} tooltip="Bullet List" />
            <ToolbarBtn icon={ListOrdered} onClick={() => applyMarkdown("1. ", "")} tooltip="Numbered List" />
            <ToolbarBtn icon={Code} onClick={() => applyMarkdown("```\n", "\n```")} tooltip="Code Block" />
          </div>

          {/* Export buttons */}
          <div className="flex items-center gap-1">
            <ToolbarBtn icon={FilePdf} onClick={exportPDF} tooltip="Export PDF" />
            <ToolbarBtn icon={Download} onClick={exportTXT} tooltip="Export TXT" />
            <ToolbarBtn icon={FileCode} onClick={exportMarkdown} tooltip="Export Markdown" />
          </div>
        </div>
      )}

      {/* Main Area */}
      <div className="flex-1 flex min-h-0 relative">
        <textarea 
          ref={textareaRef}
          value={content}
          onChange={handleContentChange}
          placeholder="Start typing collaborative notes... Auto-saves every 5s with real-time sync!"
          className={cn(
            "flex-1 bg-transparent p-8 text-lg font-medium leading-relaxed text-white/80 focus:outline-none resize-none custom-scrollbar",
            showPreview && "hidden"
          )}
        />
        
        {showPreview && (
          <div className="flex-1 p-8 overflow-y-auto prose prose-invert max-w-none custom-scrollbar bg-white/[0.01]">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {content}
            </ReactMarkdown>
          </div>
        )}

        {/* Summarize Drawer Overlay */}
        <AnimatePresence>
          {showSummary && (
            <motion.div 
              initial={{ x: '100%' }} 
              animate={{ x: 0 }} 
              exit={{ x: '100%' }} 
              className="absolute right-0 top-0 bottom-0 w-80 sm:w-96 bg-[#0a0f1e]/98 backdrop-blur-xl border-l border-white/5 z-40 p-5 flex flex-col shadow-2xl overflow-y-auto custom-scrollbar"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-4 shrink-0">
                <span className="text-xs font-black uppercase tracking-widest italic flex items-center gap-2">
                  <Brain className="w-4 h-4 text-primary animate-pulse" /> Note Analysis & Outline
                </span>
                <button onClick={() => setShowSummary(false)} className="text-slate-500 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {loadingSummary ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-2">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Analysing notes structure...</p>
                </div>
              ) : summaryData ? (
                <div className="space-y-6 text-xs text-slate-300">
                  {/* Summary Sentence */}
                  <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                    <h4 className="text-[9px] font-black uppercase tracking-wider text-slate-500 mb-1">Executive Summary</h4>
                    <p className="leading-relaxed font-medium">{summaryData.shortSummary}</p>
                  </div>

                  {/* Difficulty & Metrics */}
                  <div>
                    <h4 className="text-[9px] font-black uppercase tracking-wider text-slate-500 mb-2">Readability Metrics</h4>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-white/[0.01] border border-white/5 p-2 rounded-lg">
                        <p className="text-[8px] font-black text-slate-500 uppercase">Difficulty</p>
                        <p className="text-sm font-black text-white mt-0.5">{summaryData.difficulty}</p>
                      </div>
                      <div className="bg-white/[0.01] border border-white/5 p-2 rounded-lg">
                        <p className="text-[8px] font-black text-slate-500 uppercase">Reading Grade</p>
                        <p className="text-sm font-black text-white mt-0.5">{summaryData.readingLevel}</p>
                      </div>
                      <div className="bg-white/[0.01] border border-white/5 p-2 rounded-lg">
                        <p className="text-[8px] font-black text-slate-500 uppercase">Read Time</p>
                        <p className="text-sm font-black text-white mt-0.5">{summaryData.readingTime}</p>
                      </div>
                      <div className="bg-white/[0.01] border border-white/5 p-2 rounded-lg">
                        <p className="text-[8px] font-black text-slate-500 uppercase">Flesch Index</p>
                        <p className="text-sm font-black text-white mt-0.5">{summaryData.fleschScore}/100</p>
                      </div>
                    </div>
                  </div>

                  {/* Keywords */}
                  <div>
                    <h4 className="text-[9px] font-black uppercase tracking-wider text-slate-500 mb-2">Subject Keywords</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {summaryData.keywords.map((k, idx) => (
                        <span key={idx} className="px-2 py-0.5 bg-primary/10 border border-primary/20 text-primary text-[10px] font-bold rounded-lg flex items-center gap-1.5">
                          {k.word} <span className="text-[8px] text-primary/50">({k.count})</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Key Points */}
                  {summaryData.keyPoints.length > 0 && (
                    <div>
                      <h4 className="text-[9px] font-black uppercase tracking-wider text-slate-500 mb-2">Extracted Key Points</h4>
                      <ul className="space-y-1.5 list-disc list-inside">
                        {summaryData.keyPoints.map((point, idx) => (
                          <li key={idx} className="leading-relaxed pl-1 text-slate-300">
                            {point}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Sections Outline */}
                  {summaryData.sections.length > 0 && (
                    <div>
                      <h4 className="text-[9px] font-black uppercase tracking-wider text-slate-500 mb-2">Outline Sections</h4>
                      <div className="space-y-1 pl-1">
                        {summaryData.sections.map((sec, idx) => (
                          <p key={idx} className={cn(
                            "leading-normal font-semibold",
                            sec.level === 1 ? "text-white pl-0" : sec.level === 2 ? "text-slate-400 pl-2" : "text-slate-500 pl-4"
                          )}>
                            {sec.level === 1 ? '# ' : sec.level === 2 ? '## ' : '### '}{sec.title}
                          </p>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer Info */}
      <div className="h-10 px-6 flex items-center border-t border-white/5 bg-white/[0.01] text-[9px] font-black uppercase tracking-widest text-white/20 justify-between">
        <div className="flex items-center gap-4">
          <span>Words: {content.split(/\s+/).filter(Boolean).length}</span>
          <span>Characters: {content.length}</span>
        </div>
        <div className="flex items-center gap-1 text-primary/60 font-bold">
          <Users className="w-3.5 h-3.5" />
          <span>{collaborators.length + 1} Active Collaborators</span>
        </div>
      </div>

      {/* Save Version Modal */}
      <AnimatePresence>
        {showSaveVersionModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }} className="bg-card border border-border p-5 rounded-2xl w-full max-w-md shadow-2xl">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-sm font-black uppercase tracking-widest italic flex items-center gap-2">
                  <BookmarkPlus className="w-4 h-4 text-primary" /> Save Note Version Snapshot
                </h3>
                <button onClick={() => setShowSaveVersionModal(false)} className="text-muted-foreground hover:text-foreground">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                value={versionNameInput}
                onChange={e => setVersionNameInput(e.target.value)}
                placeholder="Snapshot description (e.g. Chapter 1 draft)"
                className="w-full px-3 py-2 bg-background border border-border rounded-xl text-sm mb-4 focus:outline-none focus:border-primary"
              />
              <div className="flex justify-end gap-2">
                <button onClick={() => setShowSaveVersionModal(false)} className="px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground">
                  Cancel
                </button>
                <button onClick={handleSaveVersion} disabled={isSavingVersion} className="px-4 py-1.5 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1">
                  {isSavingVersion ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Save Snapshot'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Versions Sidebar Drawer */}
      <AnimatePresence>
        {showVersions && (
          <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} className="absolute right-0 top-0 bottom-0 w-80 bg-card/95 backdrop-blur-xl border-l border-border z-40 p-4 flex flex-col shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <span className="text-xs font-black uppercase tracking-widest italic flex items-center gap-2">
                <History className="w-4 h-4 text-primary" /> Version History
              </span>
              <button onClick={() => setShowVersions(false)} className="text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-3 space-y-2 custom-scrollbar">
              {versions.length === 0 ? (
                <p className="text-xs text-muted-foreground italic text-center py-8 opacity-40">No saved versions yet</p>
              ) : (
                versions.slice().reverse().map(v => (
                  <div key={v.versionId} className="p-3 rounded-xl bg-background border border-border hover:border-primary/30 transition-all flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-foreground">{v.title}</p>
                      <p className="text-[10px] text-muted-foreground opacity-60 mt-0.5">{new Date(v.createdAt).toLocaleString()}</p>
                    </div>
                    <button onClick={() => handleRestoreVersion(v.versionId)} className="p-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 text-xs font-bold flex items-center gap-1" title="Restore this version">
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ToolbarBtn({ icon: Icon, onClick, tooltip }: any) {
  return (
    <button 
      onClick={onClick}
      title={tooltip}
      className="w-8 h-8 rounded-lg flex items-center justify-center text-white/40 hover:text-white hover:bg-white/5 transition-all flex-shrink-0"
    >
      <Icon className="w-4 h-4" />
    </button>
  );
}

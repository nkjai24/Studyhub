import { useEffect, useRef, useState, useCallback } from 'react';
import { getSocket } from '@/lib/socket-client';
import { useAuthStore } from '@/stores/useAuthStore';
import { 
  Pencil, Eraser, Trash2, Download, 
  Maximize2, Minimize2, Square, Circle, 
  ArrowUpRight, Type, StickyNote as StickyIcon,
  FileText, File as FilePdf, History, BookmarkPlus, RotateCcw, X, Loader2
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { StickyNote } from './StickyNote';
import { apiService } from '@/lib/api-service';
import api from '@/services/api';
import { toast } from 'sonner';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

interface WhiteboardProps {
  roomId: string;
}

interface StickyData {
  _id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  content: string;
  senderName?: string;
}

interface WhiteboardVersion {
  versionId: string;
  name: string;
  createdAt: string;
  createdBy?: { displayName: string };
}

export function Whiteboard({ roomId }: WhiteboardProps) {
  const { user } = useAuthStore();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const contextRef = useRef<CanvasRenderingContext2D | null>(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState('#6366f1');
  const [brushSize, setBrushSize] = useState(5);
  const [tool, setTool] = useState<'pencil' | 'eraser' | 'rectangle' | 'circle' | 'arrow' | 'text' | 'sticky'>('pencil');
  const [stickies, setStickies] = useState<StickyData[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Versioning state
  const [versions, setVersions] = useState<WhiteboardVersion[]>([]);
  const [showVersions, setShowVersions] = useState(false);
  const [versionNameInput, setVersionNameInput] = useState('');
  const [showSaveVersionModal, setShowSaveVersionModal] = useState(false);
  const [isSavingVersion, setIsSavingVersion] = useState(false);

  const socket = getSocket();
  const startPos = useRef({ x: 0, y: 0 });
  const snapshot = useRef<ImageData | null>(null);
  const isDirty = useRef(false);

  const initCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (parent) {
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    }
    const context = canvas.getContext('2d');
    if (context) {
      context.lineCap = 'round';
      context.lineJoin = 'round';
      contextRef.current = context;
    }
  };

  // Load saved whiteboard state from backend
  const loadWhiteboard = useCallback(async () => {
    try {
      const { data } = await api.get(`/rooms/${roomId}/whiteboard`);
      if (data) {
        if (data.stickyNotes) setStickies(data.stickyNotes);
        // Load dataUrl onto canvas if available
        if (data.data && contextRef.current && canvasRef.current) {
          const img = new Image();
          img.onload = () => {
            contextRef.current?.clearRect(0, 0, canvasRef.current!.width, canvasRef.current!.height);
            contextRef.current?.drawImage(img, 0, 0);
          };
          img.src = data.data;
        }
      }
    } catch (err) {
      console.error("Failed to load whiteboard state:", err);
    }
  }, [roomId]);

  const fetchStickies = async () => {
    try {
      const { data } = await apiService.get(`/api/sticky-notes/${roomId}`);
      if (Array.isArray(data)) setStickies(data);
    } catch { /* silently fallback */ }
  };

  const fetchVersions = async () => {
    try {
      const { data } = await api.get(`/rooms/${roomId}/whiteboard/versions`);
      setVersions(data || []);
    } catch { /* silently fallback */ }
  };

  // Auto-save function (every 2s if changes occurred)
  const saveWhiteboardState = useCallback(async () => {
    if (!canvasRef.current || !isDirty.current) return;
    try {
      const dataUrl = canvasRef.current.toDataURL();
      await api.post(`/rooms/${roomId}/whiteboard`, {
        data: dataUrl,
        stickyNotes: stickies
      });
      isDirty.current = false;
    } catch (err) {
      console.error("Auto-save whiteboard failed:", err);
    }
  }, [roomId, stickies]);

  useEffect(() => {
    initCanvas();
    loadWhiteboard();
    fetchStickies();
    fetchVersions();

    // Auto-save interval (2 seconds)
    const interval = setInterval(() => {
      saveWhiteboardState();
    }, 2000);

    // Save on refresh / tab close
    const handleBeforeUnload = () => {
      if (canvasRef.current && isDirty.current) {
        const dataUrl = canvasRef.current.toDataURL();
        navigator.sendBeacon(`/api/rooms/${roomId}/whiteboard`, JSON.stringify({ data: dataUrl }));
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    const handleDraw = (data: any) => {
      if (data.roomId !== roomId) return;
      if (data.tool === 'pencil' || data.tool === 'eraser') {
        drawFreehand(data.x0, data.y0, data.x1, data.y1, data.color, data.brushSize, data.tool === 'eraser', false);
      } else if (data.tool === 'text') {
        drawText(data.x, data.y, data.text, data.color, data.brushSize, false);
      } else {
        drawShape(data.tool, data.x0, data.y0, data.x1, data.y1, data.color, data.brushSize, false);
      }
    };

    const handleWhiteboardSynced = (data: any) => {
      if (data.updatedBy !== user?.id) {
        if (data.stickyNotes) setStickies(data.stickyNotes);
      }
    };

    const handleStickyCreated = (sticky: StickyData) => setStickies(prev => [...prev, sticky]);
    const handleStickyUpdated = (sticky: StickyData) => setStickies(prev => prev.map(s => s._id === sticky._id ? sticky : s));
    const handleStickyMoved = (data: any) => setStickies(prev => prev.map(s => s._id === data.stickyId ? { ...s, x: data.x, y: data.y } : s));
    const handleStickyDeleted = (stickyId: string) => setStickies(prev => prev.filter(s => s._id !== stickyId));
    const handleClear = () => {
      if (contextRef.current && canvasRef.current) {
        contextRef.current.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
    };

    socket.on('whiteboard-draw', handleDraw);
    socket.on('whiteboard:synced', handleWhiteboardSynced);
    socket.on('whiteboard-clear', handleClear);
    socket.on('sticky-created', handleStickyCreated);
    socket.on('sticky-updated', handleStickyUpdated);
    socket.on('sticky-moved', handleStickyMoved);
    socket.on('sticky-deleted', handleStickyDeleted);

    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      socket.off('whiteboard-draw');
      socket.off('whiteboard:synced');
      socket.off('whiteboard-clear');
      socket.off('sticky-created');
      socket.off('sticky-updated');
      socket.off('sticky-moved');
      socket.off('sticky-deleted');
    };
  }, [roomId, loadWhiteboard, saveWhiteboardState, user?.id]);

  const drawFreehand = (x0: number, y0: number, x1: number, y1: number, c: string, s: number, isE: boolean, emit: boolean) => {
    const ctx = contextRef.current;
    if (!ctx) return;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.globalCompositeOperation = isE ? 'destination-out' : 'source-over';
    ctx.strokeStyle = c;
    ctx.lineWidth = s;
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    isDirty.current = true;
    if (emit) socket.emit('whiteboard-draw', { roomId, x0, y0, x1, y1, color: c, brushSize: s, tool: isE ? 'eraser' : 'pencil' });
  };

  const drawShape = (t: string, x0: number, y0: number, x1: number, y1: number, c: string, s: number, emit: boolean) => {
    const ctx = contextRef.current;
    if (!ctx) return;
    ctx.strokeStyle = c;
    ctx.lineWidth = s;
    ctx.beginPath();
    if (t === 'rectangle') ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    else if (t === 'circle') {
      const radius = Math.sqrt(Math.pow(x1 - x0, 2) + Math.pow(y1 - y0, 2));
      ctx.arc(x0, y0, radius, 0, 2 * Math.PI);
      ctx.stroke();
    } else if (t === 'arrow') {
      const angle = Math.atan2(y1 - y0, x1 - x0);
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1 - 10 * Math.cos(angle - Math.PI / 6), y1 - 10 * Math.sin(angle - Math.PI / 6));
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - 10 * Math.cos(angle + Math.PI / 6), y1 - 10 * Math.sin(angle + Math.PI / 6));
      ctx.stroke();
    }
    isDirty.current = true;
    if (emit) socket.emit('whiteboard-draw', { roomId, x0, y0, x1, y1, color: c, brushSize: s, tool: t });
  };

  const drawText = (x: number, y: number, text: string, c: string, s: number, emit: boolean) => {
    const ctx = contextRef.current;
    if (!ctx || !text) return;
    ctx.font = `${s * 4}px Inter, sans-serif`;
    ctx.fillStyle = c;
    ctx.fillText(text, x, y);
    isDirty.current = true;
    if (emit) socket.emit('whiteboard-draw', { roomId, x, y, text, color: c, brushSize: s, tool: 'text' });
  };

  const startDrawing = (e: any) => {
    const pos = getCoordinates(e);
    if (!pos) return;

    if (tool === 'sticky') {
      socket.emit('sticky-created', { 
        roomId, 
        sticky: { 
          x: pos.x - 75, 
          y: pos.y - 75, 
          width: 150,
          height: 150,
          color: '#fef08a', 
          content: '',
          senderName: user?.displayName || 'User'
        } 
      });
      setTool('pencil');
      return;
    }

    setIsDrawing(true);
    startPos.current = pos;
    if (contextRef.current && canvasRef.current) {
      snapshot.current = contextRef.current.getImageData(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    if (tool === 'text') {
      const t = prompt('Text:');
      if (t) drawText(pos.x, pos.y, t, color, brushSize, true);
      setIsDrawing(false);
    }
  };

  const draw = (e: any) => {
    if (!isDrawing) return;
    const pos = getCoordinates(e);
    if (!pos) return;
    const ctx = contextRef.current;
    if (!ctx) return;

    if (tool === 'pencil' || tool === 'eraser') {
      drawFreehand(startPos.current.x, startPos.current.y, pos.x, pos.y, color, brushSize, tool === 'eraser', true);
      startPos.current = pos;
    } else {
      if (snapshot.current) ctx.putImageData(snapshot.current, 0, 0);
      drawShape(tool, startPos.current.x, startPos.current.y, pos.x, pos.y, color, brushSize, false);
    }
  };

  const stopDrawing = (e: any) => {
    if (!isDrawing) return;
    const pos = getCoordinates(e);
    if (pos && tool !== 'pencil' && tool !== 'eraser' && tool !== 'text') {
      drawShape(tool, startPos.current.x, startPos.current.y, pos.x, pos.y, color, brushSize, true);
    }
    setIsDrawing(false);
  };

  const getCoordinates = (e: any) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * (canvas.width / rect.width),
      y: (clientY - rect.top) * (canvas.height / rect.height)
    };
  };

  const handleSaveVersion = async () => {
    try {
      setIsSavingVersion(true);
      await api.post(`/rooms/${roomId}/whiteboard/version`, { name: versionNameInput || undefined });
      toast.success("Version snapshot saved (Max 20 versions preserved)");
      setVersionNameInput('');
      setShowSaveVersionModal(false);
      await fetchVersions();
    } catch {
      toast.error("Failed to save version");
    } finally {
      setIsSavingVersion(false);
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    try {
      await api.post(`/rooms/${roomId}/whiteboard/restore/${versionId}`);
      toast.success("Whiteboard restored to selected version");
      setShowVersions(false);
      await loadWhiteboard();
    } catch {
      toast.error("Failed to restore version");
    }
  };

  const exportPNG = async () => {
    if (!containerRef.current) return;
    try {
      setIsExporting(true);
      const canvas = await html2canvas(containerRef.current, {
        backgroundColor: '#020617',
        scale: 2,
        useCORS: true,
        ignoreElements: (element) => element.classList.contains('no-export')
      });
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `whiteboard-${roomId}-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      toast.success("Whiteboard exported as PNG");
    } catch (err) {
      toast.error("Export failed");
    } finally {
      setIsExporting(false);
    }
  };

  const exportPDF = async () => {
    if (!containerRef.current) return;
    try {
      setIsExporting(true);
      const canvas = await html2canvas(containerRef.current, {
        backgroundColor: '#020617',
        scale: 2,
        useCORS: true,
        ignoreElements: (element) => element.classList.contains('no-export')
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'px',
        format: [canvas.width, canvas.height]
      });
      pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
      pdf.save(`whiteboard-${roomId}-${Date.now()}.pdf`);
      toast.success("Whiteboard exported as PDF");
    } catch (err) {
      toast.error("PDF Export failed");
    } finally {
      setIsExporting(false);
    }
  };

  const exportTXT = () => {
    try {
      const content = stickies.map(s => {
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return `[${time}] ${s.senderName || 'User'}:\n${s.content || '(Empty Note)'}\n`;
      }).join('\n---\n\n');

      const blob = new Blob([`WHITEBOARD EXPORT - ${roomId}\nDate: ${new Date().toLocaleString()}\n\n${content}`], { type: 'text/plain' });
      const link = document.createElement('a');
      link.download = `whiteboard-notes-${roomId}-${Date.now()}.txt`;
      link.href = URL.createObjectURL(blob);
      link.click();
      toast.success("Notes exported as TXT");
    } catch {
      toast.error("TXT Export failed");
    }
  };

  return (
    <div className={cn("flex-1 flex flex-col bg-[#020617] relative overflow-hidden rounded-3xl border border-white/5", isFullscreen && "fixed inset-0 z-50 rounded-none")}>
      
      {/* Top Toolbar */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 bg-[#0f172a]/80 backdrop-blur-xl border border-white/10 p-2 rounded-2xl shadow-2xl no-export">
        <ToolBtn icon={Pencil} active={tool === 'pencil'} onClick={() => setTool('pencil')} tooltip="Pencil" />
        <ToolBtn icon={Eraser} active={tool === 'eraser'} onClick={() => setTool('eraser')} tooltip="Eraser" />
        <ToolBtn icon={Square} active={tool === 'rectangle'} onClick={() => setTool('rectangle')} tooltip="Rectangle" />
        <ToolBtn icon={Circle} active={tool === 'circle'} onClick={() => setTool('circle')} tooltip="Circle" />
        <ToolBtn icon={ArrowUpRight} active={tool === 'arrow'} onClick={() => setTool('arrow')} tooltip="Arrow" />
        <ToolBtn icon={Type} active={tool === 'text'} onClick={() => setTool('text')} tooltip="Text" />
        <ToolBtn icon={StickyIcon} active={tool === 'sticky'} onClick={() => setTool('sticky')} tooltip="Sticky Note" />
        
        <div className="w-px h-6 bg-white/10 mx-1" />
        
        <div className="flex gap-1.5 px-1">
          {['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#ffffff', '#a855f7'].map(c => (
            <button 
              key={c} 
              onClick={() => setColor(c)} 
              className={cn(
                "w-5 h-5 rounded-md border-2 transition-all hover:scale-110", 
                color === c ? "border-white" : "border-transparent"
              )} 
              style={{ backgroundColor: c }} 
            />
          ))}
        </div>
      </div>

      {/* Main Canvas & Sticky Notes Layer */}
      <div ref={containerRef} className="flex-1 relative overflow-hidden bg-[#020617]">
        <canvas 
          ref={canvasRef} 
          onMouseDown={startDrawing} 
          onMouseMove={draw} 
          onMouseUp={stopDrawing} 
          onMouseOut={stopDrawing} 
          onTouchStart={startDrawing} 
          onTouchMove={draw} 
          onTouchEnd={stopDrawing} 
          className="w-full h-full cursor-crosshair touch-none" 
        />
        
        {stickies.map(s => (
          <StickyNote 
            key={s._id} 
            {...s} 
            id={s._id}
            onUpdate={(u) => {
              isDirty.current = true;
              socket.emit('sticky-updated', { roomId, stickyId: s._id, updates: u });
            }}
            onDelete={() => {
              isDirty.current = true;
              socket.emit('sticky-deleted', { roomId, stickyId: s._id });
            }}
            onMove={(x, y) => {
              isDirty.current = true;
              socket.emit('sticky-moved', { roomId, stickyId: s._id, x, y });
            }}
          />
        ))}
      </div>

      {/* Bottom Control Bar */}
      <div className="absolute bottom-6 right-6 flex items-center gap-3 bg-[#0f172a]/80 backdrop-blur-xl border border-white/10 px-4 py-2 rounded-2xl shadow-2xl no-export">
        <div className="flex items-center gap-2 pr-3 border-r border-white/10">
          <input 
            type="range" 
            min="1" 
            max="50" 
            value={brushSize} 
            onChange={(e) => setBrushSize(parseInt(e.target.value))} 
            className="w-20 accent-primary h-1.5" 
          />
          <span className="text-[10px] font-black text-white/30 w-4">{brushSize}</span>
        </div>

        <ToolBtn icon={BookmarkPlus} onClick={() => setShowSaveVersionModal(true)} tooltip="Save Version" />
        <ToolBtn icon={History} onClick={() => { setShowVersions(!showVersions); fetchVersions(); }} tooltip="Version History" />

        <div className="w-px h-6 bg-white/10 mx-1" />

        <ToolBtn icon={Download} onClick={exportPNG} tooltip="Export PNG" />
        <ToolBtn icon={FilePdf} onClick={exportPDF} tooltip="Export PDF" />
        <ToolBtn icon={FileText} onClick={exportTXT} tooltip="Export TXT" />
        
        <div className="w-px h-6 bg-white/10 mx-1" />
        
        <ToolBtn 
          icon={Trash2} 
          onClick={() => { 
            if(confirm("Clear entire whiteboard?")) {
              contextRef.current?.clearRect(0, 0, canvasRef.current!.width, canvasRef.current!.height); 
              isDirty.current = true;
              socket.emit('whiteboard-clear', { roomId }); 
            }
          }} 
          tooltip="Clear Board"
          className="text-red-400 hover:bg-red-400/10"
        />
        
        <ToolBtn 
          icon={isFullscreen ? Minimize2 : Maximize2} 
          onClick={() => setIsFullscreen(!isFullscreen)} 
          tooltip={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
        />
      </div>

      {/* Save Version Modal */}
      <AnimatePresence>
        {showSaveVersionModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }} className="bg-card border border-border p-5 rounded-2xl w-full max-w-md shadow-2xl">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-sm font-black uppercase tracking-widest italic flex items-center gap-2">
                  <BookmarkPlus className="w-4 h-4 text-primary" /> Save Board Snapshot
                </h3>
                <button onClick={() => setShowSaveVersionModal(false)} className="text-muted-foreground hover:text-foreground">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                value={versionNameInput}
                onChange={e => setVersionNameInput(e.target.value)}
                placeholder="Version description (optional)"
                className="w-full px-3 py-2 bg-background border border-border rounded-xl text-sm mb-4 focus:outline-none focus:border-primary"
              />
              <div className="flex justify-end gap-2">
                <button onClick={() => setShowSaveVersionModal(false)} className="px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground">
                  Cancel
                </button>
                <button onClick={handleSaveVersion} disabled={isSavingVersion} className="px-4 py-1.5 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1">
                  {isSavingVersion ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Save Version'}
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
                      <p className="text-xs font-bold text-foreground">{v.name}</p>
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

      <AnimatePresence>
        {isExporting && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-[#020617]/80 backdrop-blur-md z-[100] flex flex-col items-center justify-center gap-4"
          >
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-black uppercase tracking-[0.2em] text-white/40">Generating Export...</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ToolBtn({ icon: Icon, active, onClick, tooltip, className }: any) {
  return (
    <button 
      onClick={onClick} 
      title={tooltip}
      className={cn(
        "w-9 h-9 rounded-xl flex items-center justify-center transition-all relative group/btn", 
        active ? "bg-primary text-white shadow-lg shadow-primary/20" : "bg-white/5 text-white/40 hover:bg-white/10 hover:text-white",
        className
      )}
    >
      <Icon className="w-4 h-4" />
    </button>
  );
}

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Maximize2, Palette } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StickyNoteProps {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  content: string;
  senderName?: string;
  onUpdate: (updates: any) => void;
  onDelete: () => void;
  onMove: (x: number, y: number) => void;
}

const COLORS = [
  { name: 'yellow', value: '#fef08a' },
  { name: 'pink', value: '#fbcfe8' },
  { name: 'blue', value: '#bfdbfe' },
  { name: 'green', value: '#bbf7d0' },
  { name: 'orange', value: '#fed7aa' },
  { name: 'purple', value: '#e9d5ff' }
];

export function StickyNote({ id, x, y, width, height, color, content, senderName, onUpdate, onDelete, onMove }: StickyNoteProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [localContent, setLocalContent] = useState(content);
  const [showColors, setShowColors] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [localSize, setLocalSize] = useState({ width, height });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLocalContent(content);
  }, [content]);

  useEffect(() => {
    if (!isResizing) {
      setLocalSize({ width, height });
    }
  }, [width, height, isResizing]);

  const handleBlur = () => {
    setIsEditing(false);
    if (localContent !== content) {
      onUpdate({ content: localContent });
    }
  };

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);

    const startX = e.clientX;
    const startY = e.clientY;
    const startWidth = localSize.width;
    const startHeight = localSize.height;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const newWidth = Math.max(100, startWidth + (moveEvent.clientX - startX));
      const newHeight = Math.max(100, startHeight + (moveEvent.clientY - startY));
      setLocalSize({ width: newWidth, height: newHeight });
    };

    const onMouseUp = () => {
      setIsResizing(false);
      onUpdate({ width: localSize.width, height: localSize.height });
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  return (
    <motion.div
      ref={containerRef}
      drag={!isResizing}
      dragMomentum={false}
      onDragEnd={(_, info) => onMove(x + info.offset.x, y + info.offset.y)}
      initial={false}
      animate={{ 
        x, 
        y, 
        width: isResizing ? localSize.width : width, 
        height: isResizing ? localSize.height : height 
      }}
      className={cn(
        "absolute z-20 shadow-[0_8px_30px_rgb(0,0,0,0.12)] rounded-xl p-4 flex flex-col group",
        "border border-black/5 cursor-grab active:cursor-grabbing",
        "transition-shadow hover:shadow-[0_12px_40px_rgb(0,0,0,0.15)]"
      )}
      style={{ backgroundColor: color }}
    >
      {/* Header / Controls */}
      <div className="absolute -top-3 -right-3 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all duration-200 z-30">
        <div className="flex bg-white/90 backdrop-blur-sm rounded-full shadow-lg border border-black/5 p-1">
          <button 
            onClick={() => setShowColors(!showColors)}
            className="p-1.5 hover:bg-black/5 rounded-full text-black/60 transition-colors"
          >
            <Palette className="w-3.5 h-3.5" />
          </button>
          <button 
            onClick={onDelete}
            className="p-1.5 hover:bg-red-50 rounded-full text-red-500/60 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Color Picker Popup */}
      <AnimatePresence>
        {showColors && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 10 }}
            className="absolute -top-12 left-0 bg-white/95 backdrop-blur-md rounded-full shadow-xl p-1.5 flex gap-1 z-40 border border-black/5"
          >
            {COLORS.map(c => (
              <button 
                key={c.value}
                onClick={() => { onUpdate({ color: c.value }); setShowColors(false); }}
                className="w-5 h-5 rounded-full border border-black/10 hover:scale-110 transition-transform"
                style={{ backgroundColor: c.value }}
                title={c.name}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Content Area */}
      <div className="flex-1 min-h-0 w-full flex flex-col">
        {isEditing ? (
          <textarea
            autoFocus
            value={localContent}
            onChange={(e) => setLocalContent(e.target.value)}
            onBlur={handleBlur}
            className="w-full h-full bg-transparent border-none focus:ring-0 resize-none text-sm font-medium text-black/70 placeholder:text-black/20 p-0 leading-relaxed"
            placeholder="Write something..."
          />
        ) : (
          <div 
            onClick={() => setIsEditing(true)}
            className="w-full h-full text-sm font-medium text-black/70 break-words whitespace-pre-wrap cursor-text leading-relaxed"
          >
            {localContent || "Click to edit..."}
          </div>
        )}
      </div>

      {/* Footer / Meta */}
      {senderName && (
        <div className="mt-2 text-[10px] font-bold uppercase tracking-widest text-black/30 truncate">
          {senderName}
        </div>
      )}

      {/* Resize Handle */}
      <div 
        onMouseDown={handleResizeStart}
        className="absolute bottom-1 right-1 cursor-nwse-resize p-1 opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <Maximize2 className="w-3 h-3 text-black/20 rotate-90" />
      </div>

      {/* Subtle Glow Effect */}
      <div className="absolute inset-0 rounded-xl pointer-events-none border-t border-white/40 mix-blend-overlay" />
    </motion.div>
  );
}

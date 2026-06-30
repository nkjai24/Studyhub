import { useState } from 'react';
import { format } from 'date-fns';
import { 
  Smile, Reply, Copy, Trash2, Check, Download, FileText, 
  Image as ImageIcon, Video, Mic, Music, Play
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/useAuthStore';
import { toast } from 'sonner';
import { ReactionDisplay } from '../chat/ReactionDisplay';

interface Message {
  _id: string;
  senderId: {
    _id?: string;
    id?: string;
    displayName: string;
    avatarUrl?: string;
  };
  senderName: string;
  content: string;
  type: 'text' | 'image' | 'video' | 'audio' | 'document';
  reactions?: { emoji: string; userId: string; username: string; reactedAt: string }[];
  replyTo?: Message | null;
  createdAt: string;
  attachments?: {
    name: string;
    url: string;
    type: string;
    size: number;
  }[];
}

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  onReact: (emoji: string) => void;
  onReply: (message: Message) => void;
  onDelete: (messageId: string) => void;
}

const EMOJIS = ['👍', '❤️', '😂', '🔥', '😮', '😢', '👏', '🎉'];

export function MessageBubble({ message, isOwn, onReact, onReply, onDelete }: MessageBubbleProps) {
  const { user } = useAuthStore();
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Copied to clipboard");
  };

  const renderContent = () => {
    switch (message.type) {
      case 'image':
        return (
          <div className="space-y-2">
            <img 
              src={message.content} 
              alt="Uploaded content"
              loading="lazy"
              className="max-w-full rounded-xl cursor-zoom-in hover:opacity-95 transition-all shadow-lg border border-white/5" 
              onClick={() => window.open(message.content, '_blank')} 
            />
            {message.attachments?.[0] && (
              <p className="text-[9px] text-white/30 font-medium truncate px-1">
                {message.attachments[0].name} ({Math.round(message.attachments[0].size / 1024)} KB)
              </p>
            )}
          </div>
        );
      case 'video':
        return (
          <div className="space-y-2">
            <video controls className="max-w-full rounded-xl border border-white/10 shadow-lg bg-black/20">
              <source src={message.content} type={message.attachments?.[0]?.type || 'video/mp4'} />
              Your browser does not support the video tag.
            </video>
            {message.attachments?.[0] && (
              <p className="text-[9px] text-white/30 font-medium px-1">
                {message.attachments[0].name}
              </p>
            )}
          </div>
        );
      case 'audio':
        return (
          <div className="space-y-2 min-w-[240px]">
            <div className="flex items-center gap-3 bg-white/5 p-2 rounded-xl border border-white/10">
              <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                <Mic className="w-5 h-5 text-primary" />
              </div>
              <audio controls className="h-8 flex-1 brightness-90 contrast-125">
                <source src={message.content} type={message.attachments?.[0]?.type || 'audio/mpeg'} />
              </audio>
            </div>
          </div>
        );
      case 'document':
        const file = message.attachments?.[0];
        return (
          <div className="flex items-center gap-3 bg-white/5 p-4 rounded-xl border border-white/10 hover:bg-white/10 transition-colors group/doc max-w-sm">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20">
              <FileText className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white truncate">{file?.name || 'Document'}</p>
              <p className="text-[10px] text-white/40 uppercase font-black tracking-widest">
                {file?.size ? `${Math.round(file.size / 1024)} KB` : 'Unknown Size'} • {file?.type?.split('/')[1] || 'FILE'}
              </p>
            </div>
            <a 
              href={message.content} 
              target="_blank" 
              rel="noopener noreferrer"
              download={file?.name}
              className="p-2 hover:bg-primary text-white/40 hover:text-white rounded-lg transition-all"
            >
              <Download className="w-4 h-4" />
            </a>
          </div>
        );
      default:
        return <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{message.content}</p>;
    }
  };

  const reactionGroups = message.reactions?.reduce((acc: any, r) => {
    acc[r.emoji] = (acc[r.emoji] || 0) + 1;
    return acc;
  }, {}) || {};

  return (
    <div className={cn("group flex flex-col gap-1 mb-6", isOwn ? "items-end" : "items-start")}>
      {/* Header */}
      <div className="flex items-center gap-2 px-1">
        {!isOwn && <span className="text-[10px] font-black uppercase tracking-widest text-primary/80">{message.senderName}</span>}
        <span className="text-[9px] text-white/20">{format(new Date(message.createdAt), 'HH:mm')}</span>
      </div>

      {/* Main Bubble */}
      <div className="relative max-w-[85%] group/bubble">
        {/* Thread Reply Preview */}
        {message.replyTo && (
          <div className="mb-1 flex items-center gap-2 opacity-50 px-3 py-1 bg-white/5 rounded-t-xl border-l-2 border-primary/50 text-[10px] italic truncate">
            <Reply className="w-3 h-3" />
            <span>Replying to <b>{message.replyTo.senderName}</b>: {message.replyTo.content.substring(0, 30)}...</span>
          </div>
        )}

        <div className={cn(
          "p-3 rounded-2xl shadow-sm border border-white/5 transition-all",
          isOwn ? "bg-primary/20 rounded-tr-none border-primary/30" : "bg-white/[0.03] rounded-tl-none",
          message.replyTo && "rounded-t-none"
        )}>
          {renderContent()}

          {/* Reactions Display */}
          {message.reactions && message.reactions.length > 0 && (
            <ReactionDisplay 
              reactions={message.reactions} 
              currentUserId={user?.id || (user as any)?._id}
              onReact={onReact}
            />
          )}
        </div>

        {/* Hover Actions */}
        <div className={cn(
          "absolute top-0 flex items-center gap-1 bg-[#0f172a] border border-white/10 p-1 rounded-xl shadow-2xl opacity-0 group-hover/bubble:opacity-100 transition-all z-10",
          isOwn ? "right-full mr-2" : "left-full ml-2"
        )}>
          <ActionButton icon={Smile} onClick={() => setShowEmojiPicker(!showEmojiPicker)} active={showEmojiPicker} />
          <ActionButton icon={Reply} onClick={() => onReply(message)} />
          <ActionButton icon={copied ? Check : Copy} onClick={handleCopy} active={copied} />
          {isOwn && <ActionButton icon={Trash2} onClick={() => onDelete(message._id)} className="text-red-400 hover:bg-red-400/10" />}
        </div>

        {/* Emoji Picker Popup */}
        <AnimatePresence>
          {showEmojiPicker && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 10 }}
              className={cn(
                "absolute bottom-full mb-2 bg-[#0f172a] border border-white/10 rounded-full p-1.5 flex gap-1.5 shadow-2xl z-20",
                isOwn ? "right-0" : "left-0"
              )}
            >
              {EMOJIS.map(e => (
                <button 
                  key={e} 
                  onClick={() => { onReact(e); setShowEmojiPicker(false); }}
                  className="w-8 h-8 flex items-center justify-center hover:bg-white/10 rounded-full text-lg transition-transform hover:scale-125"
                >
                  {e}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function ActionButton({ icon: Icon, onClick, active, className }: any) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-7 h-7 flex items-center justify-center rounded-lg transition-all",
        active ? "bg-primary text-white" : "text-white/40 hover:text-white hover:bg-white/5",
        className
      )}
    >
      <Icon className="w-3.5 h-3.5" />
    </button>
  );
}

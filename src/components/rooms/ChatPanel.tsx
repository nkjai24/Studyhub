import { useEffect, useState, useRef, useCallback } from 'react';
import { getSocket } from '@/lib/socket-client';
import { useAuthStore } from '@/stores/useAuthStore';
import { apiService } from '@/lib/api-service';
import { 
  MessageSquare, Send, Paperclip, X, Loader2, Smile, Reply
} from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageBubble } from './MessageBubble';
import { cn } from '@/lib/utils';

interface Message {
  _id: string;
  roomId: string;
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

interface ChatPanelProps {
  roomId: string;
}

export function ChatPanel({ roomId }: ChatPanelProps) {
  const { user } = useAuthStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const socket = getSocket();
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const fetchMessages = useCallback(async () => {
    if (!roomId) return;
    try {
      setIsLoading(true);
      const { data } = await apiService.messages.getRoomMessages(roomId);
      setMessages(data.messages || []);
    } catch (err) {
      console.error("[CHAT] Failed to fetch messages:", err);
    } finally {
      setIsLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    if (!roomId || !user) return;

    socket.emit('join-room', { 
      roomId, 
      userId: user.id || (user as any)._id, 
      displayName: user.displayName 
    });
    fetchMessages(); 

    const handleReceiveMessage = (message: Message) => {
      setMessages(prev => {
        const exists = prev.some(m => m._id === message._id);
        if (exists) return prev;
        return [...prev, message];
      });
    };

    const handleReactionUpdated = (data: any) => {
      setMessages(prev => prev.map(m => 
        m._id === data.messageId ? { ...m, reactions: data.reactions } : m
      ));
    };

    socket.on('receive-message', handleReceiveMessage);
    socket.on('message-reaction-updated', handleReactionUpdated);

    return () => {
      socket.off('receive-message', handleReceiveMessage);
      socket.off('message-reaction-updated', handleReactionUpdated);
    };
  }, [roomId, user, socket, fetchMessages]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isLoading]);

  const handleSendMessage = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!newMessage.trim() || !user || !roomId) return;
    
    socket.emit('send-message', {
      roomId,
      senderId: user.id || (user as any)._id,
      senderName: user.displayName,
      content: newMessage.trim(),
      type: 'text',
      replyTo: replyingTo?._id
    });
    
    setNewMessage("");
    setReplyingTo(null);
  };

  const handleFileUpload = async (file: File) => {
    if (!file || !user || !roomId) return;
    
    try {
      setIsUploading(true);
      setUploadProgress(10);
      
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => (prev < 90 ? prev + 10 : prev));
      }, 200);

      const response = await apiService.upload.file(file);
      
      clearInterval(progressInterval);
      setUploadProgress(100);

      const fileData = response.data;
      let messageType: any = 'text';
      if (fileData.type.startsWith('image/')) messageType = 'image';
      else if (fileData.type.startsWith('video/')) messageType = 'video';
      else if (fileData.type.startsWith('audio/')) messageType = 'audio';
      else messageType = 'document';

      socket.emit('send-message', {
        roomId,
        senderId: user.id || (user as any)._id,
        senderName: user.displayName,
        content: fileData.url,
        type: messageType,
        attachments: [{
          name: fileData.filename,
          url: fileData.url,
          type: fileData.type,
          size: file.size
        }],
        replyTo: replyingTo?._id
      });

      toast.success("File uploaded successfully");
      setReplyingTo(null);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to upload file");
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleReact = (messageId: string, emoji: string) => {
    socket.emit('message-reaction', {
      messageId,
      emoji,
      userId: user?.id || (user as any)?._id,
      username: user?.displayName,
      roomId
    });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
  };

  return (
    <div 
      className={cn(
        "w-80 border-r border-white/5 bg-[#020617]/50 backdrop-blur-xl flex flex-col hidden lg:flex h-full overflow-hidden transition-all",
        isDragging && "ring-2 ring-primary ring-inset bg-primary/5"
      )}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="h-14 px-4 flex items-center justify-between border-b border-white/5 bg-white/5">
        <div className="flex items-center">
          <MessageSquare className="w-4 h-4 mr-2 text-primary" />
          <span className="font-display font-bold text-xs uppercase tracking-widest text-foreground/70">Study Chat</span>
        </div>
      </div>
      
      <div ref={scrollRef} className="flex-1 p-4 overflow-y-auto custom-scrollbar relative">
        {isLoading && <div className="absolute inset-0 flex items-center justify-center bg-[#020617]/50 backdrop-blur-sm z-10"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>}
        
        {isDragging && (
          <div className="absolute inset-0 bg-primary/10 backdrop-blur-sm flex flex-col items-center justify-center z-50 border-2 border-dashed border-primary m-4 rounded-2xl pointer-events-none">
            <Paperclip className="w-10 h-10 text-primary animate-bounce mb-2" />
            <p className="text-sm font-black uppercase tracking-widest text-primary">Drop to Upload</p>
          </div>
        )}

        {messages.map((msg) => (
          <MessageBubble 
            key={msg._id}
            message={msg}
            isOwn={String(msg.senderId._id || msg.senderId) === String(user?.id || (user as any)?._id)}
            onReact={(emoji) => handleReact(msg._id, emoji)}
            onReply={(m) => setReplyingTo(m)}
            onDelete={(id) => socket.emit('delete-message', { messageId: id, roomId })}
          />
        ))}
      </div>

      <div className="p-4 border-t border-white/5 bg-white/[0.02] relative">
        {isUploading && (
          <div className="absolute top-0 left-0 right-0 -translate-y-full p-2 bg-black/80 backdrop-blur-md border-t border-white/10 z-20">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-primary">Uploading...</span>
              <span className="text-[10px] font-black text-white">{uploadProgress}%</span>
            </div>
            <div className="h-1 bg-white/10 rounded-full overflow-hidden">
              <motion.div 
                className="h-full bg-primary" 
                initial={{ width: 0 }}
                animate={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        <AnimatePresence>
          {replyingTo && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="absolute bottom-full left-4 right-4 mb-2 bg-primary/10 border border-primary/30 rounded-xl p-2 flex items-center justify-between shadow-2xl"
            >
              <div className="flex items-center gap-2 text-[10px] text-primary truncate">
                <Reply className="w-3 h-3" />
                <span>Replying to <b>{replyingTo.senderName}</b>: {replyingTo.content.substring(0, 40)}...</span>
              </div>
              <button onClick={() => setReplyingTo(null)} className="p-1 hover:bg-white/10 rounded-full"><X className="w-3 h-3 text-primary" /></button>
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSendMessage} className="flex items-center gap-2">
          <button 
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="w-11 h-11 flex items-center justify-center bg-white/5 text-white/40 rounded-xl hover:bg-white/10 hover:text-white transition-all disabled:opacity-20"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          
          <input 
            type="file"
            ref={fileInputRef}
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
          />

          <input 
            value={newMessage} 
            onChange={(e) => setNewMessage(e.target.value)} 
            placeholder={replyingTo ? `Reply to ${replyingTo.senderName}...` : "Type a message..."} 
            className="flex-1 h-11 bg-white/[0.05] rounded-xl border border-white/10 px-4 text-sm focus:outline-none focus:border-primary/50 text-foreground" 
          />
          <button type="submit" disabled={!newMessage.trim() || isUploading} className="w-11 h-11 flex items-center justify-center bg-primary text-white rounded-xl hover:scale-105 transition-transform disabled:opacity-20 shadow-lg shadow-primary/20">
            {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </form>
      </div>
    </div>
  );
}

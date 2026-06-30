import { useEffect, useState, useRef, useCallback } from 'react';
import { getSocket } from '@/lib/socket-client';
import { useAuthStore } from '@/stores/useAuthStore';
import { apiService } from '@/lib/api-service';
import { 
  MessageCircle, Send, Paperclip, X, Loader2, Reply, Smile, FileText, Video, Music,
} from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageBubble } from './MessageBubble';
import { cn } from '@/lib/utils';

interface DirectMessage {
  _id: string;
  conversationId: string;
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
  replyTo?: any | null;
  createdAt: string;
  status?: 'sent' | 'delivered' | 'seen';
  attachments?: {
    name: string;
    url: string;
    type: string;
    size: number;
  }[];
}

interface DMPanelProps {
  conversationId: string;
  targetUser: { name: string; id: string };
}

export function DMPanel({ conversationId, targetUser }: DMPanelProps) {
  const { user } = useAuthStore();
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [replyingTo, setReplyingTo] = useState<DirectMessage | null>(null);
  const [targetIsTyping, setTargetIsTyping] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingFileUrl, setPendingFileUrl] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const socket = getSocket();
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchMessages = useCallback(async () => {
    if (!conversationId) return;
    try {
      setIsLoading(true);
      const { data } = await apiService.messages.getConversationMessages(conversationId);
      setMessages(data.messages || []);
    } catch (err) {
      console.error("[DM] Failed to fetch DM history:", err);
    } finally {
      setIsLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId || !user) return;

    socket.emit('join-room', { 
      roomId: conversationId, 
      userId: user.id || (user as any)._id, 
      displayName: user.displayName 
    });
    fetchMessages();

    const handleReceiveMessage = (message: DirectMessage) => {
      setMessages(prev => {
        if (prev.some(m => m._id === message._id)) return prev;
        return [...prev, message];
      });
    };

    const handleReactionUpdated = (data: any) => {
      setMessages(prev => prev.map(m => 
        m._id === data.messageId ? { ...m, reactions: data.reactions } : m
      ));
    };

    const handleUserTyping = (data: any) => {
      if (String(data.userId) !== String(user.id || (user as any)._id)) {
        setTargetIsTyping(true);
      }
    };

    const handleUserStopTyping = (data: any) => {
      if (String(data.userId) !== String(user.id || (user as any)._id)) {
        setTargetIsTyping(false);
      }
    };

    socket.on('receive-message', handleReceiveMessage);
    socket.on('message-reaction-updated', handleReactionUpdated);
    socket.on('user-typing', handleUserTyping);
    socket.on('user-stop-typing', handleUserStopTyping);

    return () => {
      socket.off('receive-message', handleReceiveMessage);
      socket.off('message-reaction-updated', handleReactionUpdated);
      socket.off('user-typing', handleUserTyping);
      socket.off('user-stop-typing', handleUserStopTyping);
    };
  }, [conversationId, user, socket, fetchMessages]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isLoading]);

  useEffect(() => {
    return () => {
      if (pendingFileUrl) {
        URL.revokeObjectURL(pendingFileUrl);
      }
    };
  }, []);

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!user) return;

    let attachments = [];
    let content = newMessage.trim();
    if (pendingFile) {
      try {
        setIsUploading(true);
        const response = await apiService.upload.file(pendingFile);
        const fileData = response.data;
        let messageType: any = 'document';
        if (fileData.type.startsWith('image/')) messageType = 'image';
        else if (fileData.type.startsWith('video/')) messageType = 'video';
        else if (fileData.type.startsWith('audio/')) messageType = 'audio';

        attachments.push({
          name: fileData.filename,
          url: fileData.url,
          type: fileData.type,
          size: pendingFile.size
        });
        content = fileData.url;
      } catch (err: any) {
        toast.error(err.response?.data?.message || "Failed to upload file");
        setIsUploading(false);
        return;
      } finally {
        setIsUploading(false);
        if (pendingFileUrl) {
          URL.revokeObjectURL(pendingFileUrl);
          setPendingFileUrl(null);
        }
        setPendingFile(null);
      }
    }

    if (!content && attachments.length === 0) return;

    socket.emit('send-message', {
      conversationId,
      senderId: user.id || (user as any)._id,
      senderName: user.displayName,
      content,
      type: attachments.length ? (attachments[0].type.startsWith('image/') ? 'image' : attachments[0].type.startsWith('video/') ? 'video' : attachments[0].type.startsWith('audio/') ? 'audio' : 'document') : 'text',
      attachments: attachments.length ? attachments : undefined,
      replyTo: replyingTo?._id
    });
    
    setNewMessage("");
    setReplyingTo(null);
  };

  const handleFileUpload = (file: File) => {
    if (file.size > 20 * 1024 * 1024) {
      toast.error("File exceeds 20MB limit");
      return;
    }
    const allowedTypes = [
      'image/', 'video/', 'audio/',
      'application/pdf',
      'application/zip',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    const isAllowed = allowedTypes.some(type => file.type.startsWith(type) || file.type === type);
    if (!isAllowed) {
      toast.error("Unsupported file type");
      return;
    }
    setPendingFile(file);
    const previewUrl = URL.createObjectURL(file);
    setPendingFileUrl(previewUrl);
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

  const handleReact = (messageId: string, emoji: string) => {
    socket.emit('message-reaction', {
      messageId,
      emoji,
      userId: user?.id || (user as any)?._id,
      username: user?.displayName,
      conversationId
    });
  };

  return (
    <div 
      className={cn(
        "flex-1 border-r border-white/5 bg-[#020617]/50 backdrop-blur-xl flex flex-col h-full overflow-hidden transition-all",
        isDragging && "ring-2 ring-accent ring-inset bg-accent/5"
      )}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="h-14 px-4 flex items-center justify-between border-b border-white/5 bg-white/5">
        <div className="flex items-center">
          <MessageCircle className="w-4 h-4 mr-2 text-accent" />
          <span className="font-display font-bold text-xs uppercase tracking-widest text-foreground/70">Private Chat</span>
        </div>
      </div>
      
      <div ref={scrollRef} className="flex-1 p-4 overflow-y-auto custom-scrollbar relative">
        {isLoading && <div className="absolute inset-0 flex items-center justify-center bg-[#020617]/50 backdrop-blur-sm z-10"><Loader2 className="w-6 h-6 animate-spin text-accent" /></div>}
        
        {isDragging && (
          <div className="absolute inset-0 bg-accent/10 backdrop-blur-sm flex flex-col items-center justify-center z-50 border-2 border-dashed border-accent m-4 rounded-2xl pointer-events-none">
            <Paperclip className="w-10 h-10 text-accent animate-bounce mb-2" />
            <p className="text-sm font-black uppercase tracking-widest text-accent">Drop to Upload</p>
          </div>
        )}
        {messages.map((msg) => (
          <MessageBubble 
            key={msg._id}
            message={msg as any}
            isOwn={String(msg.senderId._id || msg.senderId) === String(user?.id || (user as any)?._id)}
            onReact={(emoji) => handleReact(msg._id, emoji)}
            onReply={(m) => setReplyingTo(m as any)}
            onDelete={(id) => socket.emit('delete-message', { messageId: id, conversationId })}
          />
        ))}
      </div>

      <div className="px-4 h-4 flex items-center">
        {targetIsTyping && <span className="text-[10px] text-accent/50 italic animate-pulse font-bold">{targetUser.name} is typing...</span>}
      </div>

      <div className="p-4 border-t border-white/5 bg-white/[0.02] relative">
        <AnimatePresence>
          {replyingTo && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
              className="absolute bottom-full left-4 right-4 mb-2 bg-accent/10 border border-accent/30 rounded-xl p-2 flex items-center justify-between"
            >
              <div className="flex items-center gap-2 text-[10px] text-accent truncate">
                <Reply className="w-3 h-3" />
                <span>Replying to <b>{replyingTo.senderName}</b>: {replyingTo.content.substring(0, 40)}...</span>
              </div>
              <button onClick={() => setReplyingTo(null)} className="p-1 hover:bg-white/10 rounded-full"><X className="w-3 h-3 text-accent" /></button>
            </motion.div>
          )}
        </AnimatePresence>

        {pendingFileUrl && (
           <div className="flex items-center bg-accent/10 border border-accent/30 rounded-lg p-2 mb-2 relative">
             {pendingFile?.type?.startsWith('image/') ? (
               <img src={pendingFileUrl} alt={pendingFile.name} className="h-12 w-12 object-cover rounded" />
             ) : (
               <div className="flex items-center space-x-2">
                 <FileText className="w-6 h-6 text-accent" />
                 <span className="text-sm text-foreground">{pendingFile?.name}</span>
               </div>
             )}
             <button type="button" className="absolute -right-2 -top-2 bg-white rounded-full p-1" onClick={() => {
               if (pendingFileUrl) {
                 URL.revokeObjectURL(pendingFileUrl);
               }
               setPendingFile(null);
               setPendingFileUrl(null);
             }}>
               <X className="w-4 h-4 text-red-500" />
             </button>
           </div>
         )}
         {showEmojiPicker && (
           <div className="absolute bottom-16 left-0 bg-white dark:bg-gray-800 rounded shadow-lg p-2 z-20">
             <div className="grid grid-cols-6 gap-2">
               {['😀','😂','😍','👍','🎉','❤️'].map((em) => (
                 <button key={em} type="button" className="text-xl" onClick={() => {
                   setNewMessage((prev) => prev + em);
                   setShowEmojiPicker(false);
                 }}>{em}</button>
               ))}
             </div>
           </div>
         )}

        <form onSubmit={handleSendMessage} className="flex items-center gap-2">
          <button 
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading || !!pendingFile}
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
          
          <button type="button" onClick={() => setShowEmojiPicker(!showEmojiPicker)} className="p-1">
            <Smile className="w-5 h-5 text-accent" />
          </button>

          <input 
            value={newMessage} onChange={(e) => setNewMessage(e.target.value)} 
            placeholder={`Message @${targetUser.name}...`} 
            className="flex-1 h-11 bg-white/[0.05] rounded-xl border border-white/10 px-4 text-sm focus:outline-none focus:border-accent/50 text-foreground" 
          />
          <button type="submit" disabled={(!newMessage.trim() && !pendingFile) || isUploading} className="w-11 h-11 flex items-center justify-center bg-accent text-white rounded-xl hover:scale-105 transition-transform disabled:opacity-20 shadow-lg shadow-accent/20">
            {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </form>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useOutletContext } from 'react-router-dom';
import { getSocket } from '@/lib/socket-client';
import { useAuthStore } from '@/stores/useAuthStore';
import { apiService } from '@/lib/api-service';
import { Button } from '@/components/ui/button';
import { Send, Users, Paperclip, X, Loader2, Reply } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { MessageBubble } from '@/components/rooms/MessageBubble';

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
}

export default function ChannelChat() {
  const { channelId } = useParams<{ channelId: string }>();
  const { user } = useAuthStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [channelName, setChannelName] = useState('');
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isTyping, setIsTyping] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toggleRightPanel } = useOutletContext<{ toggleRightPanel: () => void }>();
  const socket = getSocket();

  const fetchMessages = useCallback(async () => {
    if (!channelId) return;
    try {
      setIsLoading(true);
      const { data } = await apiService.messages.getRoomMessages(channelId);
      setMessages(data.messages || []);
    } catch (err) {
      console.error('[CHANNEL] Failed to fetch messages:', err);
    } finally {
      setIsLoading(false);
    }
  }, [channelId]);

  useEffect(() => {
    if (!channelId || !user) return;

    apiService.rooms.getAll().then(({ data }) => {
      const room = data?.find((r: any) => (r._id || r.id) === channelId);
      if (room) setChannelName(room.name);
    }).catch(() => {});

    socket.emit('join-room', {
      roomId: channelId,
      userId: user.id || (user as any)._id,
      displayName: user.displayName
    });
    fetchMessages();

    const handleReceiveMessage = (message: Message) => {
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
      if (data.userId !== (user.id || (user as any)._id)) {
        setIsTyping(data.displayName);
        setTimeout(() => setIsTyping(null), 3000);
      }
    };

    socket.on('receive-message', handleReceiveMessage);
    socket.on('message-reaction-updated', handleReactionUpdated);
    socket.on('user-typing', handleUserTyping);

    return () => {
      socket.emit('leave-room', { roomId: channelId, userId: user.id, displayName: user.displayName });
      socket.off('receive-message', handleReceiveMessage);
      socket.off('message-reaction-updated', handleReactionUpdated);
      socket.off('user-typing', handleUserTyping);
    };
  }, [channelId, user, socket, fetchMessages]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isLoading]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user || !channelId) return;

    socket.emit('send-message', {
      roomId: channelId,
      senderId: user.id || (user as any)._id,
      senderName: user.displayName,
      content: newMessage.trim(),
      type: 'text',
      replyTo: replyingTo?._id
    });
    
    setNewMessage('');
    setReplyingTo(null);
  };

  const handleReact = (messageId: string, emoji: string) => {
    socket.emit('message-reaction', {
      messageId,
      emoji,
      userId: user?.id || (user as any)?._id,
      username: user?.displayName,
      roomId: channelId
    });
  };

  return (
    <div className="flex flex-col h-full bg-[#020617]/50 backdrop-blur-xl overflow-hidden">
      {/* Header */}
      <div className="h-14 px-6 flex items-center justify-between border-b border-white/5 bg-white/5 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/20">
            <span className="text-primary font-black">#</span>
          </div>
          <h2 className="font-display font-black text-xs uppercase tracking-widest text-white/90">{channelName || 'Study Channel'}</h2>
        </div>
        <button onClick={toggleRightPanel} className="text-white/20 hover:text-white transition-colors">
          <Users className="w-5 h-5" />
        </button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-2 custom-scrollbar relative">
        {isLoading && <div className="absolute inset-0 flex items-center justify-center bg-[#020617]/50 backdrop-blur-sm z-10"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>}
        {messages.map(msg => (
          <MessageBubble 
            key={msg._id}
            message={msg}
            isOwn={String(msg.senderId._id || msg.senderId) === String(user?.id || (user as any)?._id)}
            onReact={(emoji) => handleReact(msg._id, emoji)}
            onReply={(m) => setReplyingTo(m)}
            onDelete={(id) => socket.emit('delete-message', { messageId: id, roomId: channelId })}
          />
        ))}
        {isTyping && <div className="text-[10px] text-primary/50 italic animate-pulse px-2">{isTyping} is typing...</div>}
      </div>

      {/* Input */}
      <div className="p-6 bg-white/[0.02] border-t border-white/5 relative">
        <AnimatePresence>
          {replyingTo && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
              className="absolute bottom-full left-6 right-6 mb-2 bg-primary/10 border border-primary/30 rounded-xl p-2 flex items-center justify-between shadow-2xl"
            >
              <div className="flex items-center gap-2 text-[10px] text-primary truncate">
                <Reply className="w-3 h-3" />
                <span>Replying to <b>{replyingTo.senderName}</b>: {replyingTo.content.substring(0, 40)}...</span>
              </div>
              <button onClick={() => setReplyingTo(null)} className="p-1 hover:bg-white/10 rounded-full"><X className="w-3 h-3 text-primary" /></button>
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSend} className="flex items-center gap-3">
          <input
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.target.value.length > 0) socket.emit('typing', { roomId: channelId, userId: user?.id, displayName: user?.displayName });
            }}
            placeholder={`Message #${channelName || 'channel'}...`}
            className="flex-1 h-12 bg-white/[0.05] rounded-xl border border-white/10 px-4 text-sm focus:outline-none focus:border-primary/50 text-white placeholder:text-white/20"
          />
          <button type="submit" disabled={!newMessage.trim()} className="w-12 h-12 flex items-center justify-center bg-primary text-white rounded-xl hover:scale-105 transition-transform disabled:opacity-20 shadow-lg shadow-primary/20">
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
}

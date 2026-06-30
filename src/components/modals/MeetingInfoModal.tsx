import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Copy, Shield, Lock, Video, Hash, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface MeetingInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  meetingCode: string;
  password?: string;
  onJoin: () => void;
}

export function MeetingInfoModal({ isOpen, onClose, meetingCode, password, onJoin }: MeetingInfoModalProps) {
  const inviteUrl = `${window.location.origin}/join/${meetingCode}`;

  const copyToClipboard = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied!`);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-md"
          />
          
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-md bg-[#0f172a] border border-white/10 rounded-[2rem] shadow-[0_25px_100px_rgba(0,0,0,0.8)] overflow-hidden"
          >
            {/* Header */}
            <div className="h-24 bg-gradient-to-br from-primary/20 to-purple-500/20 relative flex flex-col items-center justify-center p-6 text-center">
               <h3 className="text-xl font-black uppercase italic tracking-tight text-white">Meeting Ready</h3>
               <button onClick={onClose} className="absolute top-4 right-4 text-white/40 hover:text-white">
                 <X className="w-5 h-5" />
               </button>
            </div>

            <div className="p-8 space-y-6">
              <div className="space-y-4">
                {/* Meeting Code */}
                <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/5">
                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Meeting Code</p>
                    <p className="text-xl font-black text-white italic">#{meetingCode}</p>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => copyToClipboard(meetingCode, 'Code')} className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10">
                    <Hash className="w-4 h-4" />
                  </Button>
                </div>

                {/* Password */}
                {password && (
                  <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/5">
                    <div className="space-y-1">
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Access Password</p>
                      <p className="text-xl font-black text-primary tracking-widest">{password}</p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => copyToClipboard(password, 'Password')} className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10">
                      <Lock className="w-4 h-4" />
                    </Button>
                  </div>
                )}

                {/* Invite Link */}
                <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/5">
                  <div className="space-y-1 overflow-hidden">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Invite Link</p>
                    <p className="text-xs font-bold text-slate-400 truncate pr-4">{inviteUrl}</p>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => copyToClipboard(inviteUrl, 'Link')} className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10">
                    <Link2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <Button 
                  onClick={onJoin}
                  className="w-full h-16 rounded-2xl bg-primary hover:bg-primary/90 text-white font-black uppercase tracking-widest text-base shadow-[0_10px_30px_-5px_rgba(99,102,241,0.5)]"
                >
                  Enter Meeting
                </Button>
              </div>

              <div className="flex items-center gap-2 justify-center py-1 opacity-50">
                <Shield className="w-3 h-3 text-emerald-500" />
                <span className="text-[9px] font-black uppercase tracking-widest text-emerald-500">Secure P2P Active</span>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Video, Shield, Lock, Users, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { apiService } from '@/lib/api-service';

interface CreateMeetingModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId?: string;
  onCreated: (meeting: any) => void;
}

export function CreateMeetingModal({ isOpen, onClose, roomId, onCreated }: CreateMeetingModalProps) {
  const [meetingName, setMeetingName] = useState('');
  const [meetingCode, setMeetingCode] = useState('');
  const [password, setPassword] = useState('');
  const [maxParticipants, setMaxParticipants] = useState(50);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [conflictData, setConflictData] = useState<any>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meetingName || !meetingCode || !password) return toast.error("All fields are required");

    setIsSubmitting(true);
    try {
      const { data } = await apiService.meetings.create({
        meetingName,
        meetingCode: meetingCode.toUpperCase(),
        password,
        maxParticipants,
        roomId
      });
      
      if (data.success) {
        toast.success("Meeting created successfully!");
        onCreated(data.data);
        onClose();
      }
    } catch (err: any) {
      if (err.response?.status === 409) {
        setConflictData(err.response.data.existingMeeting);
      } else {
        toast.error(err.response?.data?.message || "Failed to create meeting");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEndExisting = async () => {
    if (!conflictData) return;
    try {
      await apiService.meetings.end(conflictData.code);
      toast.success("Old meeting ended. You can create a new one now.");
      setConflictData(null);
    } catch (err) {
      toast.error("Failed to end old meeting");
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => { onClose(); setConflictData(null); }}
            className="absolute inset-0 bg-black/80 backdrop-blur-md"
          />
          
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-lg bg-[#0f172a] border border-white/10 rounded-[2.5rem] shadow-[0_25px_100px_rgba(0,0,0,0.8)] overflow-hidden"
          >
            {/* Header */}
            <div className="h-24 bg-gradient-to-br from-primary/20 to-purple-500/20 flex flex-col items-center justify-center p-6 text-center">
               <h3 className="text-xl font-black uppercase italic tracking-tight text-white flex items-center gap-2">
                 <Video className="w-5 h-5 text-primary" /> 
                 {conflictData ? "Meeting Conflict" : "Create New Meeting"}
               </h3>
               <button onClick={() => { onClose(); setConflictData(null); }} className="absolute top-6 right-6 text-white/40 hover:text-white">
                 <X className="w-5 h-5" />
               </button>
            </div>

            <div className="p-8">
              {conflictData ? (
                <div className="space-y-6">
                  <div className="p-6 rounded-2xl bg-amber-500/5 border border-amber-500/20 space-y-4">
                    <div className="flex items-center gap-3 text-amber-500">
                      <AlertCircle className="w-6 h-6" />
                      <h4 className="font-black uppercase tracking-tighter italic">Active Session Detected</h4>
                    </div>
                    <p className="text-xs text-slate-400 font-medium leading-relaxed">
                      The meeting <span className="text-white font-bold">"{conflictData.name}"</span> is currently active with <span className="text-white font-bold">{conflictData.participantCount} participants</span>.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    <Button 
                      onClick={() => { onCreated({ meetingCode: conflictData.code }); onClose(); setConflictData(null); }}
                      className="h-16 rounded-2xl bg-primary text-white font-black uppercase tracking-widest text-sm"
                    >
                      Rejoin Existing Meeting
                    </Button>
                    <Button 
                      onClick={handleEndExisting}
                      className="h-16 rounded-2xl bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 font-black uppercase tracking-widest text-sm"
                    >
                      Force End Session
                    </Button>
                    <Button 
                      onClick={() => setConflictData(null)}
                      variant="ghost"
                      className="text-slate-500 font-black uppercase tracking-widest text-[10px]"
                    >
                      Use Different Code
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Meeting Name</label>
                    <Input
                      value={meetingName}
                      onChange={e => setMeetingName(e.target.value)}
                      placeholder="e.g. Operating Systems Revision"
                      className="h-12 bg-white/5 border-white/10 rounded-xl px-4 font-bold"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Meeting Code</label>
                      <Input
                        value={meetingCode}
                        onChange={e => setMeetingCode(e.target.value.toUpperCase().replace(/\s/g, ''))}
                        placeholder="OS2026"
                        className="h-12 bg-white/5 border-white/10 rounded-xl px-4 font-bold uppercase"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Password</label>
                      <div className="relative">
                        <Input
                          type="text"
                          value={password}
                          onChange={e => setPassword(e.target.value)}
                          placeholder="study123"
                          className="h-12 bg-white/5 border-white/10 rounded-xl px-4 pr-10 font-bold"
                        />
                        <Lock className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Max Participants</label>
                    <div className="flex items-center gap-3">
                      <Input
                        type="number"
                        value={maxParticipants}
                        onChange={e => setMaxParticipants(parseInt(e.target.value))}
                        className="h-12 bg-white/5 border-white/10 rounded-xl px-4 font-bold w-24"
                      />
                      <div className="flex-1 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-600">
                        <Users className="w-4 h-4" /> Recommended: 50
                      </div>
                    </div>
                  </div>

                  <Button 
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full h-16 rounded-2xl bg-primary text-white font-black uppercase tracking-widest text-base shadow-xl mt-4"
                  >
                    {isSubmitting ? <Loader2 className="w-6 h-6 animate-spin" /> : "Start Secure Meeting"}
                  </Button>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

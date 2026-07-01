import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Video, ArrowRight, Loader2, Lock, Hash, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { apiService } from '@/lib/api-service';
import { useAuthStore } from '@/stores/useAuthStore';

export default function GlobalJoinPage() {
  const { code: paramCode } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  
  const [meetingCode, setMeetingCode] = useState(paramCode || '');
  const [password, setPassword] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      const redirectPath = paramCode ? `/join/${paramCode.toUpperCase()}` : '/join';
      navigate(`/auth?redirect=${encodeURIComponent(redirectPath)}`);
    }
  }, [isAuthenticated, paramCode, navigate]);

  useEffect(() => {
    if (paramCode) setMeetingCode(paramCode.toUpperCase());
  }, [paramCode]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meetingCode) return toast.error("Please enter a meeting code");

    setIsVerifying(true);
    try {
      // First verify the code exists
      const { data } = await apiService.meetings.getByCode(meetingCode.toUpperCase());
      
      if (data.success) {
        // Redirect to lobby with the code
        navigate(`/app/meeting/${meetingCode.toUpperCase()}`);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Meeting not found");
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020617] text-white flex items-center justify-center p-6 font-sans">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-purple-500/10 pointer-events-none" />
      
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full space-y-8 relative"
      >
        <div className="text-center space-y-4">
          <div className="w-20 h-20 bg-primary/10 rounded-3xl flex items-center justify-center mx-auto border border-primary/20 shadow-2xl shadow-primary/20">
            <Video className="w-10 h-10 text-primary" />
          </div>
          <div className="space-y-2">
            <h1 className="text-4xl font-black uppercase italic tracking-tight">Join <span className="text-primary">Meeting</span></h1>
            <p className="text-slate-500 text-sm font-medium">Enter a code to join a collaborative session</p>
          </div>
        </div>

        <form onSubmit={handleJoin} className="bg-white/[0.03] border border-white/10 rounded-[2.5rem] p-8 space-y-6 backdrop-blur-xl">
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Meeting Code</label>
              <div className="relative">
                <Input
                  value={meetingCode}
                  onChange={e => setMeetingCode(e.target.value.toUpperCase())}
                  placeholder="e.g. OS2026"
                  className="h-14 bg-white/5 border-white/10 rounded-2xl px-6 pl-12 font-bold focus:border-primary/50 transition-all uppercase"
                />
                <Hash className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" />
              </div>
            </div>

            <Button
              type="submit"
              disabled={isVerifying}
              className="w-full h-16 bg-primary hover:bg-primary/90 text-white font-black uppercase tracking-widest text-lg rounded-2xl shadow-[0_10px_30px_-5px_rgba(99,102,241,0.5)] transition-all hover:scale-[1.02] active:scale-95 group"
            >
              {isVerifying ? <Loader2 className="w-6 h-6 animate-spin" /> : <>Continue <ArrowRight className="ml-3 w-5 h-5 group-hover:translate-x-1 transition-transform" /></>}
            </Button>
          </div>

          <div className="flex items-center gap-4 py-2">
            <div className="h-px flex-1 bg-white/5" />
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-700">Secure Access</span>
            <div className="h-px flex-1 bg-white/5" />
          </div>

          <p className="text-center text-[10px] text-slate-600 font-bold leading-relaxed">
            By joining, you agree to our <button className="text-slate-400 hover:underline">Terms of Service</button> and <button className="text-slate-400 hover:underline">Privacy Policy</button>.
          </p>
        </form>

        <div className="flex items-center justify-center gap-6 opacity-40">
           <div className="flex items-center gap-2">
             <Shield className="w-3 h-3 text-emerald-500" />
             <span className="text-[9px] font-black uppercase tracking-widest">Encrypted</span>
           </div>
           <div className="flex items-center gap-2">
             <Lock className="w-3 h-3 text-amber-500" />
             <span className="text-[9px] font-black uppercase tracking-widest">Protected</span>
           </div>
        </div>

        <button 
          onClick={() => navigate('/app/dashboard')}
          className="w-full text-[10px] font-black uppercase tracking-widest text-slate-600 hover:text-slate-400 transition-colors"
        >
          Return to Dashboard
        </button>
      </motion.div>
    </div>
  );
}

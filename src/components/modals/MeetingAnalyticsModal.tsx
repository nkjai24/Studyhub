import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  BarChart3, Users, Clock, MessageSquare, FileText, X, ShieldCheck, Download
} from 'lucide-react';
import api from '@/services/api';

interface MeetingAnalyticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  meetingCode: string;
}

export function MeetingAnalyticsModal({ isOpen, onClose, meetingCode }: MeetingAnalyticsModalProps) {
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen || !meetingCode) return;
    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        const { data } = await api.get(`/meetings/${meetingCode}/analytics`);
        if (data?.success) setAnalytics(data.analytics);
      } catch {
        /* fallback */
      } finally {
        setLoading(false);
      }
    };
    fetchAnalytics();
  }, [isOpen, meetingCode]);

  const formatSeconds = (sec: number) => {
    if (!sec) return '0m';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${s}s`;
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="bg-[#0f172a] border border-white/10 rounded-3xl p-6 w-full max-w-2xl shadow-2xl flex flex-col max-h-[90vh]">
          {/* Header */}
          <div className="flex justify-between items-center pb-4 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-primary/20 flex items-center justify-center text-primary">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-black uppercase tracking-widest text-white italic">Meeting Summary & Analytics</h2>
                <p className="text-xs text-muted-foreground">Code: {meetingCode.toUpperCase()}</p>
              </div>
            </div>
            <button onClick={onClose} className="text-muted-foreground hover:text-white p-1">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto py-6 space-y-6 custom-scrollbar">
            {loading ? (
              <div className="flex justify-center py-12">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
            ) : !analytics ? (
              <p className="text-xs text-muted-foreground italic text-center py-12">No analytics record found for this session.</p>
            ) : (
              <>
                {/* Stats Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/5 flex flex-col justify-between">
                    <span className="text-[10px] font-black uppercase text-muted-foreground flex items-center gap-1">
                      <Users className="w-3 h-3 text-primary" /> Peak People
                    </span>
                    <span className="text-xl font-black text-white mt-2">{analytics.totalParticipants || 0}</span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/5 flex flex-col justify-between">
                    <span className="text-[10px] font-black uppercase text-muted-foreground flex items-center gap-1">
                      <Clock className="w-3 h-3 text-emerald-400" /> Duration
                    </span>
                    <span className="text-xl font-black text-white mt-2">{analytics.durationMinutes || 1}m</span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/5 flex flex-col justify-between">
                    <span className="text-[10px] font-black uppercase text-muted-foreground flex items-center gap-1">
                      <MessageSquare className="w-3 h-3 text-pink-400" /> Messages
                    </span>
                    <span className="text-xl font-black text-white mt-2">{analytics.messagesSent || 0}</span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/5 flex flex-col justify-between">
                    <span className="text-[10px] font-black uppercase text-muted-foreground flex items-center gap-1">
                      <FileText className="w-3 h-3 text-yellow-400" /> Files Shared
                    </span>
                    <span className="text-xl font-black text-white mt-2">{analytics.filesShared || 0}</span>
                  </div>
                </div>

                {/* Detailed Attendance List Table */}
                <div>
                  <h3 className="text-xs font-black uppercase tracking-widest text-white mb-3 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" /> Attendance Log ({analytics.attendanceList?.length || 0})
                  </h3>
                  <div className="bg-card border border-white/5 rounded-2xl overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-white/5 text-[10px] font-black uppercase text-muted-foreground">
                        <tr>
                          <th className="p-3">Participant</th>
                          <th className="p-3">Role</th>
                          <th className="p-3">Joined</th>
                          <th className="p-3">Left</th>
                          <th className="p-3">Duration</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {(!analytics.attendanceList || analytics.attendanceList.length === 0) ? (
                          <tr>
                            <td colSpan={5} className="p-4 text-center text-muted-foreground italic">No attendance records</td>
                          </tr>
                        ) : (
                          analytics.attendanceList.map((att: any, idx: number) => (
                            <tr key={idx} className="hover:bg-white/[0.02]">
                              <td className="p-3 font-bold text-white">{att.displayName}</td>
                              <td className="p-3">
                                <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${att.role === 'host' ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'}`}>
                                  {att.role}
                                </span>
                              </td>
                              <td className="p-3 text-muted-foreground">{new Date(att.joinedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                              <td className="p-3 text-muted-foreground">{att.leftAt ? new Date(att.leftAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Active'}</td>
                              <td className="p-3 font-bold text-emerald-400">{formatSeconds(att.durationSeconds)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="pt-4 border-t border-white/10 flex justify-end">
            <button onClick={onClose} className="px-5 py-2.5 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg shadow-primary/20">
              Close Analytics
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

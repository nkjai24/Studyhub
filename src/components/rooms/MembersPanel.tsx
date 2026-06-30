import { Users, LogOut } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';

interface ActiveSession {
  userId: string;
  displayName: string;
  started_at: string;
}

export function MembersPanel({ activeUsers = [], onLeave }: { activeUsers: ActiveSession[], onLeave: () => void }) {
  return (
    <div className="w-64 border-l border-white/5 bg-[#020617]/50 backdrop-blur-xl flex flex-col hidden md:flex">
      <div className="h-14 px-4 flex items-center border-b border-white/5 bg-white/5">
        <Users className="w-4 h-4 mr-2 text-accent" />
        <span className="font-display font-bold text-xs uppercase tracking-widest text-foreground/70">Members ({activeUsers?.length || 0})</span>
      </div>
      
      <div className="flex-1 p-4 overflow-y-auto space-y-3 custom-scrollbar">
        <AnimatePresence initial={false}>
          {activeUsers?.map((session) => {
            const name = session.displayName || 'Anonymous';
            return (
              <motion.div
                key={session.userId}
                initial={{ x: 20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -20, opacity: 0 }}
                className="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-white/[0.03] border border-transparent hover:border-white/5 transition-all group"
              >
                <div className="relative">
                  <div className="w-10 h-10 rounded-full bg-accent/10 border border-accent/20 flex items-center justify-center text-accent font-black text-xs group-hover:scale-105 transition-transform shadow-lg shadow-accent/5">
                    {name.charAt(0).toUpperCase()}
                  </div>
                  <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-primary border-2 border-[#020617] shadow-sm" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-black text-foreground/90 truncate uppercase tracking-tighter">{name}</p>
                  <p className="text-[10px] text-white/30 font-bold uppercase tracking-widest leading-tight mt-0.5">
                    Since {session.started_at ? format(new Date(session.started_at), 'HH:mm') : 'Recently'}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {(!activeUsers || activeUsers.length === 0) && (
          <div className="text-center py-12 opacity-20">
            <p className="text-[10px] font-black uppercase tracking-widest">Sanctuary is silent...</p>
          </div>
        )}
      </div>

      <div className="p-4 bg-white/[0.02] border-t border-white/5">
         <Button 
          variant="ghost" 
          size="sm" 
          onClick={onLeave}
          className="w-full justify-start text-[10px] font-black uppercase tracking-widest text-white/40 hover:text-destructive hover:bg-destructive/10 transition-all rounded-xl"
        >
          <LogOut className="w-4 h-4 mr-2" /> Leave Sanctuary
        </Button>
      </div>
    </div>
  );
}

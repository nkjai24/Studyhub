import React from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface Reaction {
  emoji: string;
  userId: string;
  username: string;
}

interface ReactionDisplayProps {
  reactions: Reaction[];
  currentUserId: string;
  onReact: (emoji: string) => void;
}

export function ReactionDisplay({ reactions, currentUserId, onReact }: ReactionDisplayProps) {
  const groups = reactions.reduce((acc: Record<string, { count: number; users: string[]; hasReacted: boolean }>, r) => {
    if (!acc[r.emoji]) {
      acc[r.emoji] = { count: 0, users: [], hasReacted: false };
    }
    acc[r.emoji].count += 1;
    acc[r.emoji].users.push(r.username);
    if (r.userId === currentUserId) {
      acc[r.emoji].hasReacted = true;
    }
    return acc;
  }, {});

  return (
    <div className="flex flex-wrap gap-1 mt-2">
      {Object.entries(groups).map(([emoji, data]) => (
        <Tooltip key={emoji}>
          <TooltipTrigger asChild>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onReact(emoji);
              }}
              className={cn(
                "flex items-center gap-1.5 px-2 py-0.5 rounded-full border transition-all text-[11px] font-bold",
                data.hasReacted 
                  ? "bg-primary/20 border-primary/50 text-primary shadow-[0_0_10px_rgba(99,102,241,0.2)]" 
                  : "bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:border-white/20"
              )}
            >
              <span>{emoji}</span>
              <span>{data.count}</span>
            </button>
          </TooltipTrigger>
          <TooltipContent className="bg-slate-900 border-white/10 text-[10px] uppercase font-black tracking-widest p-2">
            <div className="flex flex-col gap-1">
              {data.users.slice(0, 5).map((user, i) => (
                <span key={i} className="text-white">{user}</span>
              ))}
              {data.users.length > 5 && (
                <span className="text-white/40">and {data.users.length - 5} others</span>
              )}
              <span className="text-primary/60 mt-1 border-t border-white/5 pt-1">Clicked to react</span>
            </div>
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}

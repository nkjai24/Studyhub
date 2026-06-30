import React from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useModalStore } from '@/store/useModalStore';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Trophy, Zap, Flame, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function ProfileModal() {
  const { isOpen, closeModal, data: user } = useModalStore();

  if (!user) return null;

  return (
    <Dialog open={isOpen} onOpenChange={closeModal}>
      <DialogContent className="p-0 overflow-hidden sm:max-w-md bg-[#020617] border-white/5 text-white">
        {/* Banner */}
        <div className="h-32 bg-gradient-to-r from-primary/20 via-accent/20 to-primary/20 relative">
          {user.bannerUrl && (
            <img src={user.bannerUrl} alt="Banner" className="w-full h-full object-cover" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#020617] to-transparent" />
        </div>

        <div className="px-6 pb-6 relative">
          {/* Avatar Overlay */}
          <div className="absolute -top-12 left-6">
            <Avatar className="h-24 w-24 border-4 border-[#020617] ring-2 ring-primary/50">
              <AvatarImage src={user.avatarUrl} />
              <AvatarFallback className="bg-slate-800 text-2xl uppercase">
                {user.displayName?.charAt(0)}
              </AvatarFallback>
            </Avatar>
          </div>

          <div className="mt-14 flex justify-between items-start">
            <div>
              <h2 className="text-2xl font-black uppercase tracking-tight italic">{user.displayName}</h2>
              <p className="text-primary text-xs font-bold tracking-widest uppercase opacity-80">
                Level {user.level || 1} • {user.xp || 0} XP
              </p>
            </div>
            <Button size="sm" className="bg-primary hover:bg-primary/90 text-white font-black uppercase tracking-widest text-[10px]">
              <UserPlus className="w-3 h-3 mr-2" /> Add Friend
            </Button>
          </div>

          <div className="mt-6 space-y-4">
            <p className="text-sm text-slate-400 italic">
              {user.bio || "No bio set yet. Studying hard to achieve greatness!"}
            </p>

            <div className="flex gap-4">
              <div className="flex-1 bg-white/5 rounded-xl p-3 border border-white/5">
                <div className="flex items-center gap-2 mb-1">
                  <Flame className="w-4 h-4 text-orange-500" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Streak</span>
                </div>
                <p className="text-xl font-black">{user.streak || 0} Days</p>
              </div>
              <div className="flex-1 bg-white/5 rounded-xl p-3 border border-white/5">
                <div className="flex items-center gap-2 mb-1">
                  <Trophy className="w-4 h-4 text-yellow-500" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Achievements</span>
                </div>
                <p className="text-xl font-black">{user.achievements?.length || 0}</p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-500">Skills</h4>
              <div className="flex flex-wrap gap-2">
                {user.skills?.length > 0 ? (
                  user.skills.map((skill: string) => (
                    <Badge key={skill} variant="secondary" className="bg-primary/10 text-primary border-primary/20">
                      {skill}
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-slate-600">No skills listed</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

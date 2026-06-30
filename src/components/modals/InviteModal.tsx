import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useModalStore } from '@/store/useModalStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Copy, Share2 } from 'lucide-react';
import { toast } from 'sonner';

export function InviteModal() {
  const { isOpen, closeModal, data } = useModalStore();
  const inviteUrl = `${window.location.origin}/join/${data?.roomId || 'abc123'}`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(inviteUrl);
    toast.success("Invite link copied!");
  };

  return (
    <Dialog open={isOpen} onOpenChange={closeModal}>
      <DialogContent className="sm:max-w-md bg-slate-900 border-slate-800 text-white">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold uppercase tracking-tight italic">Invite to Room</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-6 py-4">
          <p className="text-sm text-slate-400">Share this link with your study mates to join the room.</p>
          <div className="flex items-center space-x-2">
            <div className="grid flex-1 gap-2">
              <Input
                readOnly
                value={inviteUrl}
                className="bg-slate-950 border-slate-800 text-primary focus-visible:ring-primary"
              />
            </div>
            <Button onClick={copyToClipboard} size="icon" className="bg-primary hover:bg-primary/90">
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

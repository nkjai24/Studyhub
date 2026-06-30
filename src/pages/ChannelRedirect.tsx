import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiService } from '@/lib/api-service';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

export default function ChannelRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    const findFirstChannel = async () => {
      try {
        const { data } = await apiService.rooms.getAll();
        if (data && data.length > 0) {
          const firstChannel = data[0];
          const channelId = firstChannel._id || firstChannel.id;
          console.log('Navigating to first channel:', channelId);
          navigate(`/app/channel/${channelId}`);
        } else {
          toast.error("No channels available");
          navigate('/app/dashboard');
        }
      } catch (err) {
        console.error("Failed to find channels:", err);
        navigate('/app/dashboard');
      }
    };
    findFirstChannel();
  }, [navigate]);

  return (
    <div className="h-full flex flex-col items-center justify-center bg-[#020617] text-muted-foreground animate-pulse">
      <Loader2 className="w-12 h-12 animate-spin mb-4 text-primary" />
      <p className="font-display font-medium text-lg uppercase tracking-widest opacity-50">Locating Channels...</p>
    </div>
  );
}

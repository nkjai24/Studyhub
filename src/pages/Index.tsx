import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/useAuthStore';
import { Button } from '@/components/ui/button';
import { BookOpen, Users, Zap, Trophy, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useEffect } from 'react';

const Index = () => {
  const { user, isLoading } = useAuthStore();
  const loading = isLoading;
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) navigate('/app');
  }, [user, loading]);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Nav */}
      <nav className="h-14 border-b border-border flex items-center justify-between px-6">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-primary" />
          <span className="font-display font-bold text-foreground">StudyHub</span>
        </div>
        <Button size="sm" onClick={() => navigate('/auth')}>
          Sign In <ArrowRight className="w-4 h-4 ml-1" />
        </Button>
      </nav>

      {/* Hero */}
      <div className="flex-1 flex items-center justify-center px-6">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center max-w-2xl"
        >
          <div className="inline-flex items-center gap-2 bg-primary/10 px-4 py-1.5 rounded-full mb-6">
            <span className="text-primary text-sm font-medium">Private & Invite-Only</span>
          </div>
          <h1 className="text-5xl md:text-6xl font-display font-bold text-foreground leading-tight mb-4">
            Study Together,{' '}
            <span className="text-primary">Achieve More</span>
          </h1>
          <p className="text-lg text-muted-foreground mb-8 max-w-lg mx-auto">
            A private community platform for school and college friends. Real-time chat, mock tests, leaderboards, and file sharing — all in one place.
          </p>
          <div className="flex gap-3 justify-center">
            <Button size="lg" onClick={() => navigate('/auth')}>
              Get Started <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </div>

          {/* Features grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-16">
            {[
              { icon: Users, label: 'Private Groups', desc: 'School & College' },
              { icon: Zap, label: 'Real-time Chat', desc: 'Instant messaging' },
              { icon: Trophy, label: 'Mock Tests', desc: 'Weekly exams' },
              { icon: BookOpen, label: 'File Sharing', desc: 'PDFs, images & more' },
            ].map(({ icon: Icon, label, desc }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + i * 0.1 }}
                className="p-4 rounded-lg bg-card border border-border text-left"
              >
                <Icon className="w-6 h-6 text-primary mb-2" />
                <h3 className="font-display font-semibold text-foreground text-sm">{label}</h3>
                <p className="text-xs text-muted-foreground mt-1">{desc}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Index;

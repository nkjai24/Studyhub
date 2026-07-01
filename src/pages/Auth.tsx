import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '@/stores/useAuthStore';
import api from '@/services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { BookOpen, Users, Zap } from 'lucide-react';
import { Eye, EyeOff } from "lucide-react";


export default function Auth() {
  const [searchParams] = useSearchParams();
  const redirectUrl = searchParams.get('redirect') || '/app';
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { setAuth } = useAuthStore();
  const navigate = useNavigate();

  const [passwordChecks, setPasswordChecks] = useState({
    minLength: false,
    hasNumber: false,
    hasSpecial: false,
  });

  const validatePassword = (pass: string) => {
    setPasswordChecks({
      minLength: pass.length >= 8,
      hasNumber: /\d/.test(pass),
      hasSpecial: /[^A-Za-z0-9]/.test(pass),
    });
    setPassword(pass);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isLogin) {
      if (!passwordChecks.minLength || !passwordChecks.hasNumber || !passwordChecks.hasSpecial) {
        toast.error("Please meet all password requirements");
        return;
      }
    }

    setLoading(true);

    try {
      if (isLogin) {
        const { data } = await api.post('/auth/login', { email, password });
        setAuth(data.user, data.token);
        toast.success("Welcome back!");
        navigate(redirectUrl);
      } else {
        await api.post('/auth/signup', {
          displayName,
          email,
          password
        });
        toast.success("Account created! You can now log in.");
        setIsLogin(true);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || (isLogin ? "Login failed" : "Signup failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left side - branding */}
      <div className="hidden lg:flex flex-1 flex-col justify-center items-center bg-card p-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="max-w-md text-center"
        >
          <div className="inline-flex items-center gap-2 mb-8 bg-primary/10 px-4 py-2 rounded-full">
            <BookOpen className="w-5 h-5 text-primary" />
            <span className="text-primary font-display font-semibold">StudyHub</span>
          </div>
          <h1 className="text-4xl font-display font-bold text-foreground mb-4">
            Your Private Study Network
          </h1>
          <p className="text-muted-foreground text-lg mb-8">
            Collaborate with school and college friends in a distraction-free environment.
          </p>
          <div className="space-y-4 text-left">
            {[
              { icon: Users, text: 'Private groups for School & College friends' },
              { icon: Zap, text: 'Real-time chat with file sharing' },
              { icon: BookOpen, text: 'Weekly mock tests & leaderboards' },
            ].map(({ icon: Icon, text }, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + i * 0.15 }}
                className="flex items-center gap-3 text-muted-foreground"
              >
                <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center">
                  <Icon className="w-4 h-4 text-primary" />
                </div>
                <span>{text}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Right side - auth form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-sm"
        >
          <div className="lg:hidden flex items-center gap-2 mb-8 justify-center">
            <BookOpen className="w-6 h-6 text-primary" />
            <span className="text-xl font-display font-bold text-foreground">StudyHub</span>
          </div>

          <h2 className="text-2xl font-display font-bold text-foreground mb-2">
            {isLogin ? 'Welcome back' : 'Join StudyHub'}
          </h2>
          <p className="text-muted-foreground mb-6">
            {isLogin ? 'Sign in to your account' : 'Create your account to join StudyHub'}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="name">Display Name</Label>
                <Input
                  id="name"
                  placeholder="Your name"
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  required
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@gmail.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>

              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={e => validatePassword(e.target.value)}
                  required
                  className="pr-10"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>

              {!isLogin && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
                  <span
                    className={`text-[10px] flex items-center gap-1 font-medium ${passwordChecks.minLength
                      ? "text-green-500"
                      : "text-muted-foreground"
                      }`}
                  >
                    {passwordChecks.minLength ? "✔" : "○"} 8+ characters
                  </span>

                  <span
                    className={`text-[10px] flex items-center gap-1 font-medium ${passwordChecks.hasNumber
                      ? "text-green-500"
                      : "text-muted-foreground"
                      }`}
                  >
                    {passwordChecks.hasNumber ? "✔" : "○"} 1 number
                  </span>

                  <span
                    className={`text-[10px] flex items-center gap-1 font-medium ${passwordChecks.hasSpecial
                      ? "text-green-500"
                      : "text-muted-foreground"
                      }`}
                  >
                    {passwordChecks.hasSpecial
                      ? "✔"
                      : "○"} 1 special char
                  </span>
                </div>
              )}
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Loading...' : isLogin ? 'Sign In' : 'Create Account'}
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground mt-6">
            {isLogin ? "Don't have an account? " : 'Already have an account? '}
            <button
              onClick={() => setIsLogin(!isLogin)}
              className="text-primary hover:underline font-medium"
            >
              {isLogin ? 'Sign up' : 'Sign in'}
            </button>
          </p>
        </motion.div>
      </div>
    </div>
  );
}

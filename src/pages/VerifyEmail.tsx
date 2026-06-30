import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { apiService } from '@/lib/api-service';
import { Button } from '@/components/ui/button';
import { CheckCircle2, XCircle, Loader2, BookOpen } from 'lucide-react';
import { motion } from 'framer-motion';

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const verifyToken = async () => {
      if (!token) {
        setStatus('error');
        setMessage('No verification token found.');
        return;
      }

      try {
        const { data } = await apiService.auth.verify(token);
        setStatus('success');
        setMessage(data.message || 'Email verified successfully!');
      } catch (err: any) {
        setStatus('error');
        setMessage(err.response?.data?.message || 'Verification failed. The link may have expired.');
      }
    };

    verifyToken();
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#020617] p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-card border border-white/5 p-8 rounded-2xl text-center shadow-2xl"
      >
        <div className="flex justify-center mb-6">
          <div className="bg-primary/10 p-3 rounded-xl">
            <BookOpen className="w-8 h-8 text-primary" />
          </div>
        </div>

        <h1 className="text-2xl font-display font-bold mb-6">Email Verification</h1>

        <div className="space-y-6">
          {status === 'loading' && (
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="w-12 h-12 text-primary animate-spin" />
              <p className="text-muted-foreground">Verifying your email, please wait...</p>
            </div>
          )}

          {status === 'success' && (
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center">
                <CheckCircle2 className="w-10 h-10 text-green-500" />
              </div>
              <p className="text-green-500 font-medium">{message}</p>
              <Button asChild className="w-full mt-4">
                <Link to="/auth">Go to Login</Link>
              </Button>
            </div>
          )}

          {status === 'error' && (
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center">
                <XCircle className="w-10 h-10 text-red-500" />
              </div>
              <p className="text-red-500 font-medium">{message}</p>
              <Button variant="outline" asChild className="w-full mt-4">
                <Link to="/auth">Back to Signup</Link>
              </Button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class GlobalErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[Global Error] Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#020617] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white/5 border border-white/10 rounded-[2rem] p-10 text-center space-y-6 backdrop-blur-xl shadow-[0_0_50px_rgba(239,68,68,0.1)]">
            <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto border border-red-500/20">
              <AlertTriangle className="w-10 h-10 text-red-500" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-black uppercase tracking-tight italic text-white">System Error</h1>
              <p className="text-slate-400 text-sm">A critical failure occurred in the matrix. Don't worry, we're on it.</p>
              {this.state.error && (
                <div className="mt-4 p-4 bg-black/40 rounded-xl text-left overflow-auto max-h-48 border border-red-500/20">
                  <pre className="text-red-400 text-[10px] font-mono whitespace-pre-wrap">
                    {this.state.error.toString()}
                    {"\n\n"}
                    {this.state.error.stack}
                  </pre>
                </div>
              )}
            </div>
            <Button 
              onClick={() => window.location.reload()}
              className="w-full bg-red-500 hover:bg-red-600 text-white font-black uppercase tracking-widest h-12 rounded-full"
            >
              <RefreshCcw className="w-4 h-4 mr-2" /> Reload System
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  children: ReactNode;
  name: string;
}

interface State {
  hasError: boolean;
}

export class ComponentErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(_: Error): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(`[Component Error] ${this.props.name}:`, error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full min-h-[200px] flex flex-col items-center justify-center p-4 bg-slate-900/50 border border-white/5 rounded-2xl">
          <AlertCircle className="w-8 h-8 text-white/20 mb-3" />
          <p className="text-xs text-white/40 uppercase font-black tracking-widest text-center mb-4">
            {this.props.name} failed to load
          </p>
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => this.setState({ hasError: false })}
            className="text-[10px] uppercase font-black tracking-widest text-primary hover:text-primary hover:bg-primary/10"
          >
            <RotateCcw className="w-3 h-3 mr-2" /> Retry Component
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}

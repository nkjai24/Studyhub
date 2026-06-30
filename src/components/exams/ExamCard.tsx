import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Clock, PlayCircle, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';

interface ExamCardProps {
  exam: {
    id: string;
    title: string;
    description: string;
    duration_minutes: number;
  };
  onStart: (id: string) => void;
  isCompleted?: boolean;
}

export function ExamCard({ exam, onStart, isCompleted }: ExamCardProps) {
  return (
    <motion.div
      whileHover={{ y: -4 }}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <Card className="p-5 bg-card/40 backdrop-blur-sm border-border/50 hover:border-primary/50 transition-all duration-300">
        <div className="flex justify-between items-start mb-3">
          <h3 className="text-xl font-display font-bold text-foreground">{exam.title}</h3>
          {isCompleted && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-accent/10 rounded-full text-accent text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Completed
            </div>
          )}
        </div>
        
        <p className="text-muted-foreground text-sm line-clamp-2 mb-4 h-10">
          {exam.description || "No description available for this exam."}
        </p>
        
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5 font-medium">
              <Clock className="w-4 h-4 text-primary" />
              {exam.duration_minutes} min
            </div>
          </div>
          
          <Button 
            onClick={() => onStart(exam.id)} 
            disabled={isCompleted}
            size="sm"
            className="group"
            variant={isCompleted ? "secondary" : "default"}
          >
            {isCompleted ? "Attempted" : "Start Now"}
            <PlayCircle className="ml-2 w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </Button>
        </div>
      </Card>
    </motion.div>
  );
}

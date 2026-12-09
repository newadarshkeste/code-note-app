'use client';

import React from 'react';
import { useUI } from '@/context/UIContext';
import { ArrayPlayground } from './ArrayPlayground';
import { DrawingBoard } from './DrawingBoard';
import { LeaderboardHub } from './LeaderboardHub';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  ArrowLeft,
  ChevronRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useNotes } from '@/context/NotesContext';

export function PlaygroundHub() {
  const { playgroundTab, setPlaygroundTab, setMainDestination } = useUI();
  const { setActiveTopicId, setActiveNoteId } = useNotes();

  const handleReturnToTopics = () => {
    setMainDestination('topics');
    setActiveTopicId(null);
    setActiveNoteId(null);
  };

  return (
    <div className="h-full w-full flex flex-col bg-background min-h-0 select-none">
      {/* Playground Header Bar */}
      <header className="flex-shrink-0 flex flex-wrap items-center justify-between px-4 py-2 border-b border-border min-h-[48px] bg-background/95 backdrop-blur-xs gap-3">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-2 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleReturnToTopics}
            className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground shrink-0 transition-colors"
            title="Return to Study Topics"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          <div className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0">
            <button
              type="button"
              onClick={handleReturnToTopics}
              className="hover:text-foreground transition-colors font-medium"
            >
              All Topics
            </button>
            <ChevronRight className="h-3 w-3 text-muted-foreground/60" />
            <span className="font-semibold text-foreground">
              {playgroundTab === 'array'
                ? 'Code Visualizer'
                : playgroundTab === 'recursion'
                ? 'Drawing Board'
                : 'Leaderboard'}
            </span>
          </div>

          <Badge variant="outline" className="hidden sm:inline-flex text-[10px] font-normal border-primary/30 text-primary bg-primary/5 ml-1">
            Study Lab
          </Badge>
        </div>
      </header>

      {/* Main Visualizer Content Canvas */}
      <div className="flex-1 min-h-0 relative overflow-hidden">
        {playgroundTab === 'array' && <ArrayPlayground />}
        {playgroundTab === 'recursion' && <DrawingBoard />}
        {playgroundTab === 'leaderboard' && <LeaderboardHub />}
      </div>
    </div>
  );
}

'use client';

import React from 'react';
import { useUI } from '@/context/UIContext';
import { ArrayPlayground } from './ArrayPlayground';
import { RecursionCardsProvider } from '@/context/RecursionCardsContext';
import { ReactFlowProvider } from 'reactflow';
import { BoardsSidebar } from '@/components/recursion-cards/BoardsSidebar';
import { RecursionCanvas } from '@/components/recursion-cards/RecursionCanvas';
import { InspectorSidebar } from '@/components/recursion-cards/InspectorSidebar';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Play, 
  GitBranch, 
  Share2, 
  ArrowLeft,
  SlidersHorizontal,
  ChevronRight,
  Sparkles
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
            <span className="font-semibold text-foreground">Playground</span>
          </div>

          <Badge variant="outline" className="hidden sm:inline-flex text-[10px] font-normal border-primary/30 text-primary bg-primary/5 ml-1">
            Interactive Visualizers
          </Badge>
        </div>

        {/* Tab Controls Switcher */}
        <div className="flex items-center bg-muted/60 p-0.5 rounded-lg border border-border/70">
          <button
            type="button"
            onClick={() => setPlaygroundTab('array')}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all",
              playgroundTab === 'array'
                ? "bg-background text-foreground shadow-2xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
            <span>Code Visualizer</span>
          </button>

          <button
            type="button"
            onClick={() => setPlaygroundTab('recursion')}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all",
              playgroundTab === 'recursion'
                ? "bg-background text-foreground shadow-2xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Share2 className="h-3.5 w-3.5 text-primary" />
            <span>Recursion Cards</span>
          </button>
        </div>
      </header>

      {/* Main Visualizer Content Canvas */}
      <div className="flex-1 min-h-0 relative overflow-hidden">
        {playgroundTab === 'array' ? (
          <ArrayPlayground />
        ) : (
          <RecursionCardsProvider>
            <ReactFlowProvider>
              <div className="h-full w-full flex text-foreground bg-background font-body overflow-hidden">
                <ResizablePanelGroup direction="horizontal">
                  <ResizablePanel defaultSize={20} minSize={15} maxSize={30}>
                    <BoardsSidebar />
                  </ResizablePanel>
                  <ResizableHandle withHandle />
                  <ResizablePanel defaultSize={58} minSize={30}>
                    <RecursionCanvas />
                  </ResizablePanel>
                  <ResizableHandle withHandle />
                  <ResizablePanel defaultSize={22} minSize={15} maxSize={35}>
                    <InspectorSidebar />
                  </ResizablePanel>
                </ResizablePanelGroup>
              </div>
            </ReactFlowProvider>
          </RecursionCardsProvider>
        )}
      </div>
    </div>
  );
}

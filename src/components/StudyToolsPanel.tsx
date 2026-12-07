'use client';

import React from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from './ui/sheet';
import { Button } from './ui/button';
import { Timer, BrainCircuit, ListTodo, Trophy } from 'lucide-react';
import { Pomodoro } from './Pomodoro';
import { DailyTracker } from './DailyTracker';
import { StreakCounter } from './StreakCounter';
import { DsaMotivationTracker } from './DsaMotivationTracker';
import { ScrollArea } from './ui/scroll-area';
import { Separator } from './ui/separator';
import { useNotes } from '@/context/NotesContext';
import { cn } from '@/lib/utils';
import { AiQuizGenerator } from './AiQuizGenerator';
import { useUI } from '@/context/UIContext';
import { useIsMobile } from '@/hooks/use-mobile';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './ui/accordion';
import { TodoList } from './TodoList';
import { TodoCalendar } from './TodoCalendar';

const MobileTimerFloatingButton = React.forwardRef<
    HTMLButtonElement,
    { onClick: () => void }
>(({ onClick }, ref) => {
    const { studyStats } = useNotes();
    const { isActive, timeLeft, duration } = studyStats.pomodoro;

    const progress = (isActive && duration > 0) ? (timeLeft / duration) : 1;
    const radius = 16;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference * (1 - progress);

    return (
        <button
            ref={ref}
            onClick={onClick}
            className={cn(
                "fixed bottom-4 right-4 z-40 flex items-center justify-center",
                "h-11 w-11 rounded-full bg-background shadow-lg border transition-all active:scale-95",
                isActive ? "border-primary ring-2 ring-primary/20" : "border-border text-muted-foreground hover:text-foreground"
            )}
            aria-label="Open study tools"
            title="Study & Focus Tools"
        >
            <svg
                width="40"
                height="40"
                viewBox="0 0 40 40"
                className="absolute inset-0"
            >
                <circle
                    cx="20"
                    cy="20"
                    r={radius}
                    stroke="hsl(var(--border))"
                    strokeWidth="2"
                    fill="transparent"
                    className="opacity-40"
                />
                {isActive && (
                     <circle
                        cx="20"
                        cy="20"
                        r={radius}
                        stroke="hsl(var(--primary))"
                        strokeWidth="2.5"
                        fill="transparent"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        strokeLinecap="round"
                        className="transform -rotate-90 origin-center transition-all duration-1000 linear"
                    />
                )}
            </svg>
            <Timer className="h-4 w-4 z-10" />
        </button>
    );
});
MobileTimerFloatingButton.displayName = 'MobileTimerFloatingButton';

export function StudyToolsPanel() {
  const { isStudyToolsOpen, setStudyToolsOpen, isQuizGeneratorOpen, setQuizGeneratorOpen } = useUI();
  const isMobile = useIsMobile();
  
  const panelContent = (
    <div className="p-4 space-y-4">
        <Accordion type="multiple" defaultValue={['dsa-tracker', 'pomodoro']} className="w-full">
            <AccordionItem value="dsa-tracker">
                <AccordionTrigger className="text-base font-semibold py-2">
                    <div className="flex items-center gap-2">
                        <Trophy className="h-5 w-5 text-amber-500" />
                        <span>DSA Tracker &amp; Targets</span>
                    </div>
                </AccordionTrigger>
                <AccordionContent className="pt-3 space-y-4">
                    <DsaMotivationTracker />
                    <Separator />
                    <TodoList />
                </AccordionContent>
            </AccordionItem>
            <AccordionItem value="pomodoro">
                <AccordionTrigger className="text-base font-semibold py-2">
                    <div className="flex items-center gap-2">
                        <Timer className="h-5 w-5" />
                        <span>Pomodoro & Stats</span>
                    </div>
                </AccordionTrigger>
                <AccordionContent className="pt-4 space-y-4">
                    <Pomodoro />
                    <Separator />
                    <StreakCounter />
                    <DailyTracker />
                </AccordionContent>
            </AccordionItem>
            <AccordionItem value="tasks">
                <AccordionTrigger className="text-base font-semibold py-2">
                    <div className="flex items-center gap-2">
                        <ListTodo className="h-5 w-5" />
                        <span>To-Do & Tasks</span>
                    </div>
                </AccordionTrigger>
                <AccordionContent className="pt-4 space-y-4">
                    <TodoList />
                    <Separator />
                    <TodoCalendar />
                </AccordionContent>
            </AccordionItem>
        </Accordion>
        <Separator />
        <Button variant="outline" className="w-full" onClick={() => { setStudyToolsOpen(false); setQuizGeneratorOpen(true); }}>
            <BrainCircuit className="h-4 w-4 mr-2" />
            AI Quiz Generator
        </Button>
    </div>
  );

  return (
    <>
      {/* On mobile only, provide a floating trigger in case header button is scrolled or hidden */}
      {isMobile && (
        <MobileTimerFloatingButton onClick={() => setStudyToolsOpen(true)} />
      )}

      {/* Main Study Tools Drawer Sheet (controlled via Header or Mobile button) */}
      <Sheet open={isStudyToolsOpen} onOpenChange={setStudyToolsOpen}>
        <SheetContent className="w-full sm:w-[380px] sm:max-w-none p-0 flex flex-col bg-card border-l border-border">
          <SheetHeader className="p-4 border-b">
            <SheetTitle className="flex items-center gap-2 text-foreground">
              <Timer className="h-5 w-5 text-primary" />
              <span>Study & Focus Tools</span>
            </SheetTitle>
          </SheetHeader>
          <ScrollArea className="flex-grow">
              {panelContent}
          </ScrollArea>
        </SheetContent>
      </Sheet>
      
      {/* AI Quiz Generator Sheet */}
      <Sheet open={isQuizGeneratorOpen} onOpenChange={setQuizGeneratorOpen}>
          <SheetContent className="w-full max-w-2xl p-0 flex flex-col bg-card border-l border-border">
              <SheetHeader className="p-6 pb-2 border-b">
                <SheetTitle className="flex items-center gap-3 text-xl text-foreground">
                    <BrainCircuit className="h-6 w-6 text-primary" />
                    AI Quiz Generator
                </SheetTitle>
              </SheetHeader>
              <AiQuizGenerator />
          </SheetContent>
      </Sheet>
    </>
  );
}

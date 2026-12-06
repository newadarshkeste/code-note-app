'use client';

import React, { useState } from 'react';
import { Sidebar } from '@/components/Sidebar';
import { NoteDisplay } from '@/components/NoteDisplay';
import { StudyToolsPanel } from '@/components/StudyToolsPanel';
import { DailyQuoteModal } from './DailyQuoteModal';
import { Header } from './Header';
import { useIsMobile } from '@/hooks/use-mobile';
import { useNotes } from '@/context/NotesContext';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Layers, ArrowLeft } from 'lucide-react';
import { TopicSidebar } from '@/components/TopicSidebar';

export function AppLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const isMobile = useIsMobile();
  const { activeTopic, activeNote, setActiveNoteId } = useNotes();
  const [isMobileTopicsOpen, setIsMobileTopicsOpen] = useState(false);

  return (
    <div className="h-dvh w-screen flex flex-col bg-background overflow-hidden text-foreground">
      {/* App Header */}
      <Header
        isSidebarOpen={isSidebarOpen}
        toggleSidebar={() => {
          if (isMobile) {
            setIsMobileTopicsOpen((prev) => !prev);
          } else {
            setIsSidebarOpen((prev) => !prev);
          }
        }}
      />

      {/* Main Workspace Canvas Area */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Desktop Single Collapsible Topics Sidebar */}
        {!isMobile ? (
          <>
            {isSidebarOpen && <Sidebar />}
            <main className="flex-1 min-w-0 h-full relative overflow-hidden bg-background">
              <NoteDisplay isMobile={false} />
            </main>
          </>
        ) : (
          /* Mobile Adaptive Explorer Canvas + Slide-Over Drawer for Topics */
          <div className="flex-1 flex flex-col h-full overflow-hidden relative">
            {/* Mobile Navigation Bar */}
            <div className="flex items-center justify-between border-b border-border bg-card/60 px-3 py-2 text-xs">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsMobileTopicsOpen(true)}
                className="h-8 gap-1.5 text-xs rounded-lg"
              >
                <Layers className="h-3.5 w-3.5 text-primary" />
                <span>{activeTopic ? activeTopic.name : 'Select Topic'}</span>
              </Button>

              {activeNote && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setActiveNoteId(null)}
                  className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Library</span>
                </Button>
              )}
            </div>

            {/* Main Canvas View */}
            <main className="flex-1 min-w-0 h-full overflow-hidden bg-background">
              <NoteDisplay isMobile={true} />
            </main>

            {/* Mobile Topics Slide-Over Drawer */}
            <Sheet open={isMobileTopicsOpen} onOpenChange={setIsMobileTopicsOpen}>
              <SheetContent side="left" className="p-0 w-[280px] bg-card border-r border-border">
                <TopicSidebar onTopicSelected={() => setIsMobileTopicsOpen(false)} />
              </SheetContent>
            </Sheet>
          </div>
        )}
      </div>

      {/* Persistent Study Tools & Modals */}
      <StudyToolsPanel />
      <DailyQuoteModal />
    </div>
  );
}

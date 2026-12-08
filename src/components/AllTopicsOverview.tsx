'use client';

import React, { useState } from 'react';
import { useNotes } from '@/context/NotesContext';
import { useUI } from '@/context/UIContext';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Folder,
  Search,
  Plus,
  BookOpen,
  ArrowRight,
  MoreHorizontal,
  Pencil,
  Trash2,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  BrainCircuit,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { ScrollArea } from './ui/scroll-area';
import { Skeleton } from './ui/skeleton';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function AllTopicsOverview() {
  const { user } = useAuth();
  const {
    topics,
    topicsLoading,
    setActiveTopicId,
    setActiveNoteId,
    addTopic,
    updateTopic,
    deleteTopic,
    notes,
    activeTopicId,
  } = useNotes();
  const { setMainDestination, setPlaygroundTab, showStudyTools, showQuizGenerator } = useUI();

  const [searchQuery, setSearchQuery] = useState('');
  const [isNewTopicDialogOpen, setIsNewTopicDialogOpen] = useState(false);
  const [newTopicName, setNewTopicName] = useState('');
  const [renameTopic, setRenameTopic] = useState<any | null>(null);
  const [renamingName, setRenamingName] = useState('');

  const firstName = user?.displayName ? user.displayName.split(' ')[0] : 'Coder';

  const handleAddTopic = async () => {
    if (newTopicName.trim()) {
      await addTopic(newTopicName.trim());
      setNewTopicName('');
      setIsNewTopicDialogOpen(false);
    }
  };

  const handleRenameTopic = async () => {
    if (renameTopic && renamingName.trim()) {
      await updateTopic(renameTopic.id, renamingName.trim());
      setRenameTopic(null);
      setRenamingName('');
    }
  };

  const handleDeleteClick = (topic: any) => {
    if (window.confirm(`Are you sure you want to delete the topic "${topic.name}" and all its notes?`)) {
      deleteTopic(topic.id);
    }
  };

  const handleOpenPlayground = (tab: 'array' | 'recursion') => {
    setMainDestination('playground');
    setPlaygroundTab(tab);
  };

  const filteredTopics = topics.filter((t) =>
    t.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="h-full w-full flex flex-col bg-background min-h-0 select-none">
      <ScrollArea className="flex-grow min-h-0">
        <div className="p-5 sm:p-8 max-w-5xl mx-auto space-y-8">
          {/* 1. Modern Notebook Home Hero */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-primary flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{getGreeting()}, {firstName}</span>
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                  Your Study Workspace
                </h1>
                <p className="text-xs text-muted-foreground">
                  {topics.length} study topic{topics.length === 1 ? '' : 's'} organized in your notebook.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={showStudyTools}
                  className="h-9 px-3.5 text-xs gap-1.5 rounded-lg"
                >
                  <Trophy className="h-3.5 w-3.5 text-amber-500" />
                  <span>Focus Hub</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={showQuizGenerator}
                  className="h-9 px-3.5 text-xs gap-1.5 rounded-lg"
                >
                  <BrainCircuit className="h-3.5 w-3.5 text-primary" />
                  <span>AI Quiz</span>
                </Button>
                <Button
                  size="sm"
                  onClick={() => setIsNewTopicDialogOpen(true)}
                  className="gap-1.5 h-9 px-4 text-xs font-semibold shadow-xs rounded-lg"
                >
                  <Plus className="h-4 w-4" />
                  <span>New topic</span>
                </Button>
              </div>
            </div>

            {/* Scoped Search */}
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search your topics..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-xs bg-card border-border rounded-lg focus-visible:ring-1 focus-visible:ring-primary/40"
              />
            </div>
          </section>

          {/* 2. Guided Interactive Tools */}
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Interactive Playground
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div
                onClick={() => handleOpenPlayground('array')}
                className="group flex items-center justify-between p-4 rounded-xl border border-border/80 bg-card hover:bg-accent/40 hover:border-primary/40 transition-all cursor-pointer shadow-2xs"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <SlidersHorizontal className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                      Code Visualizer
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Step through Java code, variables, and recursion trees live.
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
              </div>

              <div
                onClick={() => handleOpenPlayground('recursion')}
                className="group flex items-center justify-between p-4 rounded-xl border border-border/80 bg-card hover:bg-accent/40 hover:border-primary/40 transition-all cursor-pointer shadow-2xs"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <Share2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                      Drawing Board
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Sketch algorithms, trees, and diagrams with Excalidraw &amp; save them.
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
              </div>
            </div>
          </section>

          {/* 3. Study Topics Directory */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Study Topics ({filteredTopics.length})
              </h2>
            </div>

            {topicsLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            ) : filteredTopics.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredTopics.map((topic) => {
                  const isCurrentActive = activeTopicId === topic.id;
                  const topicNotesCount = isCurrentActive ? notes.length : undefined;

                  return (
                    <div
                      key={topic.id}
                      onClick={() => {
                        setMainDestination('topics');
                        setActiveTopicId(topic.id);
                        setActiveNoteId(null);
                      }}
                      className="group relative flex flex-col justify-between p-4 rounded-xl border border-border/70 bg-card hover:bg-accent/40 hover:border-primary/40 transition-all cursor-pointer shadow-2xs hover:shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          setMainDestination('topics');
                          setActiveTopicId(topic.id);
                          setActiveNoteId(null);
                        }
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3 min-w-0 flex-grow">
                          <div className="h-9 w-9 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                            <Folder className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-grow">
                            <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors break-words">
                              {topic.name}
                            </h3>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              {topicNotesCount !== undefined
                                ? `${topicNotesCount} item${topicNotesCount === 1 ? '' : 's'}`
                                : 'Open notebook'}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                                title="Topic options"
                              >
                                <MoreHorizontal className="h-3.5 w-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-36 rounded-lg text-xs p-1">
                              <DropdownMenuItem
                                onClick={() => {
                                  setRenameTopic(topic);
                                  setRenamingName(topic.name);
                                }}
                                className="gap-2 cursor-pointer py-1.5"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>Rename</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleDeleteClick(topic)}
                                className="gap-2 text-destructive focus:text-destructive cursor-pointer py-1.5"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12 border border-dashed border-border rounded-xl p-8 bg-card/40">
                <BookOpen className="h-10 w-10 text-muted-foreground/50 mx-auto mb-3" />
                <h3 className="text-sm font-semibold text-foreground">
                  {searchQuery ? 'No matching topics found' : 'No study topics yet'}
                </h3>
                <p className="text-xs text-muted-foreground max-w-xs mx-auto mt-1 mb-4">
                  {searchQuery
                    ? `No topic matches "${searchQuery}". Clear your search or create a new topic.`
                    : 'Create your first study topic to organize notes, code snippets, and folders.'}
                </p>
                <Button
                  size="sm"
                  onClick={() => setIsNewTopicDialogOpen(true)}
                  className="gap-1.5 text-xs h-8"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create topic</span>
                </Button>
              </div>
            )}
          </section>
        </div>
      </ScrollArea>

      {/* Dialog for creating a new topic */}
      <Dialog open={isNewTopicDialogOpen} onOpenChange={setIsNewTopicDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Topic</DialogTitle>
            <DialogDescription>
              Add a new topic category to organize your study notes and code exercises.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Label htmlFor="new-topic-name" className="text-xs">Topic Title</Label>
            <Input
              id="new-topic-name"
              placeholder="e.g. Graph Algorithms"
              value={newTopicName}
              onChange={(e) => setNewTopicName(e.target.value)}
              className="mt-1.5 text-xs"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTopic();
                }
              }}
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" size="sm">Cancel</Button>
            </DialogClose>
            <Button size="sm" onClick={handleAddTopic} disabled={!newTopicName.trim()}>
              Create Topic
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog for renaming topic */}
      <Dialog open={renameTopic !== null} onOpenChange={(open) => !open && setRenameTopic(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rename Topic</DialogTitle>
            <DialogDescription>
              Enter a new name for &ldquo;{renameTopic?.name}&rdquo;.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Label htmlFor="rename-topic-title" className="text-xs">Topic Title</Label>
            <Input
              id="rename-topic-title"
              value={renamingName}
              onChange={(e) => setRenamingName(e.target.value)}
              className="mt-1.5 text-xs"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleRenameTopic();
                }
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setRenameTopic(null)}>Cancel</Button>
            <Button size="sm" onClick={handleRenameTopic} disabled={!renamingName.trim()}>
              Save Name
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

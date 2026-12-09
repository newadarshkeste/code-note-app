'use client';

import React, { useState } from 'react';
import { useNotes } from '@/context/NotesContext';
import { useUI } from '@/context/UIContext';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  Folder, 
  Search, 
  Trash2, 
  Plus, 
  Pencil, 
  Share2, 
  MoreHorizontal, 
  LayoutGrid,
  FolderOpen,
  SlidersHorizontal,
  Compass,
  Trophy
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ScrollArea } from './ui/scroll-area';
import { Skeleton } from './ui/skeleton';
import { Separator } from './ui/separator';
import type { Topic } from '@/lib/types';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface TopicSidebarProps {
  onTopicSelected?: () => void;
}

export function TopicSidebar({ onTopicSelected }: TopicSidebarProps) {
  const {
    topics,
    topicsLoading,
    activeTopicId,
    setActiveTopicId,
    setActiveNoteId,
    addTopic,
    deleteTopic,
    updateTopic,
    notes,
  } = useNotes();
  const { mainDestination, setMainDestination, playgroundTab, setPlaygroundTab } = useUI();

  const isPlaygroundActive = mainDestination === 'playground';
  const isAllTopicsOpen = !isPlaygroundActive && activeTopicId === null;

  // Search input specifically for filtering topics inside the sidebar when viewing a topic
  const [topicSearch, setTopicSearch] = useState('');
  const [isTopicDialogOpen, setIsTopicDialogOpen] = useState(false);
  const [newTopicName, setNewTopicName] = useState('');
  const [renameTopic, setRenameTopic] = useState<Topic | null>(null);
  const [renamingName, setRenamingName] = useState('');

  const handleAddTopic = async () => {
    if (newTopicName.trim()) {
      await addTopic(newTopicName.trim());
      setNewTopicName('');
      setIsTopicDialogOpen(false);
    }
  };

  const handleRenameTopic = async () => {
    if (renameTopic && renamingName.trim()) {
      await updateTopic(renameTopic.id, renamingName.trim());
      setRenameTopic(null);
      setRenamingName('');
    }
  };

  const handleSelectTopic = (topicId: string | null) => {
    setMainDestination('topics');
    setActiveTopicId(topicId);
    setActiveNoteId(null);
    if (onTopicSelected) {
      onTopicSelected();
    }
  };

  const handleSelectPlayground = (tab?: 'array' | 'recursion' | 'complexity' | 'scratchpad') => {
    setMainDestination('playground');
    if (tab) {
      setPlaygroundTab(tab);
    }
    if (onTopicSelected) {
      onTopicSelected();
    }
  };

  const handleDeleteClick = (topic: Topic) => {
    if (window.confirm(`Are you sure you want to delete the topic "${topic.name}" and all its notes?`)) {
      deleteTopic(topic.id);
    }
  };

  const handleRenameClick = (topic: Topic) => {
    setRenameTopic(topic);
    setRenamingName(topic.name);
  };

  const filteredTopics = topics.filter((topic) =>
    topic.name.toLowerCase().includes(topicSearch.toLowerCase())
  );

  return (
    <>
      <div className="h-full w-full flex flex-col bg-muted/20 select-none">
        {/* Header Section */}
        <div className="p-3.5 pb-2.5 flex-shrink-0 space-y-2 border-b border-border/70">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {isPlaygroundActive ? 'Playground' : 'Library'}
            </span>
            {/* Show New Topic button in sidebar only when viewing an individual topic/folder, not on All Topics overview or Playground */}
            {!isAllTopicsOpen && !isPlaygroundActive && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 rounded-md text-muted-foreground hover:text-foreground"
                onClick={() => setIsTopicDialogOpen(true)}
                title="Create new topic"
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>

          {/* Context-aware: only show sidebar topic search when viewing a specific topic/note */}
          {!isAllTopicsOpen && !isPlaygroundActive && (
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Filter topics..."
                className="pl-8 h-8 text-xs bg-background/80 border-border/80 rounded-md focus-visible:ring-1 focus-visible:ring-primary/40"
                value={topicSearch}
                onChange={(e) => setTopicSearch(e.target.value)}
              />
            </div>
          )}
        </div>

        {/* Navigation Content */}
        <ScrollArea className="flex-grow min-h-0">
          <div className="p-2 space-y-1">
            {/* All Topics Overview Link */}
            <button
              type="button"
              onClick={() => handleSelectTopic(null)}
              className={cn(
                "w-full flex items-center justify-between h-9 px-3 rounded-lg text-xs font-medium transition-all text-left outline-none",
                isAllTopicsOpen
                  ? "bg-primary/10 text-primary font-semibold"
                  : "text-foreground/80 hover:bg-accent/60 hover:text-foreground"
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <LayoutGrid className={cn(
                  "h-3.5 w-3.5 shrink-0",
                  isAllTopicsOpen ? "text-primary" : "text-muted-foreground"
                )} />
                <span className="truncate">All Topics</span>
              </div>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0 ml-1">
                {topics.length}
              </span>
            </button>

            {/* Interactive Playground Destination */}
            <button
              type="button"
              onClick={() => handleSelectPlayground()}
              className={cn(
                "w-full flex items-center justify-between h-9 px-3 rounded-lg text-xs font-medium transition-all text-left outline-none",
                isPlaygroundActive
                  ? "bg-primary/10 text-primary font-semibold"
                  : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Compass className={cn(
                  "h-3.5 w-3.5 shrink-0",
                  isPlaygroundActive ? "text-primary" : "text-muted-foreground"
                )} />
                <span className="truncate">Playground</span>
              </div>
            </button>

            {/* In Playground Mode: Show sub-tools cleanly */}
            {isPlaygroundActive && (
              <div className="pl-3 py-1 space-y-0.5 border-l border-border/60 ml-3 my-1">
                <button
                  type="button"
                  onClick={() => handleSelectPlayground('array')}
                  className={cn(
                    "w-full flex items-center gap-2 h-7 px-2 rounded-md text-xs transition-colors text-left",
                    playgroundTab === 'array'
                      ? "bg-primary/15 text-primary font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  <SlidersHorizontal className="h-3 w-3 shrink-0" />
                  <span className="truncate">Code Visualizer</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectPlayground('recursion')}
                  className={cn(
                    "w-full flex items-center gap-2 h-7 px-2 rounded-md text-xs transition-colors text-left",
                    playgroundTab === 'recursion'
                      ? "bg-primary/15 text-primary font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  <Share2 className="h-3 w-3 shrink-0" />
                  <span className="truncate">Drawing Board</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectPlayground('leaderboard')}
                  className={cn(
                    "w-full flex items-center gap-2 h-7 px-2 rounded-md text-xs transition-colors text-left",
                    playgroundTab === 'leaderboard'
                      ? "bg-primary/15 text-primary font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  <Trophy className="h-3 w-3 shrink-0 text-amber-500" />
                  <span className="truncate">Leaderboard</span>
                </button>
              </div>
            )}

            {/* Only show the full individual topic list in sidebar when inside a specific topic/note (eliminates duplicate list) */}
            {!isAllTopicsOpen && !isPlaygroundActive && (
              <>
                <Separator className="my-1.5 bg-border/60" />

                {topicsLoading ? (
                  <div className="space-y-1.5 px-1 py-1">
                    <Skeleton className="h-7 w-full rounded-md" />
                    <Skeleton className="h-7 w-full rounded-md" />
                    <Skeleton className="h-7 w-full rounded-md" />
                  </div>
                ) : (
                  <ul className="space-y-0.5">
                    {filteredTopics.map((topic) => {
                      const isActive = activeTopicId === topic.id;
                      const topicItemCount = isActive ? notes.length : undefined;

                      return (
                        <li
                          key={topic.id}
                          className={cn(
                            "group relative flex items-center rounded-lg transition-all text-xs",
                            isActive
                              ? "bg-primary/10 text-primary font-medium"
                              : "text-foreground/80 hover:bg-accent/60 hover:text-foreground"
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectTopic(topic.id)}
                            className="flex-grow flex items-center gap-2.5 h-9 px-3 min-w-0 text-left outline-none focus-visible:ring-1 focus-visible:ring-primary rounded-md"
                            title={topic.name}
                          >
                            {isActive ? (
                              <FolderOpen className="h-4 w-4 shrink-0 text-primary" />
                            ) : (
                              <Folder className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-foreground transition-colors" />
                            )}
                            <span className="truncate flex-grow">{topic.name}</span>
                            {topicItemCount !== undefined && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-primary/15 text-primary shrink-0 ml-1">
                                {topicItemCount}
                              </span>
                            )}
                          </button>

                          {/* Topic Menu Actions */}
                          <div className="shrink-0 flex items-center pr-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6 rounded text-muted-foreground hover:text-foreground"
                                  title="Topic options"
                                >
                                  <MoreHorizontal className="h-3.5 w-3.5" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-36 rounded-lg text-xs p-1">
                                <DropdownMenuItem
                                  onClick={() => handleRenameClick(topic)}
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
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Dialog for adding new topic */}
      <Dialog open={isTopicDialogOpen} onOpenChange={setIsTopicDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Topic</DialogTitle>
            <DialogDescription>
              Enter a name for your new study topic.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Label htmlFor="topic-name" className="text-xs">Topic Name</Label>
            <Input
              id="topic-name"
              placeholder="e.g. Dynamic Programming"
              value={newTopicName}
              onChange={(e) => setNewTopicName(e.target.value)}
              className="mt-1.5"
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
              Update the name for &ldquo;{renameTopic?.name}&rdquo;.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Label htmlFor="rename-topic" className="text-xs">Topic Name</Label>
            <Input
              id="rename-topic"
              value={renamingName}
              onChange={(e) => setRenamingName(e.target.value)}
              className="mt-1.5"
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
    </>
  );
}

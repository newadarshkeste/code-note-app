'use client';

import React, { useState, useMemo } from 'react';
import { useNotes } from '@/context/NotesContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from '@/components/ui/label';
import { 
  FileText, 
  Search, 
  Trash2, 
  Pencil, 
  Type, 
  Code2, 
  GripVertical, 
  ChevronRight, 
  ChevronDown, 
  Folder, 
  Plus, 
  MoreHorizontal,
  FileCode2,
  FolderPlus
} from 'lucide-react';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';
import { Note } from '@/lib/types';
import { Skeleton } from './ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './ui/collapsible';
import { useToast } from '@/hooks/use-toast';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

function NoteRowActions({
  note,
  onRename,
  onAddChild,
  onDelete,
}: {
  note: Note;
  onRename: (note: Note) => void;
  onAddChild: (noteId: string) => void;
  onDelete: (noteId: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 rounded text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity"
          onClick={(e) => e.stopPropagation()}
          title="Note options"
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36 rounded-lg text-xs p-1">
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            setTimeout(() => onRename(note), 0);
          }}
          className="gap-2 cursor-pointer py-1.5"
        >
          <Pencil className="h-3.5 w-3.5" />
          <span>Rename</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            setTimeout(() => onAddChild(note.id), 0);
          }}
          className="gap-2 cursor-pointer py-1.5"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add sub-item</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            if (window.confirm(`Delete "${note.title}" and all its sub-notes?`)) {
              onDelete(note.id);
            }
          }}
          className="gap-2 text-destructive focus:text-destructive cursor-pointer py-1.5"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Delete</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SortableNoteItem({
  note,
  onNoteSelect,
  onAddInside,
  onRename,
  onDelete,
  activeId,
  overId,
  depth = 0,
}: {
  note: Note;
  onNoteSelect: (id: string) => void;
  onAddInside: (parentId: string) => void;
  onRename: (note: Note) => void;
  onDelete: (noteId: string) => void;
  activeId: string | null;
  overId: string | null;
  depth?: number;
}) {
  const { activeNoteId, getSubNotes, notes } = useNotes();
  const [isExpanded, setIsExpanded] = useState(true);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: note.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const subNotes = useMemo(() => getSubNotes(note.id), [getSubNotes, note.id, notes]);
  const hasSubNotes = subNotes.length > 0;
  const isSelected = activeNoteId === note.id;

  const getNoteIcon = (noteType: Note['type']) => {
    switch (noteType) {
      case 'code':
        return <Code2 className="h-3.5 w-3.5 shrink-0 text-blue-500" />;
      case 'text':
        return <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />;
      case 'folder':
        return <Folder className="h-3.5 w-3.5 shrink-0 text-amber-500 fill-amber-500/20" />;
      default:
        return <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />;
    }
  };

  const isOverContainer = note.type !== 'folder' && overId === note.id && activeId !== note.id;

  return (
    <Collapsible open={isExpanded} onOpenChange={setIsExpanded} className="w-full">
      <div
        ref={setNodeRef}
        style={style}
        className={cn(
          "group relative flex items-center w-full my-0.5 rounded-md transition-colors text-xs select-none pr-1",
          isSelected
            ? "bg-primary/10 text-primary font-medium"
            : "text-foreground/80 hover:bg-accent/60 hover:text-foreground",
          isOverContainer && "ring-1 ring-primary bg-primary/10"
        )}
      >
        {/* Subtle hover-only drag affordance */}
        <div
          {...attributes}
          {...listeners}
          className="cursor-grab p-1 text-muted-foreground/30 hover:text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
          title="Drag to reorder"
        >
          <GripVertical className="h-3 w-3" />
        </div>

        {/* Tree expand / collapse chevron */}
        {hasSubNotes ? (
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="h-6 w-5 flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            </button>
          </CollapsibleTrigger>
        ) : (
          <div className="w-5 shrink-0" />
        )}

        {/* Note Item Click Target */}
        <button
          type="button"
          onClick={() => onNoteSelect(note.id)}
          className="flex-grow flex items-center gap-2 h-7.5 py-1 px-1 min-w-0 text-left outline-none focus-visible:ring-1 focus-visible:ring-primary rounded-md"
          title={note.title}
        >
          {getNoteIcon(note.type)}
          <span className="truncate flex-grow">{note.title}</span>
          {note.type === 'code' && note.language && (
            <span className="text-[10px] text-muted-foreground font-mono px-1 py-0.2 rounded bg-muted/50 hidden group-hover:hidden sm:inline shrink-0">
              {note.language}
            </span>
          )}
        </button>

        {/* Quick Row Actions Menu */}
        <div className="shrink-0 flex items-center ml-auto" onPointerDown={(e) => e.stopPropagation()}>
          <NoteRowActions
            note={note}
            onRename={onRename}
            onAddChild={onAddInside}
            onDelete={onDelete}
          />
        </div>
      </div>

      <CollapsibleContent>
        {hasSubNotes && (
          <div className="pl-4 border-l border-border/50 ml-3.5 my-0.5 space-y-0.5">
            <SortableContext items={subNotes.map((n) => n.id)} strategy={verticalListSortingStrategy}>
              {subNotes.map((subNote) => (
                <SortableNoteItem
                  key={subNote.id}
                  note={subNote}
                  onNoteSelect={onNoteSelect}
                  onAddInside={onAddInside}
                  onRename={onRename}
                  onDelete={onDelete}
                  activeId={activeId}
                  overId={overId}
                  depth={depth + 1}
                />
              ))}
            </SortableContext>
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

export function NoteList() {
  const {
    activeTopic,
    notes,
    notesLoading,
    addNote,
    updateNote,
    deleteNote,
    isDirty,
    setIsDirty,
    activeNoteId,
    setActiveNoteId,
    saveActiveNote,
    handleNoteDrop,
    getSubNotes,
  } = useNotes();
  const { toast } = useToast();

  const [isNoteDialogOpen, setIsNoteDialogOpen] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteType, setNewNoteType] = useState<'code' | 'text' | 'folder'>('code');
  const [allowedNoteTypes, setAllowedNoteTypes] = useState<Array<'code' | 'text' | 'folder'>>(['code', 'text', 'folder']);
  const [newNoteLanguage, setNewNoteLanguage] = useState('javascript');
  const [noteSearch, setNoteSearch] = useState('');
  const [newNoteParentId, setNewNoteParentId] = useState<string | null>(null);
  const [pendingNoteId, setPendingNoteId] = useState<string | null>(null);
  const [isUnsavedDialogOpen, setIsUnsavedDialogOpen] = useState(false);
  const [renameNote, setRenameNote] = useState<Note | null>(null);
  const [renamingNoteTitle, setRenamingNoteTitle] = useState('');
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleNoteSelection = (noteId: string) => {
    if (activeNoteId === noteId) return;

    if (isDirty) {
      setPendingNoteId(noteId);
      setIsUnsavedDialogOpen(true);
    } else {
      setActiveNoteId(noteId);
    }
  };

  const handleSaveAndSwitch = async () => {
    await saveActiveNote();
    if (pendingNoteId) {
      setActiveNoteId(pendingNoteId);
    }
    setPendingNoteId(null);
    setIsUnsavedDialogOpen(false);
  };

  const handleDiscardAndSwitch = () => {
    setIsDirty(false);
    if (pendingNoteId) {
      setActiveNoteId(pendingNoteId);
    }
    setPendingNoteId(null);
    setIsUnsavedDialogOpen(false);
  };

  const handleCancelSwitch = () => {
    setPendingNoteId(null);
    setIsUnsavedDialogOpen(false);
  };

  const handleCreateNote = async () => {
    if (!newNoteTitle.trim() || !activeTopic) return;

    try {
      await addNote({
        title: newNoteTitle.trim(),
        type: newNoteType,
        language: newNoteType === 'code' ? newNoteLanguage : undefined,
        parentId: newNoteParentId,
      });

      setNewNoteTitle('');
      setNewNoteType('code');
      setNewNoteParentId(null);
      setIsNoteDialogOpen(false);
      setTimeout(() => {
        document.body.style.pointerEvents = '';
      }, 50);
      toast({
        title: "Note created",
        description: `"${newNoteTitle}" has been added.`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Creation failed",
        description: "Could not create note. Please try again.",
      });
    }
  };

  const handleAddItemClick = () => {
    setNewNoteParentId(null);
    setAllowedNoteTypes(['code', 'text', 'folder']);
    setNewNoteType('code');
    setIsNoteDialogOpen(true);
  };

  const handleAddInside = (parentId: string) => {
    setNewNoteParentId(parentId);
    setAllowedNoteTypes(['code', 'text', 'folder']);
    setNewNoteType('code');
    setIsNoteDialogOpen(true);
  };

  const handleOpenRenameDialog = (note: Note) => {
    setRenameNote(note);
    setRenamingNoteTitle(note.title);
  };

  const handleRenameNote = async () => {
    if (renameNote && renamingNoteTitle.trim()) {
      await updateNote(renameNote.id, { title: renamingNoteTitle.trim() });
      setRenameNote(null);
      setRenamingNoteTitle('');
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(event.active.id as string);
  };

  const handleDragOver = (event: DragOverEvent) => {
    setOverId(event.over ? (event.over.id as string) : null);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragId(null);
    setOverId(null);

    if (over && active.id !== over.id) {
      await handleNoteDrop(active.id as string, over.id as string);
    }
  };

  const displayedNotes = useMemo(() => {
    const lowerCaseSearch = noteSearch.toLowerCase();
    if (!noteSearch) {
      return getSubNotes(null);
    }
    return notes.filter((note) => note.title.toLowerCase().includes(lowerCaseSearch));
  }, [notes, noteSearch, getSubNotes]);

  if (!activeTopic) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center text-center p-6 bg-muted/10 select-none">
        <Folder className="h-8 w-8 text-muted-foreground/30 mb-2 stroke-1" />
        <p className="text-xs text-muted-foreground">Select a topic from the left panel to browse notes.</p>
      </div>
    );
  }

  return (
    <>
      <div className="h-full w-full flex flex-col bg-muted/10 select-none">
        {/* Topic Header & Search */}
        <header className="flex-shrink-0 p-3 pb-2 flex flex-col gap-2 border-b border-border/70">
          <div className="flex items-center justify-between min-w-0">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate" title={activeTopic.name}>
              {activeTopic.name}
            </h2>
            <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0 ml-2">
              {notes.length}
            </span>
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search in topic..."
              className="pl-8 h-8 text-xs bg-background/80 border-border/80 rounded-md focus-visible:ring-1 focus-visible:ring-primary/40"
              value={noteSearch}
              onChange={(e) => setNoteSearch(e.target.value)}
            />
          </div>
        </header>

        {/* Tree & Notes List */}
        <ScrollArea className="flex-grow min-h-0">
          <div className="p-2 space-y-0.5">
            {notesLoading ? (
              <div className="space-y-1.5 px-1 py-1">
                <Skeleton className="h-7 w-full rounded-md" />
                <Skeleton className="h-7 w-full rounded-md" />
                <Skeleton className="h-7 w-full rounded-md" />
              </div>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onDragOver={handleDragOver}
              >
                <SortableContext items={notes.map((n) => n.id)} strategy={verticalListSortingStrategy}>
                  {displayedNotes.map((note) => (
                    <SortableNoteItem
                      key={note.id}
                      note={note}
                      onNoteSelect={handleNoteSelection}
                      onAddInside={handleAddInside}
                      onRename={handleOpenRenameDialog}
                      onDelete={deleteNote}
                      activeId={activeDragId}
                      overId={overId}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            )}

            {notes.length === 0 && !notesLoading && (
              <div className="py-8 px-3 text-center space-y-2">
                <FileText className="h-8 w-8 mx-auto text-muted-foreground/30 stroke-1" />
                <p className="text-xs text-muted-foreground">No notes in this topic yet</p>
                <p className="text-[11px] text-muted-foreground/80">Click &ldquo;New note&rdquo; below to create your first page.</p>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Add Note Footer Action */}
        <div className="p-2.5 border-t border-border/70 flex-shrink-0 bg-background/50">
          <Button
            size="sm"
            className="w-full justify-center gap-1.5 h-8 text-xs font-medium rounded-md shadow-xs"
            onClick={handleAddItemClick}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New note</span>
          </Button>
        </div>
      </div>

      {/* Unsaved Changes Warning Dialog */}
      <AlertDialog open={isUnsavedDialogOpen} onOpenChange={setIsUnsavedDialogOpen}>
        <AlertDialogContent className="sm:max-w-[400px] rounded-xl border-border bg-card">
          <AlertDialogHeader className="text-left space-y-1">
            <AlertDialogTitle className="text-base font-semibold tracking-tight">Unsaved Changes</AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              You have modifications in the current note that haven&apos;t been saved yet.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" size="sm" onClick={handleCancelSwitch} className="rounded-lg text-xs">
              Cancel
            </Button>
            <Button variant="ghost" size="sm" onClick={handleDiscardAndSwitch} className="rounded-lg text-xs text-destructive hover:text-destructive">
              Discard
            </Button>
            <Button size="sm" onClick={handleSaveAndSwitch} className="rounded-lg text-xs font-medium">
              Save & Switch
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* New Note / Folder Dialog */}
      <Dialog
        open={isNoteDialogOpen}
        onOpenChange={(open) => {
          setIsNoteDialogOpen(open);
          if (!open) {
            setTimeout(() => {
              document.body.style.pointerEvents = '';
            }, 50);
          }
        }}
      >
        <DialogContent className="sm:max-w-[420px] rounded-xl border-border bg-card">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-base font-semibold tracking-tight">
              {newNoteParentId ? 'Add Item Inside Folder' : 'New Note'}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {newNoteParentId
                ? 'Creating a nested sub-item inside the selected folder.'
                : `Adding to topic "${activeTopic.name}".`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="new-note-title" className="text-xs font-medium text-foreground">
                Title
              </Label>
              <Input
                id="new-note-title"
                placeholder="e.g. Quick Sort, Database Schema, Lecture Notes"
                value={newNoteTitle}
                onChange={(e) => setNewNoteTitle(e.target.value)}
                className="h-9 text-xs rounded-lg bg-background border-border"
                autoFocus
                onKeyDown={(e) => e.key === 'Enter' && handleCreateNote()}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">Type</Label>
              <RadioGroup
                value={newNoteType}
                onValueChange={(val: 'code' | 'text' | 'folder') => setNewNoteType(val)}
                className="grid grid-cols-3 gap-2"
              >
                {allowedNoteTypes.includes('code') && (
                  <Label
                    htmlFor="type-code"
                    className={cn(
                      "flex flex-col items-center justify-center p-2.5 rounded-lg border border-border cursor-pointer transition-all text-xs gap-1.5",
                      newNoteType === 'code' ? 'border-primary bg-primary/10 text-primary font-medium' : 'hover:bg-accent/60'
                    )}
                  >
                    <RadioGroupItem value="code" id="type-code" className="sr-only" />
                    <Code2 className="h-4 w-4" />
                    <span>Code</span>
                  </Label>
                )}
                {allowedNoteTypes.includes('text') && (
                  <Label
                    htmlFor="type-text"
                    className={cn(
                      "flex flex-col items-center justify-center p-2.5 rounded-lg border border-border cursor-pointer transition-all text-xs gap-1.5",
                      newNoteType === 'text' ? 'border-primary bg-primary/10 text-primary font-medium' : 'hover:bg-accent/60'
                    )}
                  >
                    <RadioGroupItem value="text" id="type-text" className="sr-only" />
                    <Type className="h-4 w-4" />
                    <span>Rich Text</span>
                  </Label>
                )}
                {allowedNoteTypes.includes('folder') && (
                  <Label
                    htmlFor="type-folder"
                    className={cn(
                      "flex flex-col items-center justify-center p-2.5 rounded-lg border border-border cursor-pointer transition-all text-xs gap-1.5",
                      newNoteType === 'folder' ? 'border-primary bg-primary/10 text-primary font-medium' : 'hover:bg-accent/60'
                    )}
                  >
                    <RadioGroupItem value="folder" id="type-folder" className="sr-only" />
                    <Folder className="h-4 w-4" />
                    <span>Folder</span>
                  </Label>
                )}
              </RadioGroup>
            </div>

            {newNoteType === 'code' && (
              <div className="space-y-1.5">
                <Label htmlFor="note-lang" className="text-xs font-medium text-foreground">
                  Language
                </Label>
                <Select value={newNoteLanguage} onValueChange={setNewNoteLanguage}>
                  <SelectTrigger id="note-lang" className="h-9 text-xs rounded-lg bg-background border-border">
                    <SelectValue placeholder="Select language" />
                  </SelectTrigger>
                  <SelectContent className="text-xs">
                    <SelectItem value="javascript">JavaScript</SelectItem>
                    <SelectItem value="typescript">TypeScript</SelectItem>
                    <SelectItem value="python">Python</SelectItem>
                    <SelectItem value="java">Java</SelectItem>
                    <SelectItem value="cpp">C++</SelectItem>
                    <SelectItem value="csharp">C#</SelectItem>
                    <SelectItem value="go">Go</SelectItem>
                    <SelectItem value="rust">Rust</SelectItem>
                    <SelectItem value="sql">SQL</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <DialogClose asChild>
              <Button type="button" variant="outline" size="sm" className="rounded-lg text-xs">
                Cancel
              </Button>
            </DialogClose>
            <Button
              onClick={handleCreateNote}
              size="sm"
              disabled={!newNoteTitle.trim()}
              className="rounded-lg text-xs font-medium"
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rename Note Dialog */}
      <Dialog
        open={!!renameNote}
        onOpenChange={(open) => {
          if (!open) setRenameNote(null);
        }}
      >
        <DialogContent className="sm:max-w-[380px] rounded-xl border-border bg-card">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-base font-semibold tracking-tight">Rename Item</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Enter a new name for &ldquo;{renameNote?.title}&rdquo;.
            </DialogDescription>
          </DialogHeader>
          <div className="py-3">
            <Label htmlFor="rename-note-title" className="text-xs font-medium text-foreground">
              Title
            </Label>
            <Input
              id="rename-note-title"
              value={renamingNoteTitle}
              onChange={(e) => setRenamingNoteTitle(e.target.value)}
              className="mt-1.5 h-9 text-xs rounded-lg bg-background border-border"
              onKeyDown={(e) => e.key === 'Enter' && handleRenameNote()}
              autoFocus
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRenameNote(null)}
                className="rounded-lg text-xs"
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              onClick={handleRenameNote}
              size="sm"
              disabled={!renamingNoteTitle.trim()}
              className="rounded-lg text-xs font-medium"
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

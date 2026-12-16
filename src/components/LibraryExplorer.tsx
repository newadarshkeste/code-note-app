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
  LayoutGrid,
  List as ListIcon,
  Network,
  CornerLeftUp,
  ArrowRight,
  ChevronsDown,
  ChevronsUp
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

// -------------------------------------------------------------------------------------
// 1. Refined Tree View Item (Indentation Guide Rails, No Heavy Card Outlines)
// -------------------------------------------------------------------------------------
function TreeCanvasItem({
  note,
  onOpenNote,
  onOpenFolder,
  onAddInside,
  onRename,
  onDelete,
  activeId,
  overId,
  depth = 0,
  forceExpandAll,
}: {
  note: Note;
  onOpenNote: (id: string) => void;
  onOpenFolder: (id: string) => void;
  onAddInside: (parentId: string) => void;
  onRename: (note: Note) => void;
  onDelete: (noteId: string) => void;
  activeId: string | null;
  overId: string | null;
  depth?: number;
  forceExpandAll: boolean | null;
}) {
  const { getSubNotes, notes } = useNotes();
  const [isExpanded, setIsExpanded] = useState(true);

  React.useEffect(() => {
    if (forceExpandAll !== null) {
      setIsExpanded(forceExpandAll);
    }
  }, [forceExpandAll]);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: note.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  };

  const subNotes = useMemo(() => getSubNotes(note.id), [getSubNotes, note.id, notes]);
  const hasSubNotes = subNotes.length > 0;
  const isOver = overId === note.id && activeId !== note.id;

  const handleClick = () => {
    if (note.type === 'folder') {
      onOpenFolder(note.id);
    } else {
      onOpenNote(note.id);
    }
  };

  return (
    <Collapsible open={isExpanded} onOpenChange={setIsExpanded} className="w-full">
      <div
        ref={setNodeRef}
        style={style}
        className={cn(
          "group relative flex items-center gap-2 py-1.5 px-2 rounded-lg hover:bg-accent/50 transition-colors text-xs select-none",
          isOver && "ring-1 ring-primary bg-primary/10",
          note.type === 'folder' && "font-medium"
        )}
      >
        {/* Subtle drag handle on hover */}
        <div
          {...attributes}
          {...listeners}
          className="cursor-grab p-0.5 text-muted-foreground/30 hover:text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
          title="Drag to organize"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </div>

        {hasSubNotes ? (
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="h-5 w-5 flex items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground shrink-0 transition-colors"
              onClick={(e) => e.stopPropagation()}
            >
              {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            </button>
          </CollapsibleTrigger>
        ) : (
          <div className="w-5 shrink-0" />
        )}

        <button
          type="button"
          onClick={handleClick}
          className="flex-grow flex items-center gap-2 min-w-0 text-left outline-none focus-visible:ring-1 focus-visible:ring-primary rounded"
        >
          {note.type === 'folder' ? (
            <Folder className="h-4 w-4 text-amber-500 fill-amber-500/20 shrink-0" />
          ) : note.type === 'code' ? (
            <Code2 className="h-4 w-4 text-blue-500 shrink-0" />
          ) : (
            <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
          )}

          <span className="text-sm text-foreground break-words flex-grow">
            {note.title}
          </span>

          {hasSubNotes && (
            <span className="text-[10px] text-muted-foreground px-1.5 py-0.2 rounded-full bg-muted shrink-0">
              {subNotes.length}
            </span>
          )}

          {note.type === 'code' && note.language && (
            <span className="text-[10px] font-mono text-muted-foreground px-1.5 py-0.2 rounded bg-muted/60 shrink-0">
              {note.language}
            </span>
          )}
        </button>

        <div className="shrink-0 flex items-center ml-auto">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 rounded text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40 rounded-lg text-xs p-1">
              <DropdownMenuItem onClick={() => onRename(note)} className="gap-2 cursor-pointer py-1.5">
                <Pencil className="h-3.5 w-3.5" />
                <span>Rename</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onAddInside(note.id)} className="gap-2 cursor-pointer py-1.5">
                <Plus className="h-3.5 w-3.5" />
                <span>Add sub-item</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  if (window.confirm(`Delete "${note.title}" and its sub-items?`)) {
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
        </div>
      </div>

      <CollapsibleContent>
        {hasSubNotes && (
          <div className="pl-4 border-l border-border/60 ml-4 my-0.5 space-y-0.5">
            <SortableContext items={subNotes.map((n) => n.id)} strategy={verticalListSortingStrategy}>
              {subNotes.map((sub) => (
                <TreeCanvasItem
                  key={sub.id}
                  note={sub}
                  onOpenNote={onOpenNote}
                  onOpenFolder={onOpenFolder}
                  onAddInside={onAddInside}
                  onRename={onRename}
                  onDelete={onDelete}
                  activeId={activeId}
                  overId={overId}
                  depth={depth + 1}
                  forceExpandAll={forceExpandAll}
                />
              ))}
            </SortableContext>
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

// -------------------------------------------------------------------------------------
// 2. Note Row Component (Shared for Grid & Genuine List Views)
// -------------------------------------------------------------------------------------
function NoteRow({
  note,
  onOpenNote,
  onOpenFolder,
  onAddInside,
  onRename,
  onDelete,
  activeId,
  overId,
  isSingleLine = false,
}: {
  note: Note;
  onOpenNote: (id: string) => void;
  onOpenFolder: (id: string) => void;
  onAddInside: (parentId: string) => void;
  onRename: (note: Note) => void;
  onDelete: (noteId: string) => void;
  activeId: string | null;
  overId: string | null;
  isSingleLine?: boolean;
}) {
  const { getSubNotes, notes } = useNotes();
  const subNotes = useMemo(() => getSubNotes(note.id), [getSubNotes, note.id, notes]);
  const hasSubNotes = subNotes.length > 0;
  const [isExpanded, setIsExpanded] = useState(false);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: note.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  };

  const isOver = overId === note.id && activeId !== note.id;

  const handleClick = () => {
    if (note.type === 'folder') {
      onOpenFolder(note.id);
    } else {
      onOpenNote(note.id);
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group relative rounded-xl border border-border/70 bg-card hover:border-primary/40 transition-all shadow-2xs overflow-hidden",
        isOver && "ring-2 ring-primary border-primary bg-primary/5"
      )}
    >
      <div className="flex items-center justify-between p-3 gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-grow">
          <div
            {...attributes}
            {...listeners}
            className="cursor-grab p-1 text-muted-foreground/30 hover:text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
            title="Drag to organize"
          >
            <GripVertical className="h-4 w-4" />
          </div>

          <button
            type="button"
            onClick={handleClick}
            className="flex items-center gap-3 min-w-0 text-left outline-none flex-grow"
          >
            <div className={cn(
              "h-8 w-8 rounded-lg flex items-center justify-center shrink-0 border",
              note.type === 'folder'
                ? "bg-amber-500/10 border-amber-500/20 text-amber-500"
                : note.type === 'code'
                ? "bg-blue-500/10 border-blue-500/20 text-blue-500"
                : "bg-muted border-border text-muted-foreground"
            )}>
              {note.type === 'folder' ? (
                <Folder className="h-4 w-4 fill-amber-500/20" />
              ) : note.type === 'code' ? (
                <Code2 className="h-4 w-4" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
            </div>

            <div className="min-w-0 flex-grow">
              <h4 className="text-sm font-medium text-foreground hover:text-primary transition-colors break-words leading-snug">
                {note.title}
              </h4>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[11px] text-muted-foreground capitalize">
                  {note.type === 'folder' ? 'Folder' : note.type === 'code' ? 'Code note' : 'Document'}
                </span>
                {note.type === 'code' && note.language && (
                  <>
                    <span className="text-muted-foreground/40 text-[10px]">•</span>
                    <span className="text-[11px] font-mono text-muted-foreground">
                      {note.language}
                    </span>
                  </>
                )}
                {hasSubNotes && (
                  <>
                    <span className="text-muted-foreground/40 text-[10px]">•</span>
                    <span className="text-[11px] font-medium text-primary">
                      {subNotes.length} attached document{subNotes.length > 1 ? 's' : ''}
                    </span>
                  </>
                )}
              </div>
            </div>
          </button>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 shrink-0 ml-3">
          {hasSubNotes && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsExpanded((prev) => !prev)}
              className="h-7.5 px-2 text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 rounded-lg"
            >
              <span className="hidden md:inline">{isExpanded ? 'Hide' : 'View'} attached</span>
              {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={handleClick}
            className="h-7.5 px-2.5 text-xs text-muted-foreground hover:text-foreground hidden sm:inline-flex items-center gap-1 rounded-lg"
          >
            <span>{note.type === 'folder' ? 'Open folder' : 'Open'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7.5 w-7.5 rounded-md text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40 rounded-lg text-xs p-1">
              <DropdownMenuItem onClick={() => onRename(note)} className="gap-2 cursor-pointer py-1.5">
                <Pencil className="h-3.5 w-3.5" />
                <span>Rename</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onAddInside(note.id)} className="gap-2 cursor-pointer py-1.5">
                <Plus className="h-3.5 w-3.5" />
                <span>Add sub-item</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  if (window.confirm(`Delete "${note.title}"?`)) {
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
        </div>
      </div>

      {/* Nested Sub-Items (File-Manager Branch Style) */}
      {hasSubNotes && isExpanded && (
        <div className="bg-muted/20 border-t border-border/50 px-4 py-2 pl-9 space-y-1">
          {subNotes.map((sub) => (
            <div
              key={sub.id}
              onClick={() => onOpenNote(sub.id)}
              className="group/sub flex items-center justify-between py-1.5 px-2.5 rounded-lg hover:bg-card border border-transparent hover:border-border/70 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0 flex-grow">
                <span className="text-muted-foreground/60 font-mono text-xs select-none shrink-0">
                  ↳
                </span>
                {sub.type === 'code' ? (
                  <Code2 className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                ) : sub.type === 'folder' ? (
                  <Folder className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                ) : (
                  <FileText className="h-3.5 w-3.5 text-muted-foreground group-hover/sub:text-primary transition-colors shrink-0" />
                )}
                <span className="text-xs font-medium text-foreground group-hover/sub:text-primary transition-colors break-words">
                  {sub.title}
                </span>
                {sub.type === 'code' && sub.language && (
                  <span className="text-[10px] font-mono text-muted-foreground px-1.5 py-0.2 rounded bg-muted/60 shrink-0">
                    {sub.language}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0 ml-2">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm(`Delete "${sub.title}"?`)) {
                      onDelete(sub.id);
                    }
                  }}
                  className="h-6 w-6 opacity-0 group-hover/sub:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
                  title={`Delete ${sub.title}`}
                  aria-label={`Delete ${sub.title}`}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
                <ArrowRight className="h-3 w-3 text-muted-foreground/50 group-hover/sub:text-primary group-hover/sub:translate-x-0.5 transition-all" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------------------------------
// 3. Main Library Explorer
// -------------------------------------------------------------------------------------
interface LibraryExplorerProps {
  currentFolderId: string | null;
  onNavigateFolder: (folderId: string | null) => void;
  onOpenNote: (noteId: string) => void;
}

export function LibraryExplorer({
  currentFolderId,
  onNavigateFolder,
  onOpenNote,
}: LibraryExplorerProps) {
  const {
    activeTopic,
    setActiveTopicId,
    notes,
    notesLoading,
    addNote,
    updateNote,
    deleteNote,
    handleNoteDrop,
    getSubNotes,
  } = useNotes();
  const { toast } = useToast();

  // View modes: 'grid' (folder cards + note rows), 'list' (clean single-column list for all items), 'tree' (canvas hierarchy)
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'tree'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [forceExpandAll, setForceExpandAll] = useState<boolean | null>(null);

  const [isNoteDialogOpen, setIsNoteDialogOpen] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteType, setNewNoteType] = useState<'code' | 'text' | 'folder'>('code');
  const [newNoteLanguage, setNewNoteLanguage] = useState('javascript');
  const [newNoteParentId, setNewNoteParentId] = useState<string | null>(null);

  const [renameNote, setRenameNote] = useState<Note | null>(null);
  const [renamingNoteTitle, setRenamingNoteTitle] = useState('');

  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Compute full interactive breadcrumb trail
  const breadcrumbTrail = useMemo(() => {
    if (!currentFolderId) return [];
    const trail: Note[] = [];
    let curr = notes.find((n) => n.id === currentFolderId);
    while (curr) {
      trail.unshift(curr);
      curr = curr.parentId ? notes.find((n) => n.id === curr!.parentId) : undefined;
    }
    return trail;
  }, [currentFolderId, notes]);

  // Current scope items: if searching, filter topic items; else get direct children of current folder/topic
  const currentScopeItems = useMemo(() => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return notes.filter((n) => n.title.toLowerCase().includes(q));
    }
    return getSubNotes(currentFolderId);
  }, [notes, searchQuery, currentFolderId, getSubNotes]);

  // Direct counts in the current topic or folder
  const foldersInScope = useMemo(
    () => currentScopeItems.filter((item) => item.type === 'folder'),
    [currentScopeItems]
  );
  const notesInScope = useMemo(
    () => currentScopeItems.filter((item) => item.type !== 'folder'),
    [currentScopeItems]
  );

  // Accurate nested count helper
  const getSubItemCounts = (folderId: string) => {
    const subItems = notes.filter((n) => n.parentId === folderId);
    const subFolders = subItems.filter((n) => n.type === 'folder').length;
    const subNotes = subItems.filter((n) => n.type !== 'folder').length;
    return { subFolders, subNotes, total: subItems.length };
  };

  const handleCreateNote = async () => {
    if (!newNoteTitle.trim() || !activeTopic) return;

    const title = newNoteTitle.trim();
    const type = newNoteType;
    const language = newNoteType === 'code' ? newNoteLanguage : undefined;
    const parentId = newNoteParentId ?? currentFolderId;

    // Close dialog first so Radix UI cleans up body pointer-events before LibraryExplorer unmounts
    setNewNoteTitle('');
    setNewNoteType('code');
    setNewNoteParentId(null);
    setIsNoteDialogOpen(false);
    document.body.style.pointerEvents = '';

    try {
      await addNote({
        title,
        type,
        language,
        parentId,
      });

      toast({
        title: "Item created",
        description: `"${title}" has been added.`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Creation failed",
        description: "Could not create item.",
      });
    }
  };

  const handleDragStart = (e: DragStartEvent) => {
    setActiveDragId(e.active.id as string);
  };
  const handleDragOver = (e: DragOverEvent) => {
    setOverId(e.over ? (e.over.id as string) : null);
  };
  const handleDragEnd = async (e: DragEndEvent) => {
    const { active, over } = e;
    setActiveDragId(null);
    setOverId(null);
    if (over && active.id !== over.id) {
      await handleNoteDrop(active.id as string, over.id as string);
    }
  };

  const openRenameModal = (note: Note) => {
    setRenameNote(note);
    setRenamingNoteTitle(note.title);
  };

  const saveRenamedNote = async () => {
    if (renameNote && renamingNoteTitle.trim()) {
      await updateNote(renameNote.id, { title: renamingNoteTitle.trim() });
      setRenameNote(null);
      setRenamingNoteTitle('');
    }
  };

  const handleStepBack = () => {
    if (!currentFolderId || breadcrumbTrail.length <= 1) {
      onNavigateFolder(null);
    } else {
      const parent = breadcrumbTrail[breadcrumbTrail.length - 2];
      onNavigateFolder(parent.id);
    }
  };

  if (!activeTopic) return null;

  return (
    <div className="h-full w-full flex flex-col bg-background/50 overflow-hidden select-none">
      {/* Explorer Top Toolbar */}
      <header className="flex-shrink-0 p-4 sm:p-6 border-b border-border/70 bg-background/95 backdrop-blur-xs space-y-4">
        {/* Navigation Breadcrumbs + View Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <nav className="flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap">
            {currentFolderId && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleStepBack}
                className="h-7 px-2 text-xs rounded-lg text-muted-foreground hover:text-foreground mr-1 gap-1"
                title="Go back one step"
              >
                <CornerLeftUp className="h-3.5 w-3.5" />
                <span>Back</span>
              </Button>
            )}

            <button
              type="button"
              onClick={() => setActiveTopicId(null)}
              className="hover:text-primary font-medium transition-colors px-1 py-0.5 rounded hover:bg-muted/60"
            >
              All Topics
            </button>

            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />

            <button
              type="button"
              onClick={() => onNavigateFolder(null)}
              className={cn(
                "hover:text-primary font-medium transition-colors px-1 py-0.5 rounded hover:bg-muted/60",
                !currentFolderId ? "text-foreground font-semibold" : ""
              )}
            >
              {activeTopic.name}
            </button>

            {breadcrumbTrail.map((crumb, idx) => {
              const isLast = idx === breadcrumbTrail.length - 1;
              return (
                <React.Fragment key={crumb.id}>
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
                  <button
                    type="button"
                    onClick={() => onNavigateFolder(crumb.id)}
                    className={cn(
                      "hover:text-primary transition-colors break-words max-w-[200px] truncate px-1 py-0.5 rounded hover:bg-muted/60",
                      isLast ? "text-foreground font-semibold" : ""
                    )}
                    title={crumb.title}
                  >
                    {crumb.title}
                  </button>
                </React.Fragment>
              );
            })}
          </nav>

          {/* View Controls: Expand All / Collapse All (Tree only) + Grid/List/Tree Switcher + New Note */}
          <div className="flex items-center gap-2 flex-wrap">
            {viewMode === 'tree' && (
              <div className="inline-flex items-center p-0.5 rounded-lg bg-muted/60 border border-border">
                <button
                  type="button"
                  onClick={() => setForceExpandAll(true)}
                  className="px-2 py-1 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-background transition-all flex items-center gap-1"
                  title="Expand All"
                >
                  <ChevronsDown className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Expand All</span>
                </button>
                <button
                  type="button"
                  onClick={() => setForceExpandAll(false)}
                  className="px-2 py-1 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-background transition-all flex items-center gap-1"
                  title="Collapse All"
                >
                  <ChevronsUp className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Collapse All</span>
                </button>
              </div>
            )}

            {/* Grid / List / Tree Switcher */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-muted/60 border border-border">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all",
                  viewMode === 'grid'
                    ? "bg-background text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
                title="Folder Cards & Notes View"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all",
                  viewMode === 'list'
                    ? "bg-background text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
                title="Full-Width List View"
              >
                <ListIcon className="h-3.5 w-3.5" />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('tree')}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all",
                  viewMode === 'tree'
                    ? "bg-background text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
                title="Hierarchical Tree Canvas View"
              >
                <Network className="h-3.5 w-3.5" />
                <span>Tree</span>
              </button>
            </div>

            <Button
              size="sm"
              onClick={() => {
                setNewNoteParentId(currentFolderId);
                setIsNoteDialogOpen(true);
              }}
              className="gap-1.5 h-8 text-xs font-medium rounded-lg shadow-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New note</span>
            </Button>
          </div>
        </div>

        {/* Heading & Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
          <div className="space-y-0.5">
            <h1 className="text-xl sm:text-2xl font-headline font-semibold text-foreground tracking-tight">
              {currentFolderId && breadcrumbTrail.length > 0
                ? breadcrumbTrail[breadcrumbTrail.length - 1].title
                : activeTopic.name}
            </h1>
            <p className="text-xs text-muted-foreground">
              {currentScopeItems.length} direct item{currentScopeItems.length === 1 ? '' : 's'}
              {currentFolderId ? ' in this folder' : ' at topic root'}
              {notes.length > currentScopeItems.length && ` (${notes.length} total across library)`}
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder={`Search in ${currentFolderId && breadcrumbTrail.length > 0 ? breadcrumbTrail[breadcrumbTrail.length - 1].title : activeTopic.name}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-8.5 text-xs bg-card border-border rounded-lg focus-visible:ring-1 focus-visible:ring-primary/40"
            />
          </div>
        </div>
      </header>

      {/* Content Canvas */}
      <ScrollArea className="flex-grow min-h-0">
        <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
          {notesLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </div>
          ) : viewMode === 'tree' ? (
            /* 1. Tree View (Compact rows with guide rails) */
            <div className="space-y-1">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={currentScopeItems.map((n) => n.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {currentScopeItems.map((note) => (
                    <TreeCanvasItem
                      key={note.id}
                      note={note}
                      onOpenNote={onOpenNote}
                      onOpenFolder={(fId) => onNavigateFolder(fId)}
                      onAddInside={(pId) => {
                        setNewNoteParentId(pId);
                        setIsNoteDialogOpen(true);
                      }}
                      onRename={openRenameModal}
                      onDelete={deleteNote}
                      activeId={activeDragId}
                      overId={overId}
                      forceExpandAll={forceExpandAll}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            </div>
          ) : viewMode === 'list' ? (
            /* 2. Genuine Full-Width Single-Column List View for all items */
            <div className="space-y-2.5">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={currentScopeItems.map((n) => n.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-2">
                    {currentScopeItems.map((note) => (
                      <NoteRow
                        key={note.id}
                        note={note}
                        onOpenNote={onOpenNote}
                        onOpenFolder={(fId) => onNavigateFolder(fId)}
                        onAddInside={(pId) => {
                          setNewNoteParentId(pId);
                          setIsNoteDialogOpen(true);
                        }}
                        onRename={openRenameModal}
                        onDelete={deleteNote}
                        activeId={activeDragId}
                        overId={overId}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            </div>
          ) : (
            /* 3. Grid Mode: Folder Cards + Note Rows */
            <div className="space-y-6">
              {/* Folder Cards */}
              {foldersInScope.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Folders ({foldersInScope.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {foldersInScope.map((folder) => {
                      const counts = getSubItemCounts(folder.id);
                      return (
                        <div
                          key={folder.id}
                          onClick={() => onNavigateFolder(folder.id)}
                          className="group flex items-center justify-between p-3.5 rounded-xl border border-border/80 bg-card hover:bg-accent/40 hover:border-primary/40 transition-all cursor-pointer shadow-2xs"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-grow">
                            <div className="h-9 w-9 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                              <Folder className="h-4.5 w-4.5 fill-amber-500/20" />
                            </div>
                            <div className="min-w-0 flex-grow">
                              <h4 className="text-sm font-medium text-foreground group-hover:text-primary transition-colors break-words">
                                {folder.title}
                              </h4>
                              <p className="text-[11px] text-muted-foreground mt-0.5">
                                {counts.total > 0
                                  ? `${counts.total} item${counts.total > 1 ? 's' : ''}`
                                  : 'Empty folder'}
                              </p>
                            </div>
                          </div>

                          <div
                            className="shrink-0 flex items-center ml-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 rounded-md text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-40 rounded-lg text-xs p-1">
                                <DropdownMenuItem onClick={() => openRenameModal(folder)} className="gap-2 cursor-pointer py-1.5">
                                  <Pencil className="h-3.5 w-3.5" />
                                  <span>Rename</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => {
                                    setNewNoteParentId(folder.id);
                                    setIsNoteDialogOpen(true);
                                  }}
                                  className="gap-2 cursor-pointer py-1.5"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  <span>Add inside</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => {
                                    if (window.confirm(`Delete folder "${folder.title}"?`)) {
                                      deleteNote(folder.id);
                                    }
                                  }}
                                  className="gap-2 text-destructive focus:text-destructive cursor-pointer py-1.5"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>Delete</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Direct Note Rows */}
              <div className="space-y-2.5">
                {foldersInScope.length > 0 && notesInScope.length > 0 && (
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Notes ({notesInScope.length})
                  </h3>
                )}

                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragStart={handleDragStart}
                  onDragOver={handleDragOver}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={notesInScope.map((n) => n.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-3">
                      {notesInScope.map((note) => (
                        <NoteRow
                          key={note.id}
                          note={note}
                          onOpenNote={onOpenNote}
                          onOpenFolder={(fId) => onNavigateFolder(fId)}
                          onAddInside={(pId) => {
                            setNewNoteParentId(pId);
                            setIsNoteDialogOpen(true);
                          }}
                          onRename={openRenameModal}
                          onDelete={deleteNote}
                          activeId={activeDragId}
                          overId={overId}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              </div>
            </div>
          )}

          {/* Genuine Empty State for current location */}
          {currentScopeItems.length === 0 && !notesLoading && (
            <div className="py-16 text-center space-y-3 bg-card/40 rounded-2xl border border-dashed border-border/80 p-8">
              <FileText className="h-10 w-10 mx-auto text-muted-foreground/30 stroke-1" />
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-foreground">
                  {searchQuery ? 'No matching notes found' : 'No notes in this location'}
                </h4>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  {searchQuery
                    ? 'Try searching with a different term or clear the search input.'
                    : currentFolderId
                    ? 'This folder currently has no notes or subfolders.'
                    : 'This topic has no notes or folders yet.'}
                </p>
              </div>
              {!searchQuery && (
                <div className="pt-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      setNewNoteParentId(currentFolderId);
                      setIsNoteDialogOpen(true);
                    }}
                    className="gap-1.5 h-8 text-xs font-medium rounded-lg shadow-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Create note here</span>
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Create Note / Folder Modal */}
      <Dialog open={isNoteDialogOpen} onOpenChange={setIsNoteDialogOpen}>
        <DialogContent className="sm:max-w-[420px] rounded-xl border-border bg-card">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-base font-semibold tracking-tight">Create Item</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Add a new note, code snippet, or folder in &ldquo;{activeTopic.name}&rdquo;.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="explorer-note-title" className="text-xs font-medium text-foreground">
                Title
              </Label>
              <Input
                id="explorer-note-title"
                placeholder="e.g. Binary Search Trees, Clean Code Notes"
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
                <Label
                  htmlFor="explorer-type-code"
                  className={cn(
                    "flex flex-col items-center justify-center p-2.5 rounded-lg border border-border cursor-pointer transition-all text-xs gap-1.5",
                    newNoteType === 'code' ? 'border-primary bg-primary/10 text-primary font-medium' : 'hover:bg-accent/60'
                  )}
                >
                  <RadioGroupItem value="code" id="explorer-type-code" className="sr-only" />
                  <Code2 className="h-4 w-4" />
                  <span>Code</span>
                </Label>
                <Label
                  htmlFor="explorer-type-text"
                  className={cn(
                    "flex flex-col items-center justify-center p-2.5 rounded-lg border border-border cursor-pointer transition-all text-xs gap-1.5",
                    newNoteType === 'text' ? 'border-primary bg-primary/10 text-primary font-medium' : 'hover:bg-accent/60'
                  )}
                >
                  <RadioGroupItem value="text" id="explorer-type-text" className="sr-only" />
                  <Type className="h-4 w-4" />
                  <span>Rich Text</span>
                </Label>
                <Label
                  htmlFor="explorer-type-folder"
                  className={cn(
                    "flex flex-col items-center justify-center p-2.5 rounded-lg border border-border cursor-pointer transition-all text-xs gap-1.5",
                    newNoteType === 'folder' ? 'border-primary bg-primary/10 text-primary font-medium' : 'hover:bg-accent/60'
                  )}
                >
                  <RadioGroupItem value="folder" id="explorer-type-folder" className="sr-only" />
                  <Folder className="h-4 w-4" />
                  <span>Folder</span>
                </Label>
              </RadioGroup>
            </div>

            {newNoteType === 'code' && (
              <div className="space-y-1.5">
                <Label htmlFor="explorer-lang" className="text-xs font-medium text-foreground">
                  Language
                </Label>
                <Select value={newNoteLanguage} onValueChange={setNewNoteLanguage}>
                  <SelectTrigger id="explorer-lang" className="h-9 text-xs rounded-lg bg-background border-border">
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

      {/* Rename Item Modal */}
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
              Enter a new title for &ldquo;{renameNote?.title}&rdquo;.
            </DialogDescription>
          </DialogHeader>
          <div className="py-3">
            <Label htmlFor="explorer-rename-title" className="text-xs font-medium text-foreground">
              Title
            </Label>
            <Input
              id="explorer-rename-title"
              value={renamingNoteTitle}
              onChange={(e) => setRenamingNoteTitle(e.target.value)}
              className="mt-1.5 h-9 text-xs rounded-lg bg-background border-border"
              onKeyDown={(e) => e.key === 'Enter' && saveRenamedNote()}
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
              onClick={saveRenamedNote}
              size="sm"
              disabled={!renamingNoteTitle.trim()}
              className="rounded-lg text-xs font-medium"
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

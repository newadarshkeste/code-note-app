'use client';

import React, { useState, useMemo } from 'react';
import { useNotes } from '@/context/NotesContext';
import { useAuth } from '@/context/AuthContext';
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
  Check,
  LayoutGrid,
  List as ListIcon,
  Network,
  CornerLeftUp,
  ArrowRight,
  ChevronsDown,
  ChevronsUp,
  Palette,
  Eye,
  History,
  CheckCheck,
  RotateCcw,
  Paperclip,
  X,
} from 'lucide-react';
import { useFirestore } from '@/firebase';
import {
  loadPracticeStateFromDb,
  savePracticeStateToDb,
  formatDateYMD,
  formatTimeShort,
  formatCheckboxTooltip,
  type CompletedNoteMeta,
  type PracticeLogEntry,
} from '@/lib/practiceLogs';
import { FolderIconPickerDialog } from './FolderIconPickerDialog';
import {
  getFolderIconOption,
  loadSavedFolderIcons,
  saveFolderIconKey,
  getFolderColorOption,
  loadSavedFolderColors,
  saveFolderColorKey,
} from '@/lib/folderIcons';
import { PREFS_UPDATED_EVENT } from '@/lib/workspacePrefs';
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
  onQuickPreview,
  customIconKey,
  customColorKey,
  onChangeIcon,
  completedAt,
  isCompletedToday = false,
  onToggleComplete,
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
  onQuickPreview?: (note: Note) => void;
  customIconKey?: string;
  customColorKey?: string;
  onChangeIcon?: (note: Note) => void;
  completedAt?: string;
  isCompletedToday?: boolean;
  onToggleComplete?: (note: Note) => void;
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
            React.createElement(getFolderIconOption(customIconKey).icon, {
              className: 'h-4 w-4 shrink-0',
              style: { color: getFolderColorOption(customColorKey, note.id).hex },
            })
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
          {note.type !== 'folder' && onQuickPreview && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onQuickPreview(note);
              }}
              className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground gap-1 rounded-md shrink-0"
              title="Quick Preview"
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quick Preview</span>
            </Button>
          )}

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
            <DropdownMenuContent align="end" className="w-44 rounded-lg text-xs p-1">
              {note.type !== 'folder' && onQuickPreview && (
                <DropdownMenuItem onClick={() => onQuickPreview(note)} className="gap-2 cursor-pointer py-1.5">
                  <Eye className="h-3.5 w-3.5" />
                  <span>Quick Preview</span>
                </DropdownMenuItem>
              )}
              {note.type === 'folder' && onChangeIcon && (
                <DropdownMenuItem onClick={() => onChangeIcon(note)} className="gap-2 cursor-pointer py-1.5">
                  <Palette className="h-3.5 w-3.5" />
                  <span>Icon &amp; color</span>
                </DropdownMenuItem>
              )}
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
  completedAt,
  isCompletedToday = false,
  onToggleComplete,
  customIconKey,
  customColorKey,
  onChangeIcon,
  onQuickPreview,
  onInspectAttachments,
  isInspected = false,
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
  completedAt?: string;
  isCompletedToday?: boolean;
  onToggleComplete?: (note: Note) => void;
  customIconKey?: string;
  customColorKey?: string;
  onChangeIcon?: (note: Note) => void;
  onQuickPreview?: (note: Note) => void;
  onInspectAttachments?: (noteId: string) => void;
  isInspected?: boolean;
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
      style={{
        ...style,
        ...(note.type === 'folder'
          ? {
              backgroundColor: `${getFolderColorOption(customColorKey, note.id).hex}14`,
              borderColor: `${getFolderColorOption(customColorKey, note.id).hex}55`,
            }
          : {}),
      }}
      className={cn(
        "group relative rounded-xl border transition-all shadow-2xs overflow-hidden",
        isInspected
          ? "border-[#3B82F6] bg-[#3B82F6]/10 shadow-[0_0_16px_rgba(59,130,246,0.2)]"
          : note.type === 'folder'
          ? "hover:brightness-110"
          : completedAt
          ? isCompletedToday
            ? "bg-emerald-500/10 border-emerald-500/40 hover:border-emerald-500/60"
            : "bg-muted/30 border-border/80 opacity-85 hover:opacity-100"
          : "border-border/70 bg-card hover:border-primary/40",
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

          {note.type !== 'folder' && onToggleComplete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleComplete(note);
              }}
              aria-label={completedAt ? `Mark ${note.title} incomplete` : `Mark ${note.title} completed`}
              title={completedAt || 'Mark as practiced'}
              className={cn(
                "h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition-all",
                completedAt
                  ? isCompletedToday
                    ? "bg-emerald-500 border-emerald-500 text-white shadow-xs"
                    : "bg-muted-foreground/30 border-muted-foreground/50 text-muted-foreground hover:border-emerald-500/60"
                  : "border-border/80 bg-background/60 hover:border-emerald-500/60 text-transparent"
              )}
            >
              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
            </button>
          )}

          <button
            type="button"
            onClick={handleClick}
            className="flex items-center gap-3 min-w-0 text-left outline-none flex-grow"
          >
            <div
              className={cn(
                "h-8 w-8 rounded-lg flex items-center justify-center shrink-0 border",
                note.type === 'folder'
                  ? ""
                  : note.type === 'code'
                  ? "bg-blue-500/10 border-blue-500/20 text-blue-500"
                  : "bg-muted border-border text-muted-foreground"
              )}
              style={
                note.type === 'folder'
                  ? {
                      backgroundColor: `${getFolderColorOption(customColorKey, note.id).hex}26`,
                      borderColor: `${getFolderColorOption(customColorKey, note.id).hex}55`,
                      color: getFolderColorOption(customColorKey, note.id).hex,
                    }
                  : undefined
              }
            >
              {note.type === 'folder' ? (
                React.createElement(getFolderIconOption(customIconKey).icon, { className: 'h-4 w-4' })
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
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (subNotes.length === 1) {
                          const target = subNotes[0];
                          if (target.type === 'folder') {
                            onOpenFolder(target.id);
                          } else {
                            onOpenNote(target.id);
                          }
                        } else {
                          setIsExpanded((prev) => !prev);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          if (subNotes.length === 1) {
                            const target = subNotes[0];
                            if (target.type === 'folder') onOpenFolder(target.id);
                            else onOpenNote(target.id);
                          } else {
                            setIsExpanded((prev) => !prev);
                          }
                        }
                      }}
                      title={
                        subNotes.length === 1
                          ? `Open ${subNotes[0].title}`
                          : 'Toggle attached documents'
                      }
                      className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                    >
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
          {hasSubNotes ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onInspectAttachments) {
                  onInspectAttachments(note.id);
                } else {
                  setIsExpanded((prev) => !prev);
                }
              }}
              className={cn(
                'h-7 px-2.5 text-[11px] font-medium flex items-center gap-1.5 rounded-full border transition-colors',
                isInspected
                  ? 'bg-[#3B82F6]/20 border-[#3B82F6]/60 text-[#60A5FA]'
                  : 'bg-muted/40 border-border/70 text-muted-foreground hover:text-foreground hover:border-primary/40'
              )}
              title="Open attachments inspector"
            >
              <Paperclip className="h-3 w-3" />
              <span>
                {subNotes.length} Attachment{subNotes.length > 1 ? 's' : ''}
              </span>
            </button>
          ) : (
            note.type !== 'folder' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddInside(note.id);
                }}
                className="h-7 px-2.5 text-[11px] font-medium flex items-center gap-1 rounded-full border border-border/70 bg-muted/20 text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors"
                title="Attach a document or snippet"
              >
                <Plus className="h-3 w-3" />
                <span className="hidden sm:inline">Attach</span>
              </button>
            )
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

          {note.type !== 'folder' && onQuickPreview && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onQuickPreview(note);
              }}
              className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground gap-1 rounded-md shrink-0"
              title="Quick Preview"
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quick Preview</span>
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7.5 w-7.5 rounded-md text-muted-foreground hover:text-foreground opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 rounded-lg text-xs p-1">
              {note.type !== 'folder' && onQuickPreview && (
                <DropdownMenuItem onClick={() => onQuickPreview(note)} className="gap-2 cursor-pointer py-1.5">
                  <Eye className="h-3.5 w-3.5" />
                  <span>Quick Preview</span>
                </DropdownMenuItem>
              )}
              {note.type === 'folder' && onChangeIcon && (
                <DropdownMenuItem onClick={() => onChangeIcon(note)} className="gap-2 cursor-pointer py-1.5">
                  <Palette className="h-3.5 w-3.5" />
                  <span>Icon &amp; color</span>
                </DropdownMenuItem>
              )}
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
  const { user } = useAuth();
  const firestore = useFirestore();

  const [completedMap, setCompletedMap] = useState<Record<string, CompletedNoteMeta>>({});
  const [practiceHistory, setPracticeHistory] = useState<PracticeLogEntry[]>([]);
  const [isPracticeLogsOpen, setIsPracticeLogsOpen] = useState(false);
  const [logsSearchQuery, setLogsSearchQuery] = useState('');
  const [logsDateFilter, setLogsDateFilter] = useState('');
  const [logsPage, setLogsPage] = useState(1);
  const LOGS_PER_PAGE = 10;
  const [savedIcons, setSavedIcons] = useState<Record<string, string>>({});
  const [savedColors, setSavedColors] = useState<Record<string, string>>({});
  const [iconPickerNote, setIconPickerNote] = useState<Note | null>(null);
  const [typeFilter, setTypeFilter] = useState<'all' | 'folders' | 'notes'>('all');
  const [sortOrder, setSortOrder] = useState<'default' | 'name' | 'updated'>('default');
  const [previewNote, setPreviewNote] = useState<Note | null>(null);
  const [inspectedNoteId, setInspectedNoteId] = useState<string | null>(null);
  const [attachmentFilter, setAttachmentFilter] = useState<'all' | 'code' | 'docs'>('all');

  const inspectedNote = useMemo(
    () => (inspectedNoteId ? notes.find((n) => n.id === inspectedNoteId) || null : null),
    [inspectedNoteId, notes]
  );

  const inspectedAttachments = useMemo(() => {
    if (!inspectedNote) return [];
    return notes.filter((n) => n.parentId === inspectedNote.id);
  }, [inspectedNote, notes]);

  const filteredInspectedAttachments = useMemo(() => {
    if (attachmentFilter === 'code') return inspectedAttachments.filter((a) => a.type === 'code');
    if (attachmentFilter === 'docs') return inspectedAttachments.filter((a) => a.type !== 'code');
    return inspectedAttachments;
  }, [inspectedAttachments, attachmentFilter]);

  React.useEffect(() => {
    const syncIcons = () => {
      setSavedIcons(loadSavedFolderIcons(user?.uid));
      setSavedColors(loadSavedFolderColors(user?.uid));
    };
    syncIcons();
    window.addEventListener(PREFS_UPDATED_EVENT, syncIcons);
    return () => window.removeEventListener(PREFS_UPDATED_EVENT, syncIcons);
  }, [user?.uid]);

  // Load practice checkboxes & history from Firestore DB
  React.useEffect(() => {
    if (!user) return;
    let cancelled = false;
    loadPracticeStateFromDb(firestore, user.uid).then((state) => {
      if (cancelled) return;
      setCompletedMap(state.completedMap);
      setPracticeHistory(state.history);
    });
    return () => {
      cancelled = true;
    };
  }, [user, firestore]);

  const toggleNoteCompleted = React.useCallback((note: Note) => {
    if (!user) return;
    const now = new Date();
    const todayStr = formatDateYMD(now);
    const timeStr = formatTimeShort(now);
    const topicName = activeTopic?.name || 'Topic';

    const nextMap = { ...completedMap };
    let nextHistory = [...practiceHistory];
    const existingMeta = nextMap[note.id];
    const checkedToday = existingMeta?.completedAt === todayStr;

    // If unchecked OR checked on a previous day, mark/refresh as practiced TODAY (turns green & logs)
    // Only uncheck if it was already checked TODAY
    if (!checkedToday) {
      nextMap[note.id] = {
        completedAt: todayStr,
        time: timeStr,
        timestamp: now.getTime(),
        title: note.title,
        topicName,
      };
      nextHistory.unshift({
        id: `log_${note.id}_${now.getTime()}`,
        noteId: note.id,
        title: note.title,
        topicName,
        date: todayStr,
        time: timeStr,
        timestamp: now.getTime(),
      });
      // Sync to Leaderboard / DSA Calendar
      try {
        const logKey = `codenote_dsa_log_${user.uid}`;
        const rawLog = localStorage.getItem(logKey);
        const logList = rawLog ? JSON.parse(rawLog) : [];
        const folderObj = currentFolderId ? notes.find((n) => n.id === currentFolderId) : null; const folderName = folderObj?.title || '';
        const displayName = folderName ? `${note.title} (${topicName} · ${folderName})` : `${note.title} (${topicName})`;
        const inferredDifficulty =
          /hard/i.test(folderName) ? 'Hard' : /easy/i.test(folderName) ? 'Easy' : 'Medium';
        const alreadyLoggedToday = logList.some(
          (item: any) => item.date === todayStr && (item.noteId === note.id || item.name === note.title || item.name === displayName)
        );
        if (!alreadyLoggedToday) {
          logList.unshift({
            id: `note_${note.id}_${todayStr}`,
            noteId: note.id,
            name: displayName,
            difficulty: inferredDifficulty,
            date: todayStr,
            createdAt: now.getTime(),
            topicName,
            folderName,
          });
          localStorage.setItem(logKey, JSON.stringify(logList));
          window.dispatchEvent(new Event('codenote:dsa-log-updated'));
        }
      } catch {}
    } else {
      delete nextMap[note.id];
      // Remove today's auto-logged entry from Leaderboard / DSA Calendar
      try {
        const logKey = `codenote_dsa_log_${user.uid}`;
        const rawLog = localStorage.getItem(logKey);
        if (rawLog) {
          const logList = JSON.parse(rawLog);
          const filtered = logList.filter(
            (item: any) => !(item.date === todayStr && item.id === `note_${note.id}_${todayStr}`)
          );
          localStorage.setItem(logKey, JSON.stringify(filtered));
          window.dispatchEvent(new Event('codenote:dsa-log-updated'));
        }
      } catch {}
    }

    setCompletedMap(nextMap);
    setPracticeHistory(nextHistory);
    savePracticeStateToDb(firestore, user.uid, { completedMap: nextMap, history: nextHistory });
  }, [user, firestore, activeTopic, completedMap, practiceHistory]);

  const handleTickAllInScope = React.useCallback(() => {
    if (!user) return;
    const targetNotes = notes.filter((n) => n.type !== 'folder' && n.parentId === currentFolderId);
    if (targetNotes.length === 0) return;

    const now = new Date();
    const todayStr = formatDateYMD(now);
    const timeStr = formatTimeShort(now);
    const topicName = activeTopic?.name || 'Topic';
    const nextMap = { ...completedMap };
    const newEntries: PracticeLogEntry[] = [];

    for (const n of targetNotes) {
      if (!nextMap[n.id]) {
        nextMap[n.id] = {
          completedAt: todayStr,
          time: timeStr,
          timestamp: now.getTime(),
          title: n.title,
          topicName,
        };
        newEntries.push({
          id: `log_${n.id}_${now.getTime()}`,
          noteId: n.id,
          title: n.title,
          topicName,
          date: todayStr,
          time: timeStr,
          timestamp: now.getTime(),
        });
      }
    }

    const nextHistory = [...newEntries, ...practiceHistory];
    setCompletedMap(nextMap);
    setPracticeHistory(nextHistory);
    savePracticeStateToDb(firestore, user.uid, { completedMap: nextMap, history: nextHistory });
    // Also sync newly ticked items to Leaderboard / DSA Calendar
    try {
      const logKey = `codenote_dsa_log_${user.uid}`;
      const rawLog = localStorage.getItem(logKey);
      const logList = rawLog ? JSON.parse(rawLog) : [];
      const folderObj = currentFolderId ? notes.find((n) => n.id === currentFolderId) : null; const folderName = folderObj?.title || '';
      const inferredDifficulty =
        /hard/i.test(folderName) ? 'Hard' : /easy/i.test(folderName) ? 'Easy' : 'Medium';
      let changed = false;
      for (const entry of newEntries) {
        const displayName = folderName ? `${entry.title} (${topicName} · ${folderName})` : `${entry.title} (${topicName})`;
        const exists = logList.some(
          (item: any) => item.date === todayStr && (item.noteId === entry.noteId || item.name === displayName)
        );
        if (!exists) {
          logList.unshift({
            id: `note_${entry.noteId}_${todayStr}`,
            noteId: entry.noteId,
            name: displayName,
            difficulty: inferredDifficulty,
            date: todayStr,
            createdAt: entry.timestamp,
            topicName,
            folderName,
          });
          changed = true;
        }
      }
      if (changed) {
        localStorage.setItem(logKey, JSON.stringify(logList));
        window.dispatchEvent(new Event('codenote:dsa-log-updated'));
      }
    } catch {}
    toast({ title: 'All ticked', description: `Marked ${newEntries.length} note(s) as practiced and saved to DB.` });
  }, [user, firestore, activeTopic, notes, currentFolderId, completedMap, practiceHistory, toast]);

  const handleResetCheckboxesInScope = React.useCallback(() => {
    if (!user) return;
    const targetNotes = notes.filter((n) => n.type !== 'folder' && n.parentId === currentFolderId);
    if (targetNotes.length === 0) return;

    const nextMap = { ...completedMap };
    for (const n of targetNotes) {
      delete nextMap[n.id];
    }

    setCompletedMap(nextMap);
    savePracticeStateToDb(firestore, user.uid, { completedMap: nextMap, history: practiceHistory });
    toast({ title: 'Checkboxes reset', description: 'Checkboxes cleared for re-practice. Your practice logs are preserved in DB.' });
  }, [user, firestore, notes, currentFolderId, completedMap, practiceHistory, toast]);

  const filteredPracticeLogs = useMemo(() => {
    const q = logsSearchQuery.trim().toLowerCase();
    return practiceHistory.filter((entry) => {
      if (logsDateFilter && entry.date !== logsDateFilter) return false;
      if (q && !entry.title.toLowerCase().includes(q) && !entry.topicName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [practiceHistory, logsSearchQuery, logsDateFilter]);

  const totalLogPages = Math.max(1, Math.ceil(filteredPracticeLogs.length / LOGS_PER_PAGE));
  const safeLogsPage = Math.min(logsPage, totalLogPages);
  const paginatedPracticeLogs = useMemo(() => {
    const start = (safeLogsPage - 1) * LOGS_PER_PAGE;
    return filteredPracticeLogs.slice(start, start + LOGS_PER_PAGE);
  }, [filteredPracticeLogs, safeLogsPage]);

  const groupedPracticeLogs = useMemo(() => {
    const groups: Record<string, PracticeLogEntry[]> = {};
    for (const entry of paginatedPracticeLogs) {
      if (!groups[entry.date]) groups[entry.date] = [];
      groups[entry.date].push(entry);
    }
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [paginatedPracticeLogs]);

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

  // Direct counts in the current topic or folder (filtered & sorted)
  const sortItems = (list: Note[]) => {
    if (sortOrder === 'name') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortOrder === 'updated') {
      const getMs = (n: Note) => {
        const ts: any = n.updatedAt || n.createdAt;
        if (!ts) return 0;
        if (typeof ts.toMillis === 'function') return ts.toMillis();
        if (typeof ts.seconds === 'number') return ts.seconds * 1000;
        return 0;
      };
      return [...list].sort((a, b) => getMs(b) - getMs(a));
    }
    return list;
  };

  const foldersInScope = useMemo(
    () => (typeFilter === 'notes' ? [] : sortItems(currentScopeItems.filter((item) => item.type === 'folder'))),
    [currentScopeItems, typeFilter, sortOrder]
  );
  const notesInScope = useMemo(
    () => (typeFilter === 'folders' ? [] : sortItems(currentScopeItems.filter((item) => item.type !== 'folder'))),
    [currentScopeItems, typeFilter, sortOrder]
  );

  // Real topic completion stats (eligible non-folder notes in this topic)
  const topicCompletionStats = useMemo(() => {
    const allNotesInTopic = notes.filter((n) => n.type !== 'folder');
    const completedCount = allNotesInTopic.filter((n) => !!completedMap[n.id]).length;
    const totalCount = allNotesInTopic.length;
    const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
    const totalFolders = notes.filter((n) => n.type === 'folder').length;
    return { completedCount, totalCount, percent, totalFolders };
  }, [notes, completedMap]);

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
            <div className="inline-flex items-center p-0.5 rounded-lg bg-muted/60 dark:bg-[#111C2E] border border-border dark:border-[#26364C]">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  viewMode === 'grid'
                    ? "bg-background dark:bg-[#1B2A42] text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground dark:text-[#93A4BA] hover:text-foreground dark:hover:bg-[#17243A]"
                )}
                title="Folder Cards & Notes View"
              >
                <LayoutGrid className={cn("h-3.5 w-3.5", viewMode === 'grid' && "text-primary dark:text-[#60A5FA]")} />
                <span>Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  viewMode === 'list'
                    ? "bg-background dark:bg-[#1B2A42] text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground dark:text-[#93A4BA] hover:text-foreground dark:hover:bg-[#17243A]"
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

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setNewNoteParentId(currentFolderId);
                setNewNoteType('folder');
                setNewNoteTitle('');
                setIsNoteDialogOpen(true);
              }}
              className="gap-1.5 h-8 text-xs font-medium rounded-lg border-border dark:border-[#26364C] hover:bg-muted/60"
            >
              <Folder className="h-3.5 w-3.5" />
              <span>New folder</span>
            </Button>
          </div>
        </div>

        {/* Topic Summary Banner (Teal-to-Navy Gradient) */}
        <div className="rounded-2xl border border-border dark:border-[#23344C] bg-gradient-to-r from-primary/[0.06] via-card to-card dark:from-[#10343D] dark:via-[#14223B] dark:to-[#14223B] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <div className={cn(
              'h-11 w-11 rounded-xl border flex items-center justify-center shrink-0',
              getFolderIconOption(savedIcons[currentFolderId || activeTopic.id]).colorClass
            )}>
              {React.createElement(
                getFolderIconOption(savedIcons[currentFolderId || activeTopic.id]).icon,
                { className: 'h-5 w-5' }
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div>
                <h1 className="text-lg sm:text-xl font-headline font-bold text-foreground tracking-tight truncate">
                  {currentFolderId && breadcrumbTrail.length > 0
                    ? breadcrumbTrail[breadcrumbTrail.length - 1].title
                    : activeTopic.name}
                </h1>
                <p className="text-[11px] text-muted-foreground">
                  {foldersInScope.length} direct folder{foldersInScope.length === 1 ? '' : 's'}
                  {' · '}
                  {notes.length} total item{notes.length === 1 ? '' : 's'}
                  {' · '}
                  {topicCompletionStats.completedCount} of {topicCompletionStats.totalCount} notes reviewed
                </p>
              </div>
              {topicCompletionStats.totalCount > 0 && (
                <div className="flex items-center gap-2.5 max-w-md">
                  <div
                    role="progressbar"
                    aria-valuenow={topicCompletionStats.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Topic completion progress"
                    className="h-1.5 flex-1 rounded-full bg-muted/70 overflow-hidden"
                  >
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#27C4DD] transition-all duration-300"
                      style={{ width: `${topicCompletionStats.percent}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-muted-foreground shrink-0">
                    {topicCompletionStats.percent}% ({topicCompletionStats.completedCount} of {topicCompletionStats.totalCount} reviewed)
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder={`Search in ${currentFolderId && breadcrumbTrail.length > 0 ? breadcrumbTrail[breadcrumbTrail.length - 1].title : activeTopic.name}...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-8 text-xs bg-background/60 border-border dark:border-[#23344C] rounded-lg focus-visible:ring-1 focus-visible:ring-primary/40"
              />
            </div>
            <div className="flex items-center gap-2">
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as 'default' | 'name' | 'updated')}
                aria-label="Sort items"
                className="h-7 px-2 rounded-lg border border-border dark:border-[#23344C] bg-background/60 text-[11px] text-foreground outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="default">Sort: Default</option>
                <option value="name">Sort: Name</option>
                <option value="updated">Sort: Updated</option>
              </select>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | 'folders' | 'notes')}
                aria-label="Filter by type"
                className="h-7 px-2 rounded-lg border border-border dark:border-[#23344C] bg-background/60 text-[11px] text-foreground outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="all">Type: All</option>
                <option value="folders">Type: Folders</option>
                <option value="notes">Type: Notes</option>
              </select>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTickAllInScope}
                className="h-6 px-2 text-[10px] gap-1 rounded-md border-border dark:border-[#23344C] bg-background/50 hover:bg-emerald-500/10 hover:text-emerald-500"
                title="Tick all notes in this folder/topic"
              >
                <CheckCheck className="h-3 w-3" />
                <span>Tick All</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetCheckboxesInScope}
                className="h-6 px-2 text-[10px] gap-1 rounded-md border-border dark:border-[#23344C] bg-background/50 hover:bg-amber-500/10 hover:text-amber-500"
                title="Clear checkboxes (keeps practice logs in DB)"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsPracticeLogsOpen(true)}
                className="h-6 px-2 text-[10px] gap-1 rounded-md border-border dark:border-[#23344C] bg-background/50 hover:bg-primary/10 hover:text-primary"
                title="View daily practice logs"
              >
                <History className="h-3 w-3" />
                <span>Practice Logs</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Content Canvas + Optional Right-Side Attachments Inspector Panel */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
      <ScrollArea className="flex-grow min-h-0">
        <div className="p-4 sm:p-5 max-w-[888px] mx-auto space-y-5">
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
                            completedAt={completedMap[note.id] ? formatCheckboxTooltip(completedMap[note.id]) : undefined}
                            isCompletedToday={completedMap[note.id]?.completedAt === formatDateYMD()}
                            onToggleComplete={toggleNoteCompleted}
                            customIconKey={savedIcons[note.id]}
                            customColorKey={savedColors[note.id]}
                            onChangeIcon={setIconPickerNote}
                            onQuickPreview={setPreviewNote}
                            onInspectAttachments={(id) => setInspectedNoteId((prev) => (prev === id ? null : id))}
                            isInspected={inspectedNoteId === note.id}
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
                  items={[...foldersInScope, ...notesInScope].map((n) => n.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-2">
                    {[...foldersInScope, ...notesInScope].map((note) => (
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
                            completedAt={completedMap[note.id] ? formatCheckboxTooltip(completedMap[note.id]) : undefined}
                            isCompletedToday={completedMap[note.id]?.completedAt === formatDateYMD()}
                            onToggleComplete={toggleNoteCompleted}
                            customIconKey={savedIcons[note.id]}
                            customColorKey={savedColors[note.id]}
                            onChangeIcon={setIconPickerNote}
                            onQuickPreview={setPreviewNote}
                            onInspectAttachments={(id) => setInspectedNoteId((prev) => (prev === id ? null : id))}
                            isInspected={inspectedNoteId === note.id}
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
                      const colorOpt = getFolderColorOption(savedColors[folder.id], folder.id);
                      const iconOpt = getFolderIconOption(savedIcons[folder.id]);
                      const FolderIconComp = iconOpt.icon;

                      // Calculate real completion across all descendant non-folder notes
                      const queue = [folder.id];
                      let descTotal = 0;
                      let descCompleted = 0;
                      while (queue.length > 0) {
                        const fid = queue.pop()!;
                        for (const n of notes) {
                          if (n.parentId === fid) {
                            if (n.type === 'folder') queue.push(n.id);
                            else {
                              descTotal++;
                              if (completedMap[n.id]) descCompleted++;
                            }
                          }
                        }
                      }
                      const descPct = descTotal > 0 ? Math.round((descCompleted / descTotal) * 100) : null;

                      return (
                        <div
                          key={folder.id}
                          onClick={() => onNavigateFolder(folder.id)}
                          className="group flex flex-col justify-between p-3 rounded-xl border transition-all cursor-pointer shadow-2xs min-h-[77px] hover:brightness-110"
                          style={{
                            backgroundColor: `${colorOpt.hex}14`,
                            borderColor: `${colorOpt.hex}55`,
                          }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0 flex-grow">
                              <div
                                className="h-8 w-8 rounded-lg border flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor: `${colorOpt.hex}26`,
                                  borderColor: `${colorOpt.hex}55`,
                                  color: colorOpt.hex,
                                }}
                              >
                                <FolderIconComp className="h-4 w-4" />
                              </div>
                              <div className="min-w-0 flex-grow">
                                <h4 className="text-sm font-semibold text-foreground transition-colors break-words leading-tight">
                                  {folder.title}
                                </h4>
                                <p className="text-[11px] text-muted-foreground mt-0.5">
                                  {counts.total > 0
                                    ? `${counts.total} direct item${counts.total > 1 ? 's' : ''}`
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
                                <DropdownMenuItem onClick={() => setIconPickerNote(folder)} className="gap-2 cursor-pointer py-1.5">
                                  <Palette className="h-3.5 w-3.5" />
                                  <span>Icon &amp; color</span>
                                </DropdownMenuItem>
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

                          {descPct !== null && (
                            <div className="mt-2.5 flex items-center gap-2">
                              <div className="h-1 flex-1 rounded-full bg-background/50 overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{ width: `${descPct}%`, backgroundColor: colorOpt.hex }}
                                />
                              </div>
                              <span className="text-[10px] font-medium text-muted-foreground shrink-0">
                                {descPct}%
                              </span>
                            </div>
                          )}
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
                            completedAt={completedMap[note.id] ? formatCheckboxTooltip(completedMap[note.id]) : undefined}
                            isCompletedToday={completedMap[note.id]?.completedAt === formatDateYMD()}
                            onToggleComplete={toggleNoteCompleted}
                            customIconKey={savedIcons[note.id]}
                            customColorKey={savedColors[note.id]}
                            onChangeIcon={setIconPickerNote}
                            onQuickPreview={setPreviewNote}
                            onInspectAttachments={(id) => setInspectedNoteId((prev) => (prev === id ? null : id))}
                            isInspected={inspectedNoteId === note.id}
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

      {/* Right-Side Attachments Inspector Panel */}
      {inspectedNote && (
        <aside className="hidden lg:flex w-[320px] shrink-0 border-l border-border dark:border-[#23344C] bg-card/60 dark:bg-[#0D1727] flex-col min-h-0 overflow-hidden">
          <div className="px-3.5 py-3 border-b border-border/70 dark:border-[#23344C] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Paperclip className="h-3.5 w-3.5 text-primary shrink-0" />
              <span className="text-xs font-semibold text-foreground truncate">
                Attachments · {inspectedNote.title}
              </span>
              <span className="text-[10px] text-muted-foreground shrink-0">
                ({inspectedAttachments.length})
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setNewNoteParentId(inspectedNote.id);
                  setNewNoteType('text');
                  setNewNoteTitle('');
                  setIsNoteDialogOpen(true);
                }}
                className="h-6 px-2 text-[10px] gap-1 rounded-md"
              >
                <Plus className="h-3 w-3" />
                <span>Add</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setInspectedNoteId(null)}
                aria-label="Close attachments inspector"
                className="h-6 w-6 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="px-3 py-2 border-b border-border/60 dark:border-[#23344C] flex items-center gap-1 text-[11px] shrink-0">
            {[
              { key: 'all' as const, label: `All (${inspectedAttachments.length})` },
              { key: 'code' as const, label: `Code (${inspectedAttachments.filter((a) => a.type === 'code').length})` },
              { key: 'docs' as const, label: `Docs (${inspectedAttachments.filter((a) => a.type !== 'code').length})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setAttachmentFilter(tab.key)}
                className={cn(
                  'px-2.5 py-1 rounded-md font-medium transition-colors',
                  attachmentFilter === tab.key
                    ? 'bg-primary/15 text-primary dark:bg-[#1B2A42] dark:text-[#60A5FA]'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Attachments List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {filteredInspectedAttachments.map((att) => {
              const plain = (att.content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
              const words = plain ? plain.split(' ').length : 0;
              return (
                <div
                  key={att.id}
                  className="p-3 rounded-xl border border-border/70 dark:border-[#23344C] bg-card dark:bg-[#111C2E] space-y-2"
                >
                  <div className="flex items-start gap-2.5">
                    {att.type === 'code' ? (
                      <Code2 className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
                    ) : (
                      <FileText className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-semibold text-foreground truncate">{att.title}</span>
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground shrink-0 uppercase">
                          {att.type === 'code' ? att.language || 'code' : 'Doc'}
                        </span>
                      </div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">
                        {words} word{words === 1 ? '' : 's'}
                      </div>
                    </div>
                  </div>
                  {plain && (
                    <p className="text-[11px] text-muted-foreground line-clamp-2 leading-snug">
                      {plain}
                    </p>
                  )}
                  <div className="flex items-center justify-end gap-1 pt-1 border-t border-border/50">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setPreviewNote(att)}
                      className="h-6 px-2 text-[10px] gap-1 text-muted-foreground hover:text-foreground"
                    >
                      <Eye className="h-3 w-3" />
                      <span>View</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onOpenNote(att.id)}
                      className="h-6 px-2 text-[10px] gap-1 text-primary hover:text-primary"
                    >
                      <ArrowRight className="h-3 w-3" />
                      <span>Open</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        if (window.confirm(`Delete "${att.title}"?`)) {
                          deleteNote(att.id);
                        }
                      }}
                      className="h-6 w-6 text-muted-foreground hover:text-destructive"
                      title={`Delete ${att.title}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              );
            })}

            {/* + Attach Document dashed button */}
            <button
              type="button"
              onClick={() => {
                setNewNoteParentId(inspectedNote.id);
                setNewNoteType('text');
                setNewNoteTitle('');
                setIsNoteDialogOpen(true);
              }}
              className="w-full py-5 px-3 rounded-xl border border-dashed border-border dark:border-[#23344C] bg-muted/20 hover:bg-muted/40 hover:border-primary/40 transition-colors text-center"
            >
              <div className="text-xs font-medium text-foreground">+ Attach Document</div>
              <div className="text-[10px] text-muted-foreground mt-0.5">Add a doc or code snippet</div>
            </button>
          </div>
        </aside>
      )}
      </div>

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

      <FolderIconPickerDialog
        open={!!iconPickerNote}
        onOpenChange={(open) => {
          if (!open) setIconPickerNote(null);
        }}
        itemName={iconPickerNote?.title || 'Folder'}
        currentIconKey={iconPickerNote ? savedIcons[iconPickerNote.id] : null}
        currentColorKey={iconPickerNote ? savedColors[iconPickerNote.id] : null}
        onSave={(iconKey, colorKey) => {
          if (user && iconPickerNote) {
            setSavedIcons(saveFolderIconKey(user.uid, iconPickerNote.id, iconKey));
            setSavedColors(saveFolderColorKey(user.uid, iconPickerNote.id, colorKey ?? null));
          }
        }}
      />

      {/* Practice Logs Dialog (Saved in Firestore DB + Search, Date Filter & Pagination) */}
      <Dialog open={isPracticeLogsOpen} onOpenChange={setIsPracticeLogsOpen}>
        <DialogContent className="sm:max-w-[560px] rounded-2xl border-border bg-card">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-base font-semibold flex items-center gap-2">
              <History className="h-4 w-4 text-primary" />
              <span>Practice Logs</span>
              <span className="text-xs font-normal text-muted-foreground">({filteredPracticeLogs.length})</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Your daily practice history. Resetting checkboxes clears ticks for re-practice without deleting past logs.
            </DialogDescription>
          </DialogHeader>

          {/* Search & Date Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={logsSearchQuery}
                onChange={(e) => {
                  setLogsSearchQuery(e.target.value);
                  setLogsPage(1);
                }}
                placeholder="Search problem or topic..."
                className="pl-8 h-8 text-xs rounded-lg"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={logsDateFilter}
                onChange={(e) => {
                  setLogsDateFilter(e.target.value);
                  setLogsPage(1);
                }}
                aria-label="Filter logs by date"
                className="h-8 px-2 rounded-lg border border-input bg-background text-xs text-foreground outline-none focus:ring-1 focus:ring-primary"
              />
              {(logsSearchQuery || logsDateFilter) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setLogsSearchQuery('');
                    setLogsDateFilter('');
                    setLogsPage(1);
                  }}
                  className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  Clear
                </Button>
              )}
            </div>
          </div>

          <div className="max-h-[45vh] overflow-y-auto space-y-4 pr-1">
            {groupedPracticeLogs.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                {logsSearchQuery || logsDateFilter
                  ? 'No practice logs match your filters.'
                  : 'No practice logs yet. Check off any problem to record the date and time here.'}
              </div>
            ) : (
              groupedPracticeLogs.map(([dateStr, entries]) => (
                <div key={dateStr} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground border-b border-border/60 pb-1">
                    <span>{dateStr}</span>
                    <span>{entries.length} practiced</span>
                  </div>
                  <div className="space-y-1">
                    {entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-muted/30 border border-border/50 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-foreground truncate">{entry.title}</div>
                          <div className="text-[10px] text-muted-foreground truncate">{entry.topicName}</div>
                        </div>
                        <span className="text-[10px] font-mono text-emerald-500 shrink-0">
                          {entry.time}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Pagination + Close */}
          <DialogFooter className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t border-border/60">
            <div className="flex items-center justify-between sm:justify-start gap-2 text-[11px] text-muted-foreground">
              <span>
                Page {safeLogsPage} of {totalLogPages}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safeLogsPage <= 1}
                  onClick={() => setLogsPage((p) => Math.max(1, p - 1))}
                  className="h-7 px-2 text-[11px]"
                >
                  Prev
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safeLogsPage >= totalLogPages}
                  onClick={() => setLogsPage((p) => Math.min(totalLogPages, p + 1))}
                  className="h-7 px-2 text-[11px]"
                >
                  Next
                </Button>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => setIsPracticeLogsOpen(false)} className="text-xs h-7">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quick Preview Dialog for Notes */}
      <Dialog open={!!previewNote} onOpenChange={(open) => !open && setPreviewNote(null)}>
        <DialogContent className="sm:max-w-[560px] rounded-2xl border-border bg-card">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-base font-semibold flex items-center gap-2">
              {previewNote?.type === 'code' ? (
                <Code2 className="h-4 w-4 text-blue-500" />
              ) : (
                <FileText className="h-4 w-4 text-primary" />
              )}
              <span className="truncate">{previewNote?.title}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {previewNote?.type === 'code' ? `Code Note${previewNote.language ? ` · ${previewNote.language}` : ''}` : 'Text Document'}
              {previewNote?.content
                ? ` · ${previewNote.content.trim().split(/\s+/).filter(Boolean).length} words`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[55vh] overflow-y-auto rounded-xl border border-border/70 bg-muted/30 p-3.5 text-xs">
            {previewNote?.content ? (
              previewNote.type === 'code' ? (
                <pre className="font-mono whitespace-pre-wrap text-foreground/90">{previewNote.content}</pre>
              ) : (
                <div
                  className="prose prose-sm dark:prose-invert max-w-none"
                  dangerouslySetInnerHTML={{ __html: previewNote.content }}
                />
              )
            ) : (
              <p className="text-muted-foreground italic">This note has no content yet.</p>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setPreviewNote(null)} className="text-xs">
              Close
            </Button>
            <Button
              size="sm"
              onClick={() => {
                if (previewNote) {
                  onOpenNote(previewNote.id);
                  setPreviewNote(null);
                }
              }}
              className="text-xs gap-1.5"
            >
              <span>Open in Editor</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

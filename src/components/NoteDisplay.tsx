'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useNotes } from '@/context/NotesContext';
import { useToast } from '@/hooks/use-toast';
import { generatePdf } from '@/lib/pdf-export';
import { runCode } from '@/lib/judge0';
import { getLanguageId } from '@/lib/language-mapping';
import { useUI } from '@/context/UIContext';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Save, 
  Loader2, 
  Type, 
  Download, 
  Play, 
  Dumbbell, 
  ChevronDown, 
  ChevronUp, 
  Sparkles, 
  ChevronRight,
  ArrowLeft,
  SlidersHorizontal,
  Wand2
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { CodeEditor, type CodeEditorHandle } from '@/components/CodeEditor';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { PracticeModeModal } from './PracticeModeModal';
import { Sheet, SheetTrigger, SheetContent } from './ui/sheet';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './ui/collapsible';
import { AiAssistantPanel } from './AiAssistantPanel';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import { RichTextEditor } from '@/components/RichTextEditor';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { LibraryExplorer } from './LibraryExplorer';
import { AllTopicsOverview } from './AllTopicsOverview';
import { PlaygroundHub } from './playground/PlaygroundHub';

interface NoteDisplayProps {
  isMobile?: boolean;
}

export function NoteDisplay({ isMobile = false }: NoteDisplayProps) {
  const {
    activeTopicId,
    activeTopic,
    setActiveTopicId,
    activeNote,
    setActiveNoteId,
    saveActiveNote,
    isDirty,
    setIsDirty,
    isSaving,
    dirtyNoteContent,
    setDirtyNoteContent,
    notes,
    getAllNotes,
  } = useNotes();
  const { mainDestination, setMainDestination, setPlaygroundTab, setVisualizerInitialCode } = useUI();
  const { toast } = useToast();

  const [isRunning, setIsRunning] = useState(false);
  const codeEditorRef = React.useRef<CodeEditorHandle>(null);
  const [output, setOutput] = useState('');
  const [isOutputOpen, setIsOutputOpen] = useState(false);
  const [isExportDialogOpen, setIsExportDialogOpen] = useState(false);
  const [exportType, setExportType] = useState<'note' | 'topic' | 'all'>('note');
  const [isExporting, setIsExporting] = useState(false);
  const [isPracticeModalOpen, setIsPracticeModalOpen] = useState(false);

  // Folder navigation state inside Library Explorer
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);

  // Reset folder exploration when topic changes
  useEffect(() => {
    setCurrentFolderId(null);
  }, [activeTopicId]);

  useEffect(() => {
    if (activeNote) {
      setDirtyNoteContent({
        title: activeNote.title,
        content: activeNote.content,
        language: activeNote.language,
      });
      setIsDirty(false);
      setOutput('');
      setIsOutputOpen(false);
    } else {
      setDirtyNoteContent(null);
      setIsDirty(false);
    }
  }, [activeNote, setDirtyNoteContent, setIsDirty]);

  // Compute folder hierarchy breadcrumbs for active note
  const noteBreadcrumbTrail = useMemo(() => {
    if (!activeNote) return [];
    const trail: any[] = [];
    let parentId = activeNote.parentId;
    while (parentId) {
      const parent = notes.find((n) => n.id === parentId);
      if (parent) {
        trail.unshift(parent);
        parentId = parent.parentId ?? null;
      } else {
        break;
      }
    }
    return trail;
  }, [activeNote, notes]);

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (dirtyNoteContent) {
      setDirtyNoteContent({
        ...dirtyNoteContent,
        title: e.target.value,
      });
      if (!isDirty) setIsDirty(true);
    }
  };

  const handleContentChange = (content: string | undefined) => {
    if (dirtyNoteContent) {
      setDirtyNoteContent({
        ...dirtyNoteContent,
        content: content ?? '',
      });
      if (!isDirty) setIsDirty(true);
    }
  };

  const handleLanguageChange = (language: string) => {
    if (dirtyNoteContent) {
      setDirtyNoteContent({
        ...dirtyNoteContent,
        language,
      });
      if (!isDirty) setIsDirty(true);
    }
  };

  const handleManualSave = async () => {
    await saveActiveNote();
  };

  const handleRunCode = async () => {
    if (!activeNote || activeNote.type !== 'code' || !dirtyNoteContent) return;

    setIsRunning(true);
    setOutput('Executing code...');
    setIsOutputOpen(true);

    try {
      const languageId = getLanguageId(dirtyNoteContent.language || 'plaintext');
      if (!languageId) {
        setOutput('Execution failed: Language not supported for execution.');
        setIsRunning(false);
        return;
      }

      const codeToRun = dirtyNoteContent.content;
      const result = await runCode(languageId, codeToRun);

      if (result.stderr) {
        setOutput(`Error (${result.status?.description || 'Failed'}):\n${result.stderr}`);
      } else if (result.compile_output) {
        setOutput(`Compilation Error:\n${result.compile_output}`);
      } else if (result.stdout) {
        setOutput(`Output:\n${result.stdout}`);
      } else {
        setOutput(result.status?.description || 'Execution completed.');
      }
    } catch (error) {
      let errorMessage = error instanceof Error ? error.message : 'Execution failed, try again.';
      if (errorMessage.includes("429") && errorMessage.includes("quota")) {
        errorMessage = "You have exceeded the daily limit for code execution. Please try again tomorrow.";
      }
      setOutput(`Execution failed:\n${errorMessage}`);
    } finally {
      setIsRunning(false);
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    setIsExportDialogOpen(false);
    try {
      let notesToExport: any[] = [];
      let exportFilename = "CodeNote-Export.pdf";

      if (exportType === 'note' && activeNote && activeTopic) {
        notesToExport.push({ ...activeNote, topicName: activeTopic.name });
        exportFilename = `${activeNote.title}.pdf`;
      } else if (exportType === 'topic' && activeTopic) {
        notesToExport = notes.map((note) => ({ ...note, topicName: activeTopic.name }));
        exportFilename = `${activeTopic.name}-Notes.pdf`;
      } else if (exportType === 'all') {
        notesToExport = await getAllNotes();
        exportFilename = `Full-Notebook.pdf`;
      }

      if (notesToExport.length > 0) {
        await generatePdf(notesToExport);
        toast({
          title: "PDF Generated",
          description: "Your PDF has been downloaded.",
        });
      } else {
        toast({
          variant: "destructive",
          title: "Export Failed",
          description: "No notes available to export for the selected option.",
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Export Failed",
        description: "An error occurred while generating the PDF.",
      });
    } finally {
      setIsExporting(false);
    }
  };

  // Step one level back in the hierarchy from active note
  const handleStepBackFromNote = () => {
    if (!activeNote || !activeNote.parentId) {
      setCurrentFolderId(null);
      setActiveNoteId(null);
    } else {
      const parent = notes.find((n) => n.id === activeNote.parentId);
      if (parent) {
        if (parent.type === 'folder') {
          setCurrentFolderId(parent.id);
          setActiveNoteId(null);
        } else {
          setActiveNoteId(parent.id);
        }
      } else {
        setCurrentFolderId(null);
        setActiveNoteId(null);
      }
    }
  };

  // ----------------------------------------------------
  // 0. Playground Destination Hub
  // ----------------------------------------------------
  if (mainDestination === 'playground') {
    return <PlaygroundHub />;
  }

  // ----------------------------------------------------
  // 1. All Topics Landing View
  // ----------------------------------------------------
  if (activeTopicId === null) {
    return <AllTopicsOverview />;
  }

  // ----------------------------------------------------
  // 2. Topic / Folder Library Explorer
  // ----------------------------------------------------
  if (!activeNote || !dirtyNoteContent || activeNote.type === 'folder') {
    return (
      <LibraryExplorer
        currentFolderId={activeNote?.type === 'folder' ? activeNote.id : currentFolderId}
        onNavigateFolder={(fId) => {
          if (activeNote?.type === 'folder') {
            setActiveNoteId(fId);
          } else {
            setCurrentFolderId(fId);
          }
        }}
        onOpenNote={(noteId) => setActiveNoteId(noteId)}
      />
    );
  }

  // ----------------------------------------------------
  // 3. Active Note Editor Canvas Experience
  // ----------------------------------------------------
  return (
    <TooltipProvider delayDuration={300}>
      <div className="h-full w-full flex flex-col bg-background min-h-0 select-none">
        {/* Editor Chrome & Toolbar */}
        <header className="flex-shrink-0 flex items-center justify-between px-3 md:px-5 border-b border-border h-12 bg-background/95 backdrop-blur-xs gap-2">
          {/* Back Button + All Interactive Breadcrumbs + Title */}
          <div className="flex items-center gap-2 flex-grow min-w-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleStepBackFromNote}
              className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground shrink-0 transition-colors"
              title="Go back one step"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>

            {/* Clickable breadcrumb path */}
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground shrink-0 pr-1 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setActiveTopicId(null);
                  setActiveNoteId(null);
                }}
                className="hover:text-primary font-medium transition-colors px-1 py-0.5 rounded hover:bg-muted/60"
              >
                All Topics
              </button>

              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />

              <button
                type="button"
                onClick={() => {
                  setCurrentFolderId(null);
                  setActiveNoteId(null);
                }}
                className="hover:text-primary font-medium transition-colors px-1 py-0.5 rounded hover:bg-muted/60"
                title={`Back to ${activeTopic?.name}`}
              >
                {activeTopic?.name}
              </button>

              {noteBreadcrumbTrail.map((crumb) => (
                <React.Fragment key={crumb.id}>
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
                  <button
                    type="button"
                    onClick={() => {
                      if (crumb.type === 'folder') {
                        setCurrentFolderId(crumb.id);
                        setActiveNoteId(null);
                      } else {
                        setActiveNoteId(crumb.id);
                      }
                    }}
                    className="hover:text-primary transition-colors max-w-[130px] truncate px-1 py-0.5 rounded hover:bg-muted/60"
                    title={crumb.title}
                  >
                    {crumb.title}
                  </button>
                </React.Fragment>
              ))}

              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
            </div>

            <Input
              value={dirtyNoteContent.title}
              onChange={handleTitleChange}
              placeholder="Untitled note"
              className="text-sm md:text-base font-medium border-0 shadow-none focus-visible:ring-0 flex-grow h-auto p-0 bg-transparent truncate text-foreground placeholder:text-muted-foreground/60"
            />
            {activeNote.type !== 'code' && (
              <Badge variant="secondary" className="text-[11px] font-normal px-2 py-0.5 rounded-md hidden sm:flex shrink-0">
                <Type className="h-3 w-3 mr-1 text-muted-foreground" />
                Text
              </Badge>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5 flex-shrink-0 ml-2">
            {/* Save Status / Button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  onClick={handleManualSave}
                  disabled={isSaving || !isDirty}
                  size="sm"
                  variant="ghost"
                  className={`h-8 px-2.5 text-xs rounded-md ${
                    isDirty ? 'text-primary font-medium' : 'text-muted-foreground'
                  }`}
                >
                  {isSaving ? (
                    <Loader2 className="animate-spin h-3.5 w-3.5" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span className="ml-1.5 hidden md:inline">
                    {isSaving ? 'Saving' : isDirty ? 'Save' : 'Saved'}
                  </span>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <span>{isDirty ? 'Save changes (Ctrl+S)' : 'All changes saved'}</span>
              </TooltipContent>
            </Tooltip>

            {/* Code-specific actions */}
            {activeNote.type === 'code' && (
              <>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      onClick={() => setIsPracticeModalOpen(true)}
                      size="sm"
                      variant="secondary"
                      className="h-8 px-2.5 text-xs rounded-md"
                    >
                      <Dumbbell className="h-3.5 w-3.5 text-foreground" />
                      <span className="ml-1.5 hidden md:inline">Practice</span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <span>Practice code recall from memory</span>
                  </TooltipContent>
                </Tooltip>

                {!isMobile && (
                  <Select
                    value={dirtyNoteContent.language || 'plaintext'}
                    onValueChange={handleLanguageChange}
                  >
                    <SelectTrigger className="w-[110px] h-8 text-xs rounded-md bg-muted/40 border-border">
                      <SelectValue placeholder="Language" />
                    </SelectTrigger>
                    <SelectContent className="text-xs">
                      <SelectItem value="javascript">JavaScript</SelectItem>
                      <SelectItem value="typescript">TypeScript</SelectItem>
                      <SelectItem value="python">Python</SelectItem>
                      <SelectItem value="java">Java</SelectItem>
                      <SelectItem value="csharp">C#</SelectItem>
                      <SelectItem value="cpp">C++</SelectItem>
                      <SelectItem value="c">C</SelectItem>
                      <SelectItem value="go">Go</SelectItem>
                      <SelectItem value="rust">Rust</SelectItem>
                      <SelectItem value="sql">SQL</SelectItem>
                      <SelectItem value="plaintext">Plain Text</SelectItem>
                    </SelectContent>
                  </Select>
                )}

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      onClick={handleRunCode}
                      disabled={isRunning}
                      size="sm"
                      className="h-8 px-2.5 text-xs rounded-md bg-primary font-medium shadow-xs"
                    >
                      {isRunning ? (
                        <Loader2 className="animate-spin h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-current" />
                      )}
                      <span className="ml-1.5 hidden md:inline">
                        {isRunning ? 'Running' : 'Run'}
                      </span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <span>Execute code sandbox</span>
                  </TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      onClick={() => {
                        setVisualizerInitialCode(dirtyNoteContent.content);
                        setPlaygroundTab('array');
                        setMainDestination('playground');
                      }}
                      size="sm"
                      variant="outline"
                      className="h-8 px-2.5 text-xs rounded-md border-primary/30 bg-primary/5 text-primary hover:bg-primary/10"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span className="ml-1.5 hidden md:inline">Visualize</span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <span>Open this code in the Array Visualizer</span>
                  </TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      onClick={() => codeEditorRef.current?.formatDocument()}
                      size="sm"
                      variant="outline"
                      className="h-8 px-2.5 text-xs rounded-md"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      <span className="ml-1.5 hidden md:inline">Format</span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <span>Format document (Shift+Alt+F)</span>
                  </TooltipContent>
                </Tooltip>
              </>
            )}

            {/* Export PDF */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  onClick={() => setIsExportDialogOpen(true)}
                  disabled={isExporting}
                  size="sm"
                  variant="outline"
                  className="h-8 px-2.5 text-xs rounded-md border-border"
                >
                  {isExporting ? (
                    <Loader2 className="animate-spin h-3.5 w-3.5" />
                  ) : (
                    <Download className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                  <span className="ml-1.5 hidden md:inline">PDF</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <span>Export note or notebook to PDF</span>
              </TooltipContent>
            </Tooltip>

            {/* AI Assistant Sheet */}
            <Sheet>
              <SheetTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 px-2.5 text-xs rounded-md border-border"
                >
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  <span className="ml-1.5 hidden md:inline">AI Help</span>
                </Button>
              </SheetTrigger>
              <SheetContent className="w-[400px] sm:w-[500px] sm:max-w-none p-0 flex flex-col border-l border-border bg-card">
                <VisuallyHidden>
                  <DialogTitle>AI Assistant</DialogTitle>
                  <DialogDescription>Chat with an AI to help you with your code or text.</DialogDescription>
                </VisuallyHidden>
                <AiAssistantPanel />
              </SheetContent>
            </Sheet>
          </div>
        </header>

        {/* Content Body: Code or Rich Text Editor */}
        <div className="flex-grow relative min-h-0 select-text">
          {activeNote.type === 'code' ? (
            <div className="h-full flex flex-col">
              <div className="flex-grow min-h-0">
                <CodeEditor
                  ref={codeEditorRef}
                  key={activeNote.id}
                  value={dirtyNoteContent.content}
                  onChange={handleContentChange}
                  language={dirtyNoteContent.language || 'plaintext'}
                  isMobile={isMobile}
                />
              </div>

              {/* Execution Output Drawer */}
              <Collapsible open={isOutputOpen} onOpenChange={setIsOutputOpen}>
                <CollapsibleTrigger asChild>
                  <div className="border-t border-border bg-muted/40 px-3 py-1.5 flex justify-between items-center cursor-pointer select-none">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Terminal Output
                      </span>
                      {isRunning && <Loader2 className="h-3 w-3 animate-spin text-primary" />}
                    </div>
                    <Button variant="ghost" size="icon" className="h-5 w-5">
                      {isOutputOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
                    </Button>
                  </div>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="code-output-box flex-shrink-0 h-[22vh] max-h-[220px] overflow-auto p-3 font-mono text-xs bg-muted/80 text-foreground border-t border-border">
                    <pre className="whitespace-pre-wrap"><code>{output || '(Run your code to see output here)'}</code></pre>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </div>
          ) : (
            <RichTextEditor
              key={activeNote.id}
              value={dirtyNoteContent.content}
              onChange={handleContentChange}
            />
          )}
        </div>

        {/* PDF Export Dialog */}
        <Dialog open={isExportDialogOpen} onOpenChange={setIsExportDialogOpen}>
          <DialogContent className="sm:max-w-[420px] rounded-xl border-border bg-card">
            <DialogHeader className="text-left space-y-1">
              <DialogTitle className="text-base font-semibold tracking-tight">Export to PDF</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Choose the scope of notes you want to compile and export.
              </DialogDescription>
            </DialogHeader>
            <div className="py-3">
              <RadioGroup
                value={exportType}
                onValueChange={(value: 'note' | 'topic' | 'all') => setExportType(value)}
                className="space-y-2"
              >
                <div className="flex items-center space-x-2 p-2 rounded-lg border border-border/80 hover:bg-muted/40 cursor-pointer">
                  <RadioGroupItem value="note" id="export-note" />
                  <Label htmlFor="export-note" className="text-xs font-normal cursor-pointer flex-grow">
                    Current Note (<span className="font-medium text-foreground">{activeNote.title}</span>)
                  </Label>
                </div>
                <div className="flex items-center space-x-2 p-2 rounded-lg border border-border/80 hover:bg-muted/40 cursor-pointer">
                  <RadioGroupItem value="topic" id="export-topic" />
                  <Label htmlFor="export-topic" className="text-xs font-normal cursor-pointer flex-grow">
                    Active Topic (<span className="font-medium text-foreground">{activeTopic?.name}</span>)
                  </Label>
                </div>
                <div className="flex items-center space-x-2 p-2 rounded-lg border border-border/80 hover:bg-muted/40 cursor-pointer">
                  <RadioGroupItem value="all" id="export-all" />
                  <Label htmlFor="export-all" className="text-xs font-normal cursor-pointer flex-grow">
                    Entire Notebook (All Topics & Notes)
                  </Label>
                </div>
              </RadioGroup>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setIsExportDialogOpen(false)} className="rounded-lg text-xs">
                Cancel
              </Button>
              <Button size="sm" onClick={handleExport} disabled={isExporting} className="rounded-lg text-xs font-medium">
                {isExporting ? <Loader2 className="animate-spin h-3.5 w-3.5 mr-1.5" /> : null}
                Export PDF
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Practice Mode Modal */}
        {activeNote && activeNote.type === 'code' && (
          <PracticeModeModal
            isOpen={isPracticeModalOpen}
            onClose={() => setIsPracticeModalOpen(false)}
            originalCode={activeNote.content}
            language={activeNote.language || 'plaintext'}
            noteId={activeNote.id}
          />
        )}
      </div>
    </TooltipProvider>
  );
}

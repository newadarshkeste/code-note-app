'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CodeEditor } from '@/components/CodeEditor';
import { runCode } from '@/lib/judge0';
import { getLanguageId } from '@/lib/language-mapping';
import { useAuth } from '@/context/AuthContext';
import { useNotes } from '@/context/NotesContext';
import { useToast } from '@/hooks/use-toast';
import {
  Play,
  Loader2,
  BookmarkPlus,
  Save,
  Trash2,
  RotateCcw,
  Terminal,
  Code2,
} from 'lucide-react';

interface Boilerplate {
  id: string;
  name: string;
  language: string;
  code: string;
}

const DEFAULT_BOILERPLATES: Record<string, string> = {
  java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        System.out.println("Hello from CodeNote Scratchpad!");
    }
}`,
  javascript: `// Quick JavaScript Scratchpad
console.log("Hello from CodeNote Scratchpad!");
`,
  python: `# Quick Python Scratchpad
print("Hello from CodeNote Scratchpad!")
`,
  cpp: `#include <iostream>
using namespace std;

int main() {
    cout << "Hello from CodeNote Scratchpad!" << endl;
    return 0;
}`,
  c: `#include <stdio.h>

int main() {
    printf("Hello from CodeNote Scratchpad!\\n");
    return 0;
}`,
};

interface QuickCodeScratchpadModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function QuickCodeScratchpadModal({
  open,
  onOpenChange,
}: QuickCodeScratchpadModalProps) {
  const { user } = useAuth();
  const { activeTopic, addNote } = useNotes();
  const { toast } = useToast();

  const [language, setLanguage] = useState<string>('java');
  const [code, setCode] = useState<string>(DEFAULT_BOILERPLATES.java);
  const [output, setOutput] = useState<string>('');
  const [isRunning, setIsRunning] = useState(false);
  const [savedBoilerplates, setSavedBoilerplates] = useState<Boilerplate[]>([]);
  const [newBpName, setNewBpName] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [showSaveNote, setShowSaveNote] = useState(false);
  const [showSaveBp, setShowSaveBp] = useState(false);

  const storageKey = `codenote_scratchpad_boilerplates_${user?.uid || 'guest'}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setSavedBoilerplates(JSON.parse(raw));
    } catch {}
  }, [storageKey]);

  const monacoOptions = useMemo(
    () => ({
      fontSize: 13,
      minimap: { enabled: false },
      quickSuggestions: true,
      suggestOnTriggerCharacters: true,
      autoClosingBrackets: 'always' as const,
      autoClosingQuotes: 'always' as const,
      tabCompletion: 'on' as const,
      formatOnType: true,
      formatOnPaste: true,
      wordWrap: 'on' as const,
      scrollBeyondLastLine: false,
    }),
    []
  );

  const handleLanguageChange = (nextLang: string) => {
    setLanguage(nextLang);
    setCode(DEFAULT_BOILERPLATES[nextLang] || '');
    setOutput('');
  };

  const handleRun = async () => {
    setIsRunning(true);
    setOutput('');
    const langId = getLanguageId(language);
    if (!langId) {
      setOutput(`Unsupported language: ${language}`);
      setIsRunning(false);
      return;
    }
    try {
      const result = await runCode(langId, code);
      if (result.stdout) {
        setOutput(result.stdout);
      } else if (result.compile_output) {
        setOutput(`Compilation Error:\n${result.compile_output}`);
      } else if (result.stderr) {
        setOutput(`Error (${result.status.description}):\n${result.stderr}`);
      } else {
        setOutput('Execution finished with no output.');
      }
    } catch (err: any) {
      setOutput(`Execution failed: ${err?.message || 'Unknown error'}`);
    } finally {
      setIsRunning(false);
    }
  };

  const handleSaveBoilerplate = () => {
    if (!newBpName.trim()) return;
    const bp: Boilerplate = {
      id: `bp_${Date.now()}`,
      name: newBpName.trim(),
      language,
      code,
    };
    const next = [bp, ...savedBoilerplates];
    setSavedBoilerplates(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {}
    setNewBpName('');
    setShowSaveBp(false);
    toast({ title: 'Boilerplate saved', description: `"${bp.name}" added to your saved templates.` });
  };

  const handleDeleteBoilerplate = (id: string) => {
    const next = savedBoilerplates.filter((b) => b.id !== id);
    setSavedBoilerplates(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {}
  };

  const handleSaveAsNote = async () => {
    if (!activeTopic) {
      toast({
        variant: 'destructive',
        title: 'No topic open',
        description: 'Open a topic first to save this scratchpad as a note.',
      });
      return;
    }
    const title = noteTitle.trim() || `Scratchpad (${language})`;
    await addNote({
      title,
      type: 'code',
      language,
      content: code,
      parentId: null,
    });
    setNoteTitle('');
    setShowSaveNote(false);
    toast({ title: 'Saved to topic', description: `"${title}" added to ${activeTopic.name}.` });
  };

  const handleDiscard = () => {
    setCode(DEFAULT_BOILERPLATES[language] || '');
    setOutput('');
    setShowSaveNote(false);
    setShowSaveBp(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl w-[95vw] h-[85vh] p-0 gap-0 flex flex-col rounded-2xl border-border dark:border-[#23344C] bg-card dark:bg-[#0D1727] overflow-hidden">
        <DialogHeader className="px-4 py-3 border-b border-border dark:border-[#23344C] flex flex-row items-center justify-between space-y-0 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-primary/15 border border-primary/30 text-primary flex items-center justify-center shrink-0">
              <Code2 className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle className="text-sm font-semibold">Quick Code Scratchpad</DialogTitle>
              <DialogDescription className="text-[11px] text-muted-foreground">
                Test ideas with autofill, save boilerplates, run locally, or save to a note.
              </DialogDescription>
            </div>
          </div>

          <div className="flex items-center gap-2 pr-6">
            <select
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value)}
              aria-label="Scratchpad language"
              className="h-8 px-2.5 rounded-lg border border-border dark:border-[#23344C] bg-background/70 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="java">Java</option>
              <option value="javascript">JavaScript</option>
              <option value="python">Python</option>
              <option value="cpp">C++</option>
              <option value="c">C</option>
            </select>

            <Button
              type="button"
              size="sm"
              onClick={handleRun}
              disabled={isRunning}
              className="h-8 px-3 text-xs gap-1.5 rounded-lg"
            >
              {isRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5 fill-current" />}
              <span>{isRunning ? 'Running...' : 'Run'}</span>
            </Button>
          </div>
        </DialogHeader>

        {/* Boilerplate Toolbar */}
        <div className="px-4 py-2 border-b border-border/60 dark:border-[#23344C] bg-muted/20 dark:bg-[#111C2E] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-muted-foreground mr-1">Boilerplates:</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCode(DEFAULT_BOILERPLATES[language] || '')}
              className="h-6 px-2 text-[11px] rounded-md"
            >
              <RotateCcw className="h-3 w-3 mr-1" /> Default
            </Button>
            {savedBoilerplates.map((bp) => (
              <div key={bp.id} className="inline-flex items-center rounded-md border border-border/70 bg-background/60 overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setLanguage(bp.language);
                    setCode(bp.code);
                  }}
                  className="px-2 py-0.5 text-[11px] text-foreground hover:bg-muted/60"
                  title={`Load ${bp.name} (${bp.language})`}
                >
                  {bp.name}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteBoilerplate(bp.id)}
                  className="px-1 py-0.5 text-muted-foreground hover:text-destructive border-l border-border/60"
                  title={`Delete ${bp.name}`}
                >
                  <Trash2 className="h-2.5 w-2.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {showSaveBp ? (
              <div className="flex items-center gap-1">
                <Input
                  value={newBpName}
                  onChange={(e) => setNewBpName(e.target.value)}
                  placeholder="Template name..."
                  className="h-6 w-32 text-[11px] px-2"
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveBoilerplate()}
                />
                <Button size="sm" onClick={handleSaveBoilerplate} className="h-6 px-2 text-[11px]">
                  Save
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowSaveBp(true);
                  setShowSaveNote(false);
                }}
                className="h-6 px-2 text-[11px] gap-1"
              >
                <BookmarkPlus className="h-3 w-3" /> Save Boilerplate
              </Button>
            )}
          </div>
        </div>

        {/* Editor Area */}
        <div className="flex-1 min-h-0">
          <CodeEditor
            language={language}
            value={code}
            onChange={(val) => setCode(val || '')}
            options={monacoOptions}
          />
        </div>

        {/* Output Panel */}
        <div className="h-[140px] shrink-0 border-t border-border dark:border-[#23344C] bg-muted/40 dark:bg-[#0B1220] flex flex-col">
          <div className="px-3 py-1.5 border-b border-border/60 dark:border-[#23344C] flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Terminal className="h-3 w-3" />
            <span>Output</span>
          </div>
          <pre className="flex-1 overflow-auto p-3 font-mono text-xs text-foreground whitespace-pre-wrap">
            {output || '(Click Run to execute your code)'}
          </pre>
        </div>

        {/* Footer Actions: Save to Note / Discard */}
        <div className="px-4 py-2.5 border-t border-border dark:border-[#23344C] bg-card dark:bg-[#0D1727] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <Button type="button" variant="ghost" size="sm" onClick={handleDiscard} className="h-8 text-xs text-muted-foreground hover:text-destructive">
            Discard &amp; Close
          </Button>

          <div className="flex items-center gap-2">
            {showSaveNote ? (
              <div className="flex items-center gap-1.5">
                <Input
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Note title..."
                  className="h-8 w-44 text-xs"
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveAsNote()}
                />
                <Button size="sm" onClick={handleSaveAsNote} className="h-8 text-xs">
                  Save Note
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowSaveNote(true);
                  setShowSaveBp(false);
                }}
                className="h-8 text-xs gap-1.5"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{activeTopic ? `Save to ${activeTopic.name}` : 'Save as Note'}</span>
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

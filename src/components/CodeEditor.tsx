
'use client';

import React, { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import Editor, { OnChange, OnMount, loader } from '@monaco-editor/react';
import type * as monaco from 'monaco-editor';
import { useTheme } from 'next-themes';
import { Skeleton } from './ui/skeleton';

// We only need to define the theme once.
let nightOwlThemeDefined = false;

interface CodeEditorProps {
  language?: string;
  value: string;
  onChange?: OnChange;
  options?: monaco.editor.IStandaloneEditorConstructionOptions;
  isMobile?: boolean;
  activeLine?: number;
}

export interface CodeEditorHandle {
  formatDocument: () => void;
}

/**
 * Clean brace-based formatter for C-style languages (Java, C, C++, C#, JS/TS)
 * when Monaco doesn't have a built-in language-server formatter for that language.
 */
function formatBraceCode(code: string): string {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  let indent = 0;
  const formatted: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (formatted.length > 0 && formatted[formatted.length - 1] !== '') {
        formatted.push('');
      }
      continue;
    }

    // Decrease indent before closing brace
    const leadingCloses = trimmed.match(/^\}+/);
    if (leadingCloses) {
      indent = Math.max(0, indent - leadingCloses[0].length);
    }

    formatted.push('  '.repeat(indent) + trimmed);

    // Count net braces on this line (ignoring strings/comments roughly)
    const stripped = trimmed.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/.*$/g, '');
    const opens = (stripped.match(/\{/g) || []).length;
    const closes = (stripped.match(/\}/g) || []).length;
    const net = opens - closes - (leadingCloses ? leadingCloses[0].length : 0);
    // If line had leadingCloses, we already subtracted them before pushing
    indent = Math.max(0, indent + net + (leadingCloses ? leadingCloses[0].length : 0) - (leadingCloses ? leadingCloses[0].length : 0));
  }

  return formatted.join('\n').trimEnd() + '\n';
}

export const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(function CodeEditor(
  { language, value, onChange, options, isMobile = false, activeLine },
  ref
) {
  const { theme } = useTheme();
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof monaco | null>(null);
  const decorationsRef = useRef<string[]>([]);

  const handleMount: OnMount = (editor, monacoInstance) => {
    editorRef.current = editor;
    monacoRef.current = monacoInstance;
  };

  useImperativeHandle(ref, () => ({
    formatDocument: async () => {
      const editor = editorRef.current;
      if (!editor) return;

      const before = editor.getValue();
      const action = editor.getAction('editor.action.formatDocument');
      if (action) {
        await action.run();
      }

      // If Monaco's built-in formatter didn't change anything (e.g. Java/C++), use brace formatter
      const after = editor.getValue();
      if (after === before) {
        const lang = (language || '').toLowerCase();
        if (lang !== 'python') {
          const formatted = formatBraceCode(before);
          if (formatted !== before) {
            editor.setValue(formatted);
          }
        }
      }
    },
  }), [language]);

  useEffect(() => {
    const editor = editorRef.current;
    const monacoInstance = monacoRef.current;
    if (!editor || !monacoInstance) return;

    if (activeLine && activeLine > 0) {
      decorationsRef.current = editor.deltaDecorations(decorationsRef.current, [
        {
          range: new monacoInstance.Range(activeLine, 1, activeLine, 1),
          options: {
            isWholeLine: true,
            className: 'bg-primary/20 border-l-2 border-primary',
          },
        },
      ]);
      editor.revealLineInCenterIfOutsideViewport(activeLine);
    } else {
      decorationsRef.current = editor.deltaDecorations(decorationsRef.current, []);
    }
  }, [activeLine, value]);

  useEffect(() => {
    // This code will only run on the client side.
    if (!nightOwlThemeDefined) {
      loader.init().then((monaco) => {
        try {
          const nightOwlTheme = require('monaco-themes/themes/Night Owl.json');
          monaco.editor.defineTheme('night-owl', nightOwlTheme);
          nightOwlThemeDefined = true;
        } catch (error) {
          console.error("Failed to load Monaco theme:", error);
        }
      });
    }
  }, []);

  const finalTheme = theme === 'dark' ? 'night-owl' : 'light';

  const defaultOptions: monaco.editor.IStandaloneEditorConstructionOptions = {
    minimap: { enabled: !isMobile },
    fontSize: 14,
    lineNumbers: 'on',
    roundedSelection: false,
    scrollBeyondLastLine: false,
    readOnly: false,
    automaticLayout: true,
    wordWrap: 'on',
  };

  const mobileOptions: monaco.editor.IStandaloneEditorConstructionOptions = isMobile ? {
      // Add any mobile-specific overrides here, e.g., smaller font size if needed
  } : {};

  const finalOptions = { ...defaultOptions, ...options, ...mobileOptions };

  return (
    <div className={isMobile ? "h-[50vh] max-h-[50vh]" : "h-full"}>
        <Editor
            height="100%"
            language={language}
            value={value}
            onChange={onChange}
            onMount={handleMount}
            theme={finalTheme}
            loading={<Skeleton className="h-full w-full" />}
            options={finalOptions}
        />
    </div>
  );
});

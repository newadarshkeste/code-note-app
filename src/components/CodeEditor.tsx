
'use client';

import React, { useEffect, useRef } from 'react';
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

export function CodeEditor({ language, value, onChange, options, isMobile = false, activeLine }: CodeEditorProps) {
  const { theme } = useTheme();
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof monaco | null>(null);
  const decorationsRef = useRef<string[]>([]);

  const handleMount: OnMount = (editor, monacoInstance) => {
    editorRef.current = editor;
    monacoRef.current = monacoInstance;
  };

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
}

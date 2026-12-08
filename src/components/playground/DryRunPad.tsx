'use client';

import React, { useState, useEffect } from 'react';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Trash2, FileText } from 'lucide-react';

export function DryRunPad() {
  const [text, setText] = useState('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('codenote_dry_run_pad');
      if (saved) setText(saved);
    } catch {}
  }, []);

  const handleChange = (val: string) => {
    setText(val);
    try {
      localStorage.setItem('codenote_dry_run_pad', val);
    } catch {}
  };

  return (
    <div className="h-full w-full flex flex-col bg-background p-4 sm:p-6 max-w-4xl mx-auto space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            <span>Dry-Run &amp; Edge Case Scratchpad</span>
          </h2>
          <p className="text-xs text-muted-foreground">
            Auto-saved locally. Great for tracing inputs, edge cases, and interview thoughts.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => handleChange('')}
          disabled={!text}
          className="h-8 text-xs gap-1.5"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Clear</span>
        </Button>
      </div>

      <Textarea
        value={text}
        onChange={(e) => handleChange(e.target.value)}
        placeholder="Trace your dry run here...&#10;&#10;Example:&#10;arr = [8, 3, 5, 2]&#10;low = 0, high = 3 -> mid = 1"
        className="flex-1 min-h-[300px] font-mono text-xs leading-relaxed bg-card/60 border-border rounded-xl p-4 resize-none"
      />
    </div>
  );
}

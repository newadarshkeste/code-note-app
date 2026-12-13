'use client';

import React, { useState } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Blocks, Search, Plus, Copy, Check } from 'lucide-react';

export interface DsaSnippet {
  id: string;
  title: string;
  category: 'Arrays & Pointers' | 'Loops & Window' | 'Sorting & Partition';
  description: string;
  code: string;
}

const DSA_SNIPPETS: DsaSnippet[] = [
  {
    id: 'swap',
    title: 'Swap Two Elements',
    category: 'Arrays & Pointers',
    description: 'Classic 3-line temp swap used in Bubble, Selection, Quick, and Dutch Flag.',
    code: `int temp = arr[i];\narr[i] = arr[j];\narr[j] = temp;`,
  },
  {
    id: 'find-min',
    title: 'Find Minimum Index',
    category: 'Arrays & Pointers',
    description: 'Scan from i+1 to n-1 to locate the smallest element.',
    code: `int minIdx = i;\nfor (int j = i + 1; j < arr.length; j++) {\n    if (arr[j] < arr[minIdx]) {\n        minIdx = j;\n    }\n}`,
  },
  {
    id: 'two-pointer-reverse',
    title: 'Reverse Array (Two Pointers)',
    category: 'Arrays & Pointers',
    description: 'In-place reversal using left and right pointers.',
    code: `int left = 0;\nint right = arr.length - 1;\nwhile (left < right) {\n    int temp = arr[left];\n    arr[left] = arr[right];\n    arr[right] = temp;\n    left++;\n    right--;\n}`,
  },
  {
    id: 'prefix-sum',
    title: 'Build Prefix Sum Array',
    category: 'Arrays & Pointers',
    description: 'Precompute cumulative sums for O(1) range queries.',
    code: `int[] prefix = new int[arr.length];\nprefix[0] = arr[0];\nfor (int i = 1; i < arr.length; i++) {\n    prefix[i] = prefix[i - 1] + arr[i];\n}`,
  },
  {
    id: 'binary-search',
    title: 'Binary Search Loop',
    category: 'Arrays & Pointers',
    description: 'Standard O(log n) search on a sorted array.',
    code: `int low = 0;\nint high = arr.length - 1;\nwhile (low <= high) {\n    int mid = low + (high - low) / 2;\n    if (arr[mid] == target) {\n        break;\n    } else if (arr[mid] < target) {\n        low = mid + 1;\n    } else {\n        high = mid - 1;\n    }\n}`,
  },
  {
    id: 'nested-pairs',
    title: 'All Pairs Nested Loop',
    category: 'Loops & Window',
    description: 'Compare every pair (i, j) where i < j.',
    code: `for (int i = 0; i < arr.length - 1; i++) {\n    for (int j = i + 1; j < arr.length; j++) {\n        if (arr[i] > arr[j]) {\n            // compare or swap\n        }\n    }\n}`,
  },
  {
    id: 'sliding-window',
    title: 'Fixed Sliding Window (size k)',
    category: 'Loops & Window',
    description: 'Maintain a running window sum of size k in O(n).',
    code: `int windowSum = 0;\nfor (int i = 0; i < arr.length; i++) {\n    windowSum = windowSum + arr[i];\n    if (i >= k - 1) {\n        // process windowSum\n        windowSum = windowSum - arr[i - (k - 1)];\n    }\n}`,
  },
  {
    id: 'insertion-shift',
    title: 'Insertion Shift (While Loop)',
    category: 'Sorting & Partition',
    description: 'Shift larger elements right to insert key in sorted order.',
    code: `int key = arr[i];\nint j = i - 1;\nwhile (j >= 0 && arr[j] > key) {\n    arr[j + 1] = arr[j];\n    j = j - 1;\n}\narr[j + 1] = key;`,
  },
];

interface DsaSnippetsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsertSnippet: (code: string) => void;
}

export function DsaSnippetsDrawer({
  open,
  onOpenChange,
  onInsertSnippet,
}: DsaSnippetsDrawerProps) {
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = DSA_SNIPPETS.filter(
    (s) =>
      s.title.toLowerCase().includes(query.toLowerCase()) ||
      s.category.toLowerCase().includes(query.toLowerCase()) ||
      s.description.toLowerCase().includes(query.toLowerCase())
  );

  const handleCopy = (s: DsaSnippet) => {
    navigator.clipboard?.writeText(s.code);
    setCopiedId(s.id);
    setTimeout(() => setCopiedId(null), 1200);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:w-[460px] sm:max-w-none p-0 flex flex-col bg-card border-l border-border">
        <SheetHeader className="p-4 border-b border-border/80 text-left">
          <SheetTitle className="flex items-center gap-2 text-base font-semibold">
            <Blocks className="h-4 w-4 text-primary" />
            <span>DSA Building-Block Snippets</span>
          </SheetTitle>
          <SheetDescription className="text-xs">
            Combine these core atomic snippets to solve 99% of array &amp; sorting problems.
          </SheetDescription>
          <div className="relative pt-2">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 mt-1 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search snippets (swap, binary search, window)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-8 h-8 text-xs bg-background"
            />
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1 min-h-0 p-4">
          <div className="space-y-3">
            {filtered.map((s) => (
              <div
                key={s.id}
                className="p-3.5 rounded-xl border border-border/80 bg-background/60 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-semibold text-foreground">{s.title}</h4>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{s.description}</p>
                  </div>
                  <Badge variant="secondary" className="text-[10px] shrink-0">
                    {s.category}
                  </Badge>
                </div>

                <pre className="p-2.5 rounded-lg bg-muted/50 border border-border/60 font-mono text-[11px] overflow-x-auto text-foreground">
                  <code>{s.code}</code>
                </pre>

                <div className="flex items-center justify-end gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleCopy(s)}
                    className="h-7 px-2 text-xs gap-1"
                  >
                    {copiedId === s.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedId === s.id ? 'Copied' : 'Copy'}</span>
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      onInsertSnippet(s.code);
                      onOpenChange(false);
                    }}
                    className="h-7 px-2.5 text-xs gap-1"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Insert</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

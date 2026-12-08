'use client';

import React, { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, Zap, Layers } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

const COMPLEXITY_DATA = [
  { name: 'Binary Search', category: 'Searching', time: 'O(log n)', space: 'O(1)', note: 'Requires sorted array' },
  { name: 'Two Pointers', category: 'Array', time: 'O(n)', space: 'O(1)', note: 'Pairs, palindromes, partitioning' },
  { name: 'Sliding Window', category: 'Array / String', time: 'O(n)', space: 'O(k)', note: 'Subarrays / substrings' },
  { name: 'Merge Sort', category: 'Sorting', time: 'O(n log n)', space: 'O(n)', note: 'Stable divide & conquer' },
  { name: 'Quick Sort', category: 'Sorting', time: 'O(n log n) avg', space: 'O(log n)', note: 'In-place, O(n²) worst' },
  { name: 'Insertion Sort', category: 'Sorting', time: 'O(n²)', space: 'O(1)', note: 'Fast on nearly sorted arrays' },
  { name: 'BFS / DFS', category: 'Graph / Tree', time: 'O(V + E)', space: 'O(V)', note: 'Shortest path (BFS) / traversal' },
  { name: 'Dijkstra', category: 'Graph', time: 'O((V + E) log V)', space: 'O(V)', note: 'Non-negative edge weights' },
  { name: '0/1 Knapsack (DP)', category: 'Dynamic Programming', time: 'O(n × W)', space: 'O(W)', note: 'Space-optimized 1D DP' },
  { name: 'Trie Insert / Search', category: 'Tree', time: 'O(L)', space: 'O(N × L)', note: 'L = word length' },
];

export function BigOCheatSheet() {
  const [query, setQuery] = useState('');

  const filtered = COMPLEXITY_DATA.filter(
    (item) =>
      item.name.toLowerCase().includes(query.toLowerCase()) ||
      item.category.toLowerCase().includes(query.toLowerCase()) ||
      item.note.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="h-full w-full flex flex-col bg-background p-4 sm:p-6 max-w-5xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Zap className="h-4 w-4 text-primary" />
            <span>Big-O &amp; DSA Patterns Reference</span>
          </h2>
          <p className="text-xs text-muted-foreground">
            Quick time &amp; space complexity lookup for interviews and practice.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Filter algorithms..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-8 h-8 text-xs bg-card"
          />
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-4">
          {filtered.map((item) => (
            <div
              key={item.name}
              className="p-3.5 rounded-xl border border-border/80 bg-card/60 flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{item.name}</h3>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{item.note}</p>
                </div>
                <Badge variant="secondary" className="text-[10px] shrink-0">
                  {item.category}
                </Badge>
              </div>
              <div className="flex items-center gap-2 pt-1 font-mono text-[11px]">
                <span className="px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                  Time: {item.time}
                </span>
                <span className="px-2 py-0.5 rounded bg-muted text-foreground border border-border/60">
                  Space: {item.space}
                </span>
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}

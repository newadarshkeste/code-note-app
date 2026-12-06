'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  SkipForward, 
  SkipBack, 
  Plus, 
  Shuffle, 
  AlertCircle,
  Code2,
  SlidersHorizontal,
  Compass,
  ArrowUpDown,
  Search as SearchIcon,
  HelpCircle,
  FileCode,
  CheckCircle2,
  Terminal,
  Layers,
  Sparkles,
  Info
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { CodeEditor } from '@/components/CodeEditor';
import {
  runJavaVisualizer,
  JavaTraceEvent,
  JavaExecutionResult,
} from '@/lib/javaAstInterpreter';

export type BuiltinAlgorithm = 'bubble-sort' | 'linear-search' | 'binary-search';
export type PlaygroundMode = 'guided' | 'code-visualizer';
export type SortOrder = 'asc' | 'desc';

export interface GuidedSimulationStep {
  array: number[];
  comparingIndices: number[];
  swappingIndices: number[];
  sortedIndices: number[];
  pointers: { name: string; index: number; color?: string }[];
  description: string;
  codeLine: number;
}

const BUILTIN_PSEUDOCODE: Record<BuiltinAlgorithm, string[]> = {
  'bubble-sort': [
    'for i = 0 to n-1:',
    '  for j = 0 to n-i-1:',
    '    if arr[j] > arr[j+1]:',
    '      swap(arr[j], arr[j+1])',
    '  mark arr[n-i-1] as sorted',
    'return sorted array',
  ],
  'linear-search': [
    'for i = 0 to n-1:',
    '  if arr[i] == target:',
    '    return index i',
    'return -1 (not found)',
  ],
  'binary-search': [
    'left = 0, right = n-1',
    'while left <= right:',
    '  mid = floor((left + right) / 2)',
    '  if arr[mid] == target: return mid',
    '  else if arr[mid] < target: left = mid + 1',
    '  else: right = mid - 1',
    'return -1 (not found)',
  ],
};

const DEFAULT_JAVA_EXAMPLE = `import java.util.Arrays;

public class Main {
    public static void swap(int[] arr, int i, int j) {
        int temp = arr[i];
        arr[i] = arr[j];
        arr[j] = temp;
    }

    public static void main(String[] args) {
        int[] arr = {0, 2, 2, 1, 1, 0};
        int low = 0;
        int mid = 0;
        int high = arr.length - 1;

        while (mid <= high) {
            if (arr[mid] == 0) {
                swap(arr, low, mid);
                low++;
                mid++;
            } else if (arr[mid] == 1) {
                mid++;
            } else {
                swap(arr, mid, high);
                high--;
            }
        }

        System.out.println(Arrays.toString(arr));
    }
}`;

const SELECTION_SORT_JAVA = `import java.util.Arrays;

public class Main {
    public static void main(String[] args) {
        int[] arr = {64, 25, 12, 22, 11};
        int n = arr.length;

        for (int i = 0; i < n - 1; i++) {
            int minIdx = i;
            for (int j = i + 1; j < n; j++) {
                if (arr[j] < arr[minIdx]) {
                    minIdx = j;
                }
            }
            int temp = arr[minIdx];
            arr[minIdx] = arr[i];
            arr[i] = temp;
        }

        System.out.println(Arrays.toString(arr));
    }
}`;

const TWO_SUM_JAVA = `import java.util.Arrays;

public class Main {
    public static void main(String[] args) {
        int[] arr = {2, 7, 11, 15};
        int target = 9;
        int left = 0;
        int right = arr.length - 1;
        int found = 0;

        while (left < right) {
            int sum = arr[left] + arr[right];
            if (sum == target) {
                found = 1;
                break;
            } else if (sum < target) {
                left++;
            } else {
                right--;
            }
        }

        System.out.println(Arrays.toString(arr));
    }
}`;

export function ArrayPlayground() {
  // Mode Selection: 'guided' or 'code-visualizer'
  const [mode, setMode] = useState<PlaygroundMode>('code-visualizer');

  // Guided Mode State (User Editable Inputs)
  const [guidedElements, setGuidedElements] = useState<number[]>([45, 12, 89, 34, 7, 23]);
  const [guidedInputVal, setGuidedInputVal] = useState('');
  const [guidedAlgorithm, setGuidedAlgorithm] = useState<BuiltinAlgorithm>('bubble-sort');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [targetValue, setTargetValue] = useState<number>(34);

  // Code Visualizer State (Real Java Source Code)
  const [javaSource, setJavaSource] = useState<string>(DEFAULT_JAVA_EXAMPLE);
  const [javaExecution, setJavaExecution] = useState<JavaExecutionResult | null>(null);

  // Playback Controls State
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(700);

  // Guided Mode Generated Trace
  const [guidedSteps, setGuidedSteps] = useState<GuidedSimulationStep[]>([]);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);

  // ---------------------------------------------------------------------------
  // GENERATE GUIDED TRACE (When in Guided Mode)
  // ---------------------------------------------------------------------------
  const regenerateGuidedTrace = () => {
    setIsPlaying(false);
    setInfoNotice(null);

    if (guidedElements.length === 0) {
      setGuidedSteps([]);
      setCurrentStepIndex(0);
      return;
    }

    const trace: GuidedSimulationStep[] = [];

    if (guidedAlgorithm === 'bubble-sort') {
      const arr = [...guidedElements];
      const n = arr.length;
      const sorted: number[] = [];

      trace.push({
        array: [...arr],
        comparingIndices: [],
        swappingIndices: [],
        sortedIndices: [],
        pointers: [],
        description: `Starting Bubble Sort (${sortOrder.toUpperCase()}) with ${n} elements.`,
        codeLine: 1,
      });

      for (let i = 0; i < n - 1; i++) {
        for (let j = 0; j < n - i - 1; j++) {
          trace.push({
            array: [...arr],
            comparingIndices: [j, j + 1],
            swappingIndices: [],
            sortedIndices: [...sorted],
            pointers: [
              { name: 'j', index: j, color: 'text-amber-500' },
              { name: 'j+1', index: j + 1, color: 'text-blue-500' },
            ],
            description: `Comparing arr[${j}] (${arr[j]}) and arr[${j + 1}] (${arr[j + 1]}).`,
            codeLine: 3,
          });

          const shouldSwap = sortOrder === 'asc' ? arr[j] > arr[j + 1] : arr[j] < arr[j + 1];

          if (shouldSwap) {
            const temp = arr[j];
            arr[j] = arr[j + 1];
            arr[j + 1] = temp;

            trace.push({
              array: [...arr],
              comparingIndices: [],
              swappingIndices: [j, j + 1],
              sortedIndices: [...sorted],
              pointers: [
                { name: 'j', index: j, color: 'text-amber-500' },
                { name: 'j+1', index: j + 1, color: 'text-blue-500' },
              ],
              description: `Swapped arr[${j}] and arr[${j + 1}] for ${sortOrder} order.`,
              codeLine: 4,
            });
          }
        }
        sorted.push(n - i - 1);
        trace.push({
          array: [...arr],
          comparingIndices: [],
          swappingIndices: [],
          sortedIndices: [...sorted],
          pointers: [],
          description: `Element at index ${n - i - 1} (${arr[n - i - 1]}) placed in final position.`,
          codeLine: 5,
        });
      }
      sorted.push(0);
      trace.push({
        array: [...arr],
        comparingIndices: [],
        swappingIndices: [],
        sortedIndices: Array.from({ length: n }, (_, k) => k),
        pointers: [],
        description: `Array is fully sorted in ${sortOrder.toUpperCase()} order!`,
        codeLine: 6,
      });
    } else if (guidedAlgorithm === 'linear-search') {
      const arr = [...guidedElements];
      const target = targetValue;
      let foundIndex = -1;

      trace.push({
        array: [...arr],
        comparingIndices: [],
        swappingIndices: [],
        sortedIndices: [],
        pointers: [],
        description: `Scanning array sequentially to find target: ${target}.`,
        codeLine: 1,
      });

      for (let i = 0; i < arr.length; i++) {
        trace.push({
          array: [...arr],
          comparingIndices: [i],
          swappingIndices: [],
          sortedIndices: [],
          pointers: [{ name: 'i', index: i, color: 'text-amber-500' }],
          description: `Index ${i}: arr[${i}] = ${arr[i]}. Compare with target ${target}.`,
          codeLine: 2,
        });

        if (arr[i] === target) {
          foundIndex = i;
          trace.push({
            array: [...arr],
            comparingIndices: [],
            swappingIndices: [],
            sortedIndices: [i],
            pointers: [{ name: 'Found', index: i, color: 'text-emerald-500' }],
            description: `Target ${target} located at index ${i}!`,
            codeLine: 3,
          });
          break;
        }
      }

      if (foundIndex === -1) {
        trace.push({
          array: [...arr],
          comparingIndices: [],
          swappingIndices: [],
          sortedIndices: [],
          pointers: [],
          description: `Target ${target} was not found after checking all ${arr.length} elements.`,
          codeLine: 4,
        });
      }
    } else if (guidedAlgorithm === 'binary-search') {
      const isSorted = guidedElements.every((v, idx, a) => idx === 0 || a[idx - 1] <= v);
      let arr = [...guidedElements];
      if (!isSorted) {
        setInfoNotice('Binary search requires ascending sorted values. Values are auto-sorted for this simulation.');
        arr = arr.sort((a, b) => a - b);
      }

      let left = 0;
      let right = arr.length - 1;
      let found = false;

      trace.push({
        array: [...arr],
        comparingIndices: [],
        swappingIndices: [],
        sortedIndices: [],
        pointers: [
          { name: 'left', index: left, color: 'text-blue-500' },
          { name: 'right', index: right, color: 'text-purple-500' },
        ],
        description: `Starting Binary Search for target ${targetValue} in range [${left}, ${right}].`,
        codeLine: 1,
      });

      while (left <= right) {
        const mid = Math.floor((left + right) / 2);
        trace.push({
          array: [...arr],
          comparingIndices: [mid],
          swappingIndices: [],
          sortedIndices: [],
          pointers: [
            { name: 'left', index: left, color: 'text-blue-500' },
            { name: 'mid', index: mid, color: 'text-amber-500' },
            { name: 'right', index: right, color: 'text-purple-500' },
          ],
          description: `Midpoint index = (${left} + ${right}) / 2 = ${mid}. Comparing arr[${mid}] (${arr[mid]}) with ${targetValue}.`,
          codeLine: 3,
        });

        if (arr[mid] === targetValue) {
          trace.push({
            array: [...arr],
            comparingIndices: [],
            swappingIndices: [],
            sortedIndices: [mid],
            pointers: [{ name: 'Target', index: mid, color: 'text-emerald-500' }],
            description: `Target ${targetValue} found at index ${mid}!`,
            codeLine: 4,
          });
          found = true;
          break;
        } else if (arr[mid] < targetValue) {
          trace.push({
            array: [...arr],
            comparingIndices: [],
            swappingIndices: [],
            sortedIndices: [],
            pointers: [
              { name: 'left', index: Math.min(arr.length - 1, mid + 1), color: 'text-blue-500' },
              { name: 'right', index: right, color: 'text-purple-500' },
            ],
            description: `arr[${mid}] (${arr[mid]}) < ${targetValue}. Searching right partition: left = ${mid + 1}.`,
            codeLine: 5,
          });
          left = mid + 1;
        } else {
          trace.push({
            array: [...arr],
            comparingIndices: [],
            swappingIndices: [],
            sortedIndices: [],
            pointers: [
              { name: 'left', index: left, color: 'text-blue-500' },
              { name: 'right', index: Math.max(0, mid - 1), color: 'text-purple-500' },
            ],
            description: `arr[${mid}] (${arr[mid]}) > ${targetValue}. Searching left partition: right = ${mid - 1}.`,
            codeLine: 6,
          });
          right = mid - 1;
        }
      }

      if (!found) {
        trace.push({
          array: [...arr],
          comparingIndices: [],
          swappingIndices: [],
          sortedIndices: [],
          pointers: [],
          description: `Target ${targetValue} not present in array (left > right).`,
          codeLine: 7,
        });
      }
    }

    setGuidedSteps(trace);
    setCurrentStepIndex(0);
  };

  // ---------------------------------------------------------------------------
  // RUN JAVA CODE VISUALIZATION (Real AST Interpreter)
  // ---------------------------------------------------------------------------
  const executeJavaSource = (sourceToRun: string = javaSource) => {
    setIsPlaying(false);
    const result = runJavaVisualizer(sourceToRun);
    setJavaExecution(result);
    setCurrentStepIndex(0);
  };

  // Initial and reactive effects
  useEffect(() => {
    if (mode === 'guided') {
      regenerateGuidedTrace();
    } else {
      executeJavaSource(javaSource);
    }
  }, [mode, guidedElements, guidedAlgorithm, sortOrder, targetValue]);

  // When javaSource is edited, invalidate playback and rerun trace
  const handleJavaSourceChange = (newCode?: string) => {
    const val = newCode || '';
    setJavaSource(val);
    executeJavaSource(val);
  };

  // Synchronize array editor in Code Visualizer mode with Java source
  const updateJavaSourceArray = (newArr: number[]) => {
    // Replace array initializer like `int[] arr = {...};` in the source
    const regex = /(int\[\]\s+arr\s*=\s*)\{[^}]*\}/;
    if (regex.test(javaSource)) {
      const updatedCode = javaSource.replace(regex, `$1{${newArr.join(', ')}}`);
      setJavaSource(updatedCode);
      executeJavaSource(updatedCode);
    }
  };

  // Playback timer ticker
  const activeStepsCount = mode === 'guided' 
    ? guidedSteps.length 
    : (javaExecution?.success ? javaExecution.events.length : 0);

  useEffect(() => {
    let timer: any = null;
    if (isPlaying && activeStepsCount > 0) {
      timer = setInterval(() => {
        setCurrentStepIndex((prev) => {
          if (prev >= activeStepsCount - 1) {
            setIsPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, speedMs);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying, activeStepsCount, speedMs]);

  // Current Step Normalization
  const currentJavaEvent: JavaTraceEvent | undefined = (
    mode === 'code-visualizer' && javaExecution?.success && javaExecution.events.length > 0
  ) ? javaExecution.events[Math.min(currentStepIndex, javaExecution.events.length - 1)] : undefined;

  const currentGuidedStep: GuidedSimulationStep | undefined = (
    mode === 'guided' && guidedSteps.length > 0
  ) ? guidedSteps[Math.min(currentStepIndex, guidedSteps.length - 1)] : undefined;

  // Active Array State to display
  const displayArray: number[] = useMemo(() => {
    if (mode === 'guided') {
      return currentGuidedStep ? currentGuidedStep.array : guidedElements;
    }
    if (currentJavaEvent && currentJavaEvent.arrayState) {
      return currentJavaEvent.arrayState;
    }
    return [];
  }, [mode, currentGuidedStep, guidedElements, currentJavaEvent]);

  // Active Pointers
  const activePointers = useMemo(() => {
    if (mode === 'guided') {
      return currentGuidedStep ? currentGuidedStep.pointers : [];
    }
    return currentJavaEvent ? currentJavaEvent.pointers : [];
  }, [mode, currentGuidedStep, currentJavaEvent]);

  // Active highlighted line number
  const activeLineNumber = useMemo(() => {
    if (mode === 'guided') {
      return currentGuidedStep ? currentGuidedStep.codeLine : 1;
    }
    return currentJavaEvent ? currentJavaEvent.line : (javaExecution?.error ? javaExecution.error.line : 1);
  }, [mode, currentGuidedStep, currentJavaEvent, javaExecution]);

  // Active step description
  const activeDescription = useMemo(() => {
    if (mode === 'guided') {
      return currentGuidedStep?.description || 'Ready to simulate.';
    }
    if (javaExecution?.error) {
      return `Compilation / Syntax Error: ${javaExecution.error.message}`;
    }
    return currentJavaEvent?.description || 'Ready to visualize Java source execution.';
  }, [mode, currentGuidedStep, javaExecution, currentJavaEvent]);

  // Monaco Editor Options with line highlight decoration
  const editorOptions = useMemo(() => ({
    lineNumbers: 'on' as const,
    fontSize: 13,
    readOnly: false,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    glyphMargin: true,
  }), []);

  return (
    <div className="h-full w-full flex flex-col bg-background/50 select-none overflow-y-auto">
      {/* Top Configuration & Playback Header */}
      <header className="p-3.5 sm:p-4 border-b border-border/70 bg-card/60 backdrop-blur-xs flex flex-wrap items-center justify-between gap-3">
        {/* Mode Switcher & Inputs */}
        <div className="flex items-center flex-wrap gap-2.5">
          {/* Guided / Java Visualizer Switcher */}
          <div className="flex items-center bg-muted/60 p-0.5 rounded-lg border border-border/70">
            <button
              type="button"
              onClick={() => setMode('code-visualizer')}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all",
                mode === 'code-visualizer'
                  ? "bg-background text-foreground shadow-2xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <FileCode className="h-3.5 w-3.5 text-primary" />
              <span>Java Code Visualizer</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('guided')}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all",
                mode === 'guided'
                  ? "bg-background text-foreground shadow-2xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
              <span>Guided Algorithms</span>
            </button>
          </div>

          {/* Java Visualizer Templates */}
          {mode === 'code-visualizer' && (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-[11px] text-muted-foreground">Load Java:</span>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-[11px] px-2 rounded-md"
                onClick={() => handleJavaSourceChange(DEFAULT_JAVA_EXAMPLE)}
              >
                Dutch Flag (0,1,2)
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-[11px] px-2 rounded-md"
                onClick={() => handleJavaSourceChange(SELECTION_SORT_JAVA)}
              >
                Selection Sort
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-[11px] px-2 rounded-md"
                onClick={() => handleJavaSourceChange(TWO_SUM_JAVA)}
              >
                Two Sum (Two Pointers)
              </Button>
            </div>
          )}

          {/* Guided Mode Inputs */}
          {mode === 'guided' && (
            <div className="flex items-center gap-2 flex-wrap">
              <Select value={guidedAlgorithm} onValueChange={(val: BuiltinAlgorithm) => setGuidedAlgorithm(val)}>
                <SelectTrigger className="w-[170px] h-8.5 text-xs rounded-lg font-medium bg-background border-border">
                  <SelectValue placeholder="Algorithm" />
                </SelectTrigger>
                <SelectContent className="text-xs">
                  <SelectItem value="bubble-sort">Bubble Sort (O(N²))</SelectItem>
                  <SelectItem value="linear-search">Linear Search (O(N))</SelectItem>
                  <SelectItem value="binary-search">Binary Search (O(log N))</SelectItem>
                </SelectContent>
              </Select>

              {guidedAlgorithm === 'bubble-sort' && (
                <div className="flex items-center gap-1.5 bg-background border border-border rounded-lg px-2 h-8.5 text-xs">
                  <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                  <span className="text-[11px] text-muted-foreground">Order:</span>
                  <Select value={sortOrder} onValueChange={(v: SortOrder) => setSortOrder(v)}>
                    <SelectTrigger className="h-6 text-xs border-0 bg-transparent p-0 focus:ring-0 shadow-none font-medium">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="text-xs">
                      <SelectItem value="asc">Ascending (min → max)</SelectItem>
                      <SelectItem value="desc">Descending (max → min)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {(guidedAlgorithm === 'linear-search' || guidedAlgorithm === 'binary-search') && (
                <div className="flex items-center gap-1.5 bg-background border border-border rounded-lg px-2 h-8.5 text-xs">
                  <SearchIcon className="h-3 w-3 text-muted-foreground" />
                  <span className="text-[11px] text-muted-foreground">Target:</span>
                  <Input
                    type="number"
                    value={targetValue}
                    onChange={(e) => setTargetValue(parseInt(e.target.value, 10) || 0)}
                    className="w-16 h-6 text-xs bg-transparent border-0 p-0 focus-visible:ring-0 font-medium"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Playback Controls */}
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="icon"
            onClick={() => {
              setIsPlaying(false);
              setCurrentStepIndex(0);
            }}
            className="h-8 w-8 rounded-lg border-border"
            title="Reset trace to beginning"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={() => {
              setIsPlaying(false);
              setCurrentStepIndex((prev) => Math.max(0, prev - 1));
            }}
            disabled={currentStepIndex <= 0}
            className="h-8 w-8 rounded-lg border-border"
            title="Previous step"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </Button>

          <Button
            size="sm"
            onClick={() => setIsPlaying((p) => !p)}
            disabled={activeStepsCount <= 1}
            className="h-8 px-3 rounded-lg gap-1.5 text-xs font-semibold shadow-xs"
          >
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 fill-current" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={() => {
              setIsPlaying(false);
              setCurrentStepIndex((prev) => Math.min(activeStepsCount - 1, prev + 1));
            }}
            disabled={currentStepIndex >= activeStepsCount - 1}
            className="h-8 w-8 rounded-lg border-border"
            title="Next step"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </Button>

          {/* Speed Selector */}
          <Select value={speedMs.toString()} onValueChange={(v) => setSpeedMs(parseInt(v, 10))}>
            <SelectTrigger className="w-20 h-8 text-xs rounded-lg bg-background border-border ml-1">
              <SelectValue placeholder="Speed" />
            </SelectTrigger>
            <SelectContent className="text-xs">
              <SelectItem value="1400">0.5x</SelectItem>
              <SelectItem value="700">1.0x</SelectItem>
              <SelectItem value="350">2.0x</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </header>

      {/* Main Simulation Viewport */}
      <div className="flex-1 p-4 sm:p-6 max-w-6xl mx-auto w-full space-y-5">
        {/* Java Diagnostic / Syntax Error Alert */}
        {mode === 'code-visualizer' && javaExecution && !javaExecution.success && javaExecution.error && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-destructive/10 border border-destructive/30 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Java Error (Line {javaExecution.error.line}, Col {javaExecution.error.column}):</span>{' '}
              <span>{javaExecution.error.message}</span>
            </div>
          </div>
        )}

        {/* Guided Notice Alert */}
        {infoNotice && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-primary/10 border border-primary/20 text-xs text-primary">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{infoNotice}</span>
          </div>
        )}

        {/* Array Visualization Canvas */}
        <div className="p-6 sm:p-8 rounded-2xl border border-border/80 bg-card/70 shadow-xs space-y-6 min-h-[190px] flex flex-col justify-center">
          <div className="flex items-end justify-center gap-2.5 sm:gap-4 overflow-x-auto py-3 px-2 min-h-[120px]">
            {displayArray.length > 0 ? (
              displayArray.map((val, idx) => {
                const isSwapping = mode === 'guided' 
                  ? currentGuidedStep?.swappingIndices.includes(idx)
                  : currentJavaEvent?.swappingIndices.includes(idx);

                const isComparing = mode === 'guided'
                  ? currentGuidedStep?.comparingIndices.includes(idx)
                  : currentJavaEvent?.activeIndices.includes(idx);

                const isSorted = mode === 'guided'
                  ? currentGuidedStep?.sortedIndices.includes(idx)
                  : false;

                const pointer = activePointers.find((p) => p.index === idx);

                return (
                  <div key={idx} className="flex flex-col items-center gap-1.5 relative">
                    {/* Dynamic Pointer Marker */}
                    <div className="h-6 flex items-center justify-center">
                      {pointer ? (
                        <span className={cn("text-[11px] font-bold px-2 py-0.5 rounded-md bg-muted/80 shadow-2xs animate-bounce", pointer.color)}>
                          {pointer.name} ↓
                        </span>
                      ) : null}
                    </div>

                    {/* Array Value Block */}
                    <div
                      className={cn(
                        "w-12 h-14 sm:w-14 sm:h-16 rounded-xl flex items-center justify-center font-mono font-semibold text-base sm:text-lg border transition-all duration-300",
                        isSwapping
                          ? "bg-rose-500/20 border-rose-500 text-rose-500 scale-105 shadow-md"
                          : isComparing
                          ? "bg-amber-500/20 border-amber-500 text-amber-500 scale-105 shadow-md"
                          : isSorted
                          ? "bg-emerald-500/20 border-emerald-500 text-emerald-500 shadow-xs"
                          : "bg-background border-border text-foreground hover:border-primary/40"
                      )}
                    >
                      {val}
                    </div>

                    {/* Index Indicator */}
                    <span className="text-[11px] font-mono text-muted-foreground/80">
                      [{idx}]
                    </span>
                  </div>
                );
              })
            ) : (
              <div className="text-xs text-muted-foreground py-6">
                No array initialized in program or compilation failed.
              </div>
            )}
          </div>

          {/* Visual State Legend */}
          <div className="flex items-center justify-center gap-4 text-[11px] text-muted-foreground flex-wrap pt-2 border-t border-border/60">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              <span>Comparing / Checking</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
              <span>Writing / Swapping</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
              <span>Active Pointers</span>
            </span>
          </div>
        </div>

        {/* Live Trace & State Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Step Description & Progress */}
          <div className="p-4 rounded-xl border border-border/80 bg-card/60 space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <span>Execution Trace</span>
                <Badge variant="outline" className="text-[10px] font-mono">
                  Step {activeStepsCount > 0 ? currentStepIndex + 1 : 0} of {activeStepsCount}
                </Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed pt-1">
                {activeDescription}
              </p>
            </div>

            {/* Progress Bar */}
            <div className="space-y-1 pt-2">
              <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{
                    width: `${activeStepsCount > 1 ? ((currentStepIndex + 1) / activeStepsCount) * 100 : 0}%`,
                  }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                <span>Start</span>
                <span>{currentStepIndex + 1 >= activeStepsCount ? 'Completed' : 'Running'}</span>
              </div>
            </div>
          </div>

          {/* Variable Inspector Panel */}
          <div className="p-4 rounded-xl border border-border/80 bg-card/60 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <span>Variables Inspector</span>
              <Layers className="h-3.5 w-3.5 text-primary" />
            </div>

            <div className="space-y-1.5 pt-1 text-xs font-mono max-h-36 overflow-y-auto">
              {mode === 'code-visualizer' ? (
                currentJavaEvent && Object.keys(currentJavaEvent.variables).length > 0 ? (
                  Object.entries(currentJavaEvent.variables).map(([key, val]) => (
                    <div key={key} className="flex items-center justify-between px-2 py-1 rounded bg-muted/40 border border-border/60">
                      <span className="text-primary font-semibold">{key}</span>
                      <span className="text-foreground">{String(val)}</span>
                    </div>
                  ))
                ) : (
                  <div className="text-muted-foreground text-[11px] py-2">
                    Variables will appear as method execution progresses.
                  </div>
                )
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center justify-between px-2 py-1 rounded bg-muted/40 border border-border/60">
                    <span className="text-primary font-semibold">Algorithm</span>
                    <span className="text-foreground">{guidedAlgorithm}</span>
                  </div>
                  {guidedAlgorithm === 'bubble-sort' && (
                    <div className="flex items-center justify-between px-2 py-1 rounded bg-muted/40 border border-border/60">
                      <span className="text-primary font-semibold">Order</span>
                      <span className="text-foreground">{sortOrder.toUpperCase()}</span>
                    </div>
                  )}
                  {(guidedAlgorithm === 'linear-search' || guidedAlgorithm === 'binary-search') && (
                    <div className="flex items-center justify-between px-2 py-1 rounded bg-muted/40 border border-border/60">
                      <span className="text-primary font-semibold">Target</span>
                      <span className="text-foreground">{targetValue}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Program Output (Console stdout) */}
          <div className="p-4 rounded-xl border border-border/80 bg-card/60 space-y-2 font-mono text-xs">
            <div className="flex items-center justify-between text-xs font-sans text-muted-foreground font-semibold uppercase tracking-wider">
              <span>Standard Output</span>
              <Terminal className="h-3.5 w-3.5 text-muted-foreground" />
            </div>

            <div className="bg-background/90 border border-border/80 rounded-lg p-2.5 text-[11px] space-y-1 max-h-36 overflow-y-auto min-h-[70px]">
              {mode === 'code-visualizer' ? (
                javaExecution?.stdout && javaExecution.stdout.length > 0 ? (
                  javaExecution.stdout.map((line, idx) => (
                    <div key={idx} className="text-emerald-500 font-mono">
                      &gt; {line}
                    </div>
                  ))
                ) : (
                  <span className="text-muted-foreground italic">No console output produced yet.</span>
                )
              ) : (
                <div className="text-muted-foreground italic">
                  Guided simulator tracks algorithmic step events.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Source Code Viewport & Editor */}
        <div className="p-4 rounded-xl border border-border/80 bg-card/60 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            <div className="flex items-center gap-2">
              <FileCode className="h-4 w-4 text-primary" />
              <span>{mode === 'code-visualizer' ? 'Java Source Code (Editable)' : 'Pseudocode Reference'}</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-[10px] font-mono">
                Active Line {activeLineNumber}
              </Badge>
              {mode === 'code-visualizer' && (
                <Button
                  size="sm"
                  onClick={() => executeJavaSource(javaSource)}
                  className="h-7 px-2.5 text-xs font-semibold"
                >
                  Rerun Code
                </Button>
              )}
            </div>
          </div>

          {mode === 'code-visualizer' ? (
            <div className="h-72 rounded-xl overflow-hidden border border-border/80">
              <CodeEditor
                language="java"
                value={javaSource}
                onChange={handleJavaSourceChange}
                options={editorOptions}
              />
            </div>
          ) : (
            <div className="p-3 bg-background/80 rounded-xl border border-border/80 font-mono text-xs space-y-1">
              {BUILTIN_PSEUDOCODE[guidedAlgorithm].map((line, idx) => {
                const isLine = idx + 1 === activeLineNumber;
                return (
                  <div
                    key={idx}
                    className={cn(
                      "flex items-center px-2 py-0.5 rounded transition-colors",
                      isLine ? "bg-primary/20 text-primary font-bold border-l-2 border-primary" : "text-muted-foreground"
                    )}
                  >
                    <span className="w-5 text-[10px] text-muted-foreground/50">{idx + 1}</span>
                    <span className="whitespace-pre">{line}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Array Data Input Controls */}
        <div className="p-4 rounded-xl border border-border/80 bg-card/60 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Input Array Data (Synchronized with Source)
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const shuffled = [...displayArray].sort(() => Math.random() - 0.5);
                if (mode === 'code-visualizer') {
                  updateJavaSourceArray(shuffled);
                } else {
                  setGuidedElements(shuffled);
                }
              }}
              className="h-7 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Shuffle</span>
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <Input
                type="number"
                placeholder="Value..."
                value={guidedInputVal}
                onChange={(e) => setGuidedInputVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const num = parseInt(guidedInputVal.trim(), 10);
                    if (!isNaN(num)) {
                      const next = [...displayArray, num];
                      if (mode === 'code-visualizer') {
                        updateJavaSourceArray(next);
                      } else {
                        setGuidedElements(next);
                      }
                      setGuidedInputVal('');
                    }
                  }
                }}
                className="w-24 h-8 text-xs bg-background rounded-lg border-border"
              />
              <Button
                size="sm"
                onClick={() => {
                  const num = parseInt(guidedInputVal.trim(), 10);
                  if (!isNaN(num)) {
                    const next = [...displayArray, num];
                    if (mode === 'code-visualizer') {
                      updateJavaSourceArray(next);
                    } else {
                      setGuidedElements(next);
                    }
                    setGuidedInputVal('');
                  }
                }}
                className="h-8 gap-1 text-xs rounded-lg"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </Button>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (displayArray.length > 0) {
                  const next = displayArray.slice(0, -1);
                  if (mode === 'code-visualizer') {
                    updateJavaSourceArray(next);
                  } else {
                    setGuidedElements(next);
                  }
                }
              }}
              disabled={displayArray.length === 0}
              className="h-8 text-xs rounded-lg border-border"
            >
              Remove Last
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const sample = [0, 2, 2, 1, 1, 0];
                if (mode === 'code-visualizer') {
                  updateJavaSourceArray(sample);
                } else {
                  setGuidedElements(sample);
                }
              }}
              className="h-8 text-xs rounded-lg text-muted-foreground hover:text-foreground"
            >
              Reset Sample
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

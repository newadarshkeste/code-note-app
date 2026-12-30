'use client';

import React, { useState, useEffect, useMemo } from 'react';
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
  SlidersHorizontal,
  ArrowUpDown,
  Search as SearchIcon,
  FileCode,
  CheckCircle2,
  Terminal,
  Sparkles,
  BookmarkPlus,
  X,
  Maximize2,
  ChevronDown,
  Blocks,
  Wand2,
} from 'lucide-react';
import { DsaSnippetsDrawer } from './DsaSnippetsDrawer';
import { VisualCodeBuilder } from './VisualCodeBuilder';
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useUI } from '@/context/UIContext';
import { useAuth } from '@/context/AuthContext';
import { useFirestore } from '@/firebase';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { CodeEditor } from '@/components/CodeEditor';
import { VisualizerAiSheet } from './VisualizerAiSheet';
import {
  runJavaVisualizer,
  JavaTraceEvent,
  JavaExecutionResult,
  RecursionTreeNode,
} from '@/lib/javaAstInterpreter';

function RecursionTreeBranch({
  node,
  allNodes,
  isLast = true,
  isRoot = false,
}: {
  node: RecursionTreeNode;
  allNodes: RecursionTreeNode[];
  isLast?: boolean;
  isRoot?: boolean;
}) {
  const children = allNodes.filter((n) => n.parentId === node.id);
  const isMerge = node.label.startsWith('merge(');

  return (
    <div className={cn('relative', !isRoot && 'pl-6')}>
      {/* Vertical & Horizontal Connector Lines */}
      {!isRoot && (
        <>
          <span
            className={cn(
              'absolute left-2 top-0 w-px bg-border/80',
              isLast ? 'h-5' : 'h-full'
            )}
          />
          <span className="absolute left-2 top-5 w-4 h-px bg-border/80" />
        </>
      )}

      {/* Node Card */}
      <div className="py-1">
        <div
          className={cn(
            'inline-flex flex-wrap items-center gap-2.5 px-3 py-2 rounded-xl border text-xs font-mono transition-all',
            node.status === 'active'
              ? 'bg-primary/15 border-primary text-primary shadow-xs'
              : isMerge
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
              : 'bg-card border-border/80 text-muted-foreground'
          )}
        >
          <span className="font-semibold whitespace-nowrap">{node.label}</span>

          {node.subArray && node.subArray.length > 0 && (
            <div className="flex items-center gap-1">
              {node.subArray.map((v, idx) => (
                <span
                  key={idx}
                  className={cn(
                    'w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-bold border',
                    node.status === 'active'
                      ? 'bg-background border-primary/50 text-foreground'
                      : 'bg-background/80 border-border/70 text-foreground/80'
                  )}
                >
                  {v}
                </span>
              ))}
            </div>
          )}

          <span className="text-[10px] px-1.5 py-0.5 rounded bg-background/60 border border-border/50 shrink-0">
            {node.status === 'active' ? 'Running' : 'Done'}
          </span>
        </div>
      </div>

      {/* Children */}
      {children.length > 0 && (
        <div className="space-y-0.5">
          {children.map((child, idx) => (
            <RecursionTreeBranch
              key={child.id}
              node={child}
              allNodes={allNodes}
              isLast={idx === children.length - 1}
              isRoot={false}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export type BuiltinAlgorithm = 'bubble-sort' | 'linear-search' | 'binary-search';
export type PlaygroundMode = 'guided' | 'code-visualizer' | 'builder';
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
  const { visualizerInitialCode, setVisualizerInitialCode } = useUI();
  const { user } = useAuth();
  const firestore = useFirestore();
  const isMobile = useIsMobile();
  const [mode, setMode] = useState<PlaygroundMode>('code-visualizer');

  // Guided Mode State
  const [guidedElements, setGuidedElements] = useState<number[]>([45, 12, 89, 34, 7, 23]);
  const [guidedInputVal, setGuidedInputVal] = useState('');
  const [guidedAlgorithm, setGuidedAlgorithm] = useState<BuiltinAlgorithm>('bubble-sort');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [targetValue, setTargetValue] = useState<number>(34);

  // Code Visualizer State
  const [javaSource, setJavaSource] = useState<string>(DEFAULT_JAVA_EXAMPLE);
  const [javaExecution, setJavaExecution] = useState<JavaExecutionResult | null>(null);
  const [isAiHelperOpen, setIsAiHelperOpen] = useState(false);
  const [aiInitialPrompt, setAiInitialPrompt] = useState<string | null>(null);

  // Saved User Presets (localStorage + Firestore)
  const [savedPresets, setSavedPresets] = useState<{ id: string; name: string; code: string }[]>([]);
  const [isSavePresetOpen, setIsSavePresetOpen] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [isTreeFullscreen, setIsTreeFullscreen] = useState(false);
  const [isSnippetsOpen, setIsSnippetsOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      setSavedPresets([]);
      return;
    }
    const lsKey = `codenote_visualizer_presets_${user.uid}`;
    try {
      const raw = localStorage.getItem(lsKey);
      setSavedPresets(raw ? JSON.parse(raw) : []);
    } catch {
      setSavedPresets([]);
    }

    if (!firestore) return;
    const statsRef = doc(firestore, 'users', user.uid, 'studyStats', user.uid);
    const unsub = onSnapshot(statsRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data.visualizerPresets)) {
          setSavedPresets(data.visualizerPresets);
          try {
            localStorage.setItem(lsKey, JSON.stringify(data.visualizerPresets));
          } catch {}
        }
      }
    });
    return () => unsub();
  }, [user, firestore]);

  const handleSavePreset = () => {
    const name = newPresetName.trim();
    if (!name || !user) return;
    const next = [...savedPresets, { id: `preset_${Date.now()}`, name, code: javaSource }];
    setSavedPresets(next);
    try {
      localStorage.setItem(`codenote_visualizer_presets_${user.uid}`, JSON.stringify(next));
    } catch {}
    if (firestore) {
      const statsRef = doc(firestore, 'users', user.uid, 'studyStats', user.uid);
      setDoc(statsRef, { visualizerPresets: next }, { merge: true }).catch(() => {});
    }
    setNewPresetName('');
    setIsSavePresetOpen(false);
  };

  const handleDeletePreset = (id: string) => {
    if (!user) return;
    const next = savedPresets.filter((p) => p.id !== id);
    setSavedPresets(next);
    try {
      localStorage.setItem(`codenote_visualizer_presets_${user.uid}`, JSON.stringify(next));
    } catch {}
    if (firestore) {
      const statsRef = doc(firestore, 'users', user.uid, 'studyStats', user.uid);
      setDoc(statsRef, { visualizerPresets: next }, { merge: true }).catch(() => {});
    }
  };

  // Playback Controls State
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(700);

  // Guided Mode Generated Trace
  const [guidedSteps, setGuidedSteps] = useState<GuidedSimulationStep[]>([]);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);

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
          description: `Midpoint index = ${mid}. Comparing arr[${mid}] (${arr[mid]}) with ${targetValue}.`,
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
            description: `arr[${mid}] (${arr[mid]}) < ${targetValue}. Searching right: left = ${mid + 1}.`,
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
            description: `arr[${mid}] (${arr[mid]}) > ${targetValue}. Searching left: right = ${mid - 1}.`,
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

  const executeJavaSource = (sourceToRun: string = javaSource) => {
    setIsPlaying(false);
    const result = runJavaVisualizer(sourceToRun);
    setJavaExecution(result);
    setCurrentStepIndex(0);
  };

  useEffect(() => {
    if (visualizerInitialCode) {
      setMode('code-visualizer');
      setJavaSource(visualizerInitialCode);
      executeJavaSource(visualizerInitialCode);
      setVisualizerInitialCode(null);
    }
  }, [visualizerInitialCode]);

  useEffect(() => {
    if (mode === 'guided') {
      regenerateGuidedTrace();
    } else {
      executeJavaSource(javaSource);
    }
  }, [mode, guidedElements, guidedAlgorithm, sortOrder, targetValue]);

  const handleJavaSourceChange = (newCode?: string) => {
    const val = newCode || '';
    setJavaSource(val);
    executeJavaSource(val);
  };

  const updateJavaSourceArray = (newArr: number[]) => {
    const regex = /(int\[\]\s+arr\s*=\s*)\{[^}]*\}/;
    if (regex.test(javaSource)) {
      const updatedCode = javaSource.replace(regex, `$1{${newArr.join(', ')}}`);
      setJavaSource(updatedCode);
      executeJavaSource(updatedCode);
    }
  };

  const activeStepsCount =
    mode === 'guided'
      ? guidedSteps.length
      : javaExecution?.success
      ? javaExecution.events.length
      : 0;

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

  const currentJavaEvent: JavaTraceEvent | undefined =
    mode === 'code-visualizer' && javaExecution?.success && javaExecution.events.length > 0
      ? javaExecution.events[Math.min(currentStepIndex, javaExecution.events.length - 1)]
      : undefined;

  const currentGuidedStep: GuidedSimulationStep | undefined =
    mode === 'guided' && guidedSteps.length > 0
      ? guidedSteps[Math.min(currentStepIndex, guidedSteps.length - 1)]
      : undefined;

  const displayArray: number[] = useMemo(() => {
    if (mode === 'guided') {
      return currentGuidedStep ? currentGuidedStep.array : guidedElements;
    }
    if (currentJavaEvent && currentJavaEvent.arrayState) {
      return currentJavaEvent.arrayState;
    }
    return [];
  }, [mode, currentGuidedStep, guidedElements, currentJavaEvent]);

  const activePointers = useMemo(() => {
    if (mode === 'guided') {
      return currentGuidedStep ? currentGuidedStep.pointers : [];
    }
    return currentJavaEvent ? currentJavaEvent.pointers : [];
  }, [mode, currentGuidedStep, currentJavaEvent]);

  const activeLineNumber = useMemo(() => {
    if (mode === 'guided') {
      return currentGuidedStep ? currentGuidedStep.codeLine : 1;
    }
    return currentJavaEvent
      ? currentJavaEvent.line
      : javaExecution?.error
      ? javaExecution.error.line
      : 1;
  }, [mode, currentGuidedStep, currentJavaEvent, javaExecution]);

  const activeDescription = useMemo(() => {
    if (mode === 'guided') {
      return currentGuidedStep?.description || 'Ready to simulate.';
    }
    if (javaExecution?.error) {
      return `Error on line ${javaExecution.error.line}: ${javaExecution.error.message}`;
    }
    return currentJavaEvent?.description || 'Ready to visualize Java source execution.';
  }, [mode, currentGuidedStep, javaExecution, currentJavaEvent]);

  const activeSourceLineText = useMemo(() => {
    if (mode !== 'code-visualizer') return '';
    const lines = javaSource.split('\n');
    return (lines[activeLineNumber - 1] || '').trim();
  }, [mode, javaSource, activeLineNumber]);

  const editorOptions = useMemo(
    () => ({
      lineNumbers: 'on' as const,
      fontSize: 13,
      readOnly: false,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      glyphMargin: false,
    }),
    []
  );

  return (
    <div className="h-full w-full flex flex-col bg-background/50 dark:bg-[#0B1220] select-none overflow-hidden">
      {/* Top Configuration & Playback Header */}
      <header className="flex-shrink-0 px-3 sm:px-4 py-2.5 border-b border-border/70 dark:border-[#23344C] bg-card/70 dark:bg-[#0D1727] backdrop-blur-xs flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Mode Switcher & Templates */}
        <div className="flex items-center flex-wrap gap-2">
          <div className="flex items-center bg-muted/60 dark:bg-[#111C2E] p-0.5 rounded-lg border border-border/70 dark:border-[#26364C] shrink-0">
            <button
              type="button"
              onClick={() => setMode('code-visualizer')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all whitespace-nowrap',
                mode === 'code-visualizer'
                  ? 'bg-background dark:bg-[#1B2A42] text-foreground shadow-[0_0_12px_rgba(59,130,246,0.18)] border border-primary/40 font-semibold'
                  : 'text-muted-foreground dark:text-[#93A4BA] hover:text-foreground border border-transparent'
              )}
            >
              <FileCode className="h-3.5 w-3.5 text-primary dark:text-[#60A5FA] shrink-0" />
              <span>Java Visualizer</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('guided')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all whitespace-nowrap',
                mode === 'guided'
                  ? 'bg-background dark:bg-[#1B2A42] text-foreground shadow-[0_0_12px_rgba(59,130,246,0.18)] border border-primary/40 font-semibold'
                  : 'text-muted-foreground dark:text-[#93A4BA] hover:text-foreground border border-transparent'
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-primary dark:text-[#60A5FA] shrink-0" />
              <span>Guided</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('builder')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all whitespace-nowrap',
                mode === 'builder'
                  ? 'bg-background dark:bg-[#1B2A42] text-foreground shadow-[0_0_12px_rgba(59,130,246,0.18)] border border-primary/40 font-semibold'
                  : 'text-muted-foreground dark:text-[#93A4BA] hover:text-foreground border border-transparent'
              )}
            >
              <Wand2 className="h-3.5 w-3.5 text-primary dark:text-[#60A5FA] shrink-0" />
              <span>Visual Builder</span>
            </button>
          </div>

          {mode === 'code-visualizer' ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 px-3 text-xs gap-1.5 rounded-lg">
                  <span>Presets</span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56 text-xs">
                <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Built-in Examples
                </DropdownMenuLabel>
                <DropdownMenuItem onClick={() => handleJavaSourceChange(DEFAULT_JAVA_EXAMPLE)}>
                  Dutch Flag (0, 1, 2)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleJavaSourceChange(SELECTION_SORT_JAVA)}>
                  Selection Sort
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleJavaSourceChange(TWO_SUM_JAVA)}>
                  Two Sum (Two Pointers)
                </DropdownMenuItem>
                {savedPresets.length > 0 && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Your Saved Presets
                    </DropdownMenuLabel>
                    {savedPresets.map((preset) => (
                      <div key={preset.id} className="flex items-center justify-between pr-1">
                        <DropdownMenuItem
                          className="flex-1 cursor-pointer"
                          onClick={() => handleJavaSourceChange(preset.code)}
                        >
                          <span className="truncate">{preset.name}</span>
                        </DropdownMenuItem>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeletePreset(preset.id);
                          }}
                          className="p-1 text-muted-foreground hover:text-destructive rounded"
                          title="Delete preset"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <Select value={guidedAlgorithm} onValueChange={(val: BuiltinAlgorithm) => setGuidedAlgorithm(val)}>
                <SelectTrigger className="w-[165px] h-8 text-xs rounded-lg font-medium bg-background border-border">
                  <SelectValue placeholder="Algorithm" />
                </SelectTrigger>
                <SelectContent className="text-xs">
                  <SelectItem value="bubble-sort">Bubble Sort (O(N²))</SelectItem>
                  <SelectItem value="linear-search">Linear Search (O(N))</SelectItem>
                  <SelectItem value="binary-search">Binary Search (O(log N))</SelectItem>
                </SelectContent>
              </Select>

              {guidedAlgorithm === 'bubble-sort' && (
                <div className="flex items-center gap-1.5 bg-background border border-border rounded-lg px-2.5 h-8 text-xs">
                  <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                  <Select value={sortOrder} onValueChange={(v: SortOrder) => setSortOrder(v)}>
                    <SelectTrigger className="h-6 text-xs border-0 bg-transparent p-0 focus:ring-0 shadow-none font-medium">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="text-xs">
                      <SelectItem value="asc">Asc</SelectItem>
                      <SelectItem value="desc">Desc</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {(guidedAlgorithm === 'linear-search' || guidedAlgorithm === 'binary-search') && (
                <div className="flex items-center gap-1.5 bg-background border border-border rounded-lg px-2.5 h-8 text-xs">
                  <SearchIcon className="h-3 w-3 text-muted-foreground" />
                  <span className="text-[11px] text-muted-foreground">Target:</span>
                  <Input
                    type="number"
                    value={targetValue}
                    onChange={(e) => setTargetValue(parseInt(e.target.value, 10) || 0)}
                    className="w-14 h-6 text-xs bg-transparent border-0 p-0 focus-visible:ring-0 font-medium"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Snippets, AI Helper & Playback Controls */}
        <div className="flex items-center flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsSnippetsOpen(true)}
            className="h-8 px-3 rounded-lg gap-1.5 text-xs font-medium shrink-0"
          >
            <Blocks className="h-3.5 w-3.5 text-primary" />
            <span>Snippets</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsAiHelperOpen(true)}
            className="h-8 px-3 rounded-lg gap-1.5 text-xs font-medium border-primary/30 bg-primary/5 text-primary hover:bg-primary/10 shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI Helper</span>
          </Button>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="outline"
              size="icon"
              onClick={() => {
                setIsPlaying(false);
                setCurrentStepIndex(0);
              }}
              className="h-8 w-8 rounded-lg border-border"
              title="Reset"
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

            <Select value={speedMs.toString()} onValueChange={(v) => setSpeedMs(parseInt(v, 10))}>
              <SelectTrigger className="w-[72px] h-8 text-xs rounded-lg bg-background border-border">
                <SelectValue placeholder="Speed" />
              </SelectTrigger>
              <SelectContent className="text-xs">
                <SelectItem value="1400">0.5x</SelectItem>
                <SelectItem value="700">1.0x</SelectItem>
                <SelectItem value="350">2.0x</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </header>

      {/* Main Draggable Split Workspace (OR Visual-to-Code Builder) */}
      {mode === 'builder' ? (
        <div className="flex-1 min-h-0 overflow-hidden">
          <VisualCodeBuilder
            onRunInVisualizer={(code) => {
              setMode('code-visualizer');
              handleJavaSourceChange(code);
            }}
          />
        </div>
      ) : (
      <div className="flex-1 min-h-0 overflow-hidden p-2 sm:p-4">
        <ResizablePanelGroup direction={isMobile ? 'vertical' : 'horizontal'} className="h-full rounded-xl">
          {/* LEFT / TOP PANEL: Visual Stage + Recursion Tree */}
          <ResizablePanel defaultSize={isMobile ? 55 : 56} minSize={25} className="min-w-0 min-h-0">
            <div className="h-full flex flex-col gap-3.5 overflow-y-auto pr-1 sm:pr-2">
            {/* Error Banner with Ask AI to Fix */}
            {mode === 'code-visualizer' && javaExecution && !javaExecution.success && javaExecution.error && (
              <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-xs text-destructive shrink-0">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">
                      Java Error (Line {javaExecution.error.line}):
                    </span>{' '}
                    <span>{javaExecution.error.message}</span>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const err = javaExecution.error!;
                    setAiInitialPrompt(
                      `Fix this Java error (Line ${err.line}, Col ${err.column}): ${err.message}`
                    );
                    setIsAiHelperOpen(true);
                  }}
                  className="h-7 px-2.5 text-xs gap-1.5 border-destructive/40 bg-background/80 text-destructive hover:bg-destructive/10 shrink-0"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Ask AI to Fix</span>
                </Button>
              </div>
            )}

            {infoNotice && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-primary/10 border border-primary/20 text-xs text-primary shrink-0">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{infoNotice}</span>
              </div>
            )}

            {/* Visual Array Stage */}
            <div className="p-4 sm:p-5 rounded-2xl border border-border/80 dark:border-[#23344C] bg-card/70 dark:bg-[#111C2E] shadow-xs flex flex-col justify-between gap-4 shrink-0">
              {/* Stage Header with LIVE Step Indicator */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-border/50 dark:border-[#23344C]">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground dark:text-[#93A4BA]">
                  Execution Visualizer
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>
                    LIVE · Step {(mode === 'guided' ? guidedSteps.length : javaExecution?.events?.length || 0) > 0 ? currentStepIndex + 1 : 0} / {mode === 'guided' ? guidedSteps.length : javaExecution?.events?.length || 0}
                  </span>
                </span>
              </div>

              {/* Array Blocks OR General Call Stack / Program State */}
              {displayArray.length > 0 ? (
                <div className="flex items-end justify-center gap-2.5 sm:gap-3.5 overflow-x-auto py-2 px-1 flex-1">
                  {displayArray.map((val, idx) => {
                    const isSwapping =
                      mode === 'guided'
                        ? currentGuidedStep?.swappingIndices.includes(idx)
                        : currentJavaEvent?.swappingIndices.includes(idx);

                    const isComparing =
                      mode === 'guided'
                        ? currentGuidedStep?.comparingIndices.includes(idx)
                        : currentJavaEvent?.activeIndices.includes(idx);

                    const isSorted =
                      mode === 'guided' ? currentGuidedStep?.sortedIndices.includes(idx) : false;

                    const pointer = activePointers.find((p) => p.index === idx);

                    return (
                      <div key={idx} className="flex flex-col items-center gap-1.5 shrink-0">
                        <div className="h-6 flex items-center justify-center">
                          {pointer ? (
                            <span
                              className={cn(
                                'text-[11px] font-bold px-2 py-0.5 rounded-md bg-muted/90 shadow-2xs',
                                pointer.color
                              )}
                            >
                              {pointer.name} ↓
                            </span>
                          ) : null}
                        </div>

                        <div
                          className={cn(
                            'w-12 h-13 sm:w-14 sm:h-15 rounded-xl flex items-center justify-center font-mono font-semibold text-base sm:text-lg border transition-all duration-200',
                            isSwapping
                              ? 'bg-rose-500/20 border-rose-500 text-rose-500 scale-105 shadow-md'
                              : isComparing
                              ? 'bg-amber-500/20 border-amber-500 text-amber-500 scale-105 shadow-md'
                              : isSorted
                              ? 'bg-emerald-500/20 border-emerald-500 text-emerald-500 shadow-xs'
                              : 'bg-background border-border text-foreground'
                          )}
                        >
                          {val}
                        </div>

                        <span className="text-[11px] font-mono text-muted-foreground/80">[{idx}]</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-3 py-4 flex-1 text-center">
                  {currentJavaEvent && currentJavaEvent.callStack.length > 0 ? (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Call Stack:
                      </span>
                      {currentJavaEvent.callStack.map((fn, i) => (
                        <React.Fragment key={i}>
                          <Badge variant="secondary" className="font-mono text-xs px-2.5 py-1">
                            {fn}()
                          </Badge>
                          {i < currentJavaEvent.callStack.length - 1 && (
                            <span className="text-muted-foreground text-xs">→</span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground">
                      Write or paste Java code on the right to step through its execution.
                    </div>
                  )}
                </div>
              )}

              {/* Live Step Description + Active Code Line + Progress */}
              <div className="space-y-2.5 pt-3 border-t border-border/60">
                {mode === 'code-visualizer' && activeSourceLineText && (
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-primary/10 border border-primary/20 font-mono text-xs text-primary">
                    <span className="text-[10px] font-semibold uppercase tracking-wider shrink-0 opacity-80">
                      L{activeLineNumber}:
                    </span>
                    <code className="truncate font-semibold">{activeSourceLineText}</code>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs sm:text-sm text-foreground font-medium leading-snug">
                    {activeDescription}
                  </p>
                  <Badge variant="outline" className="text-[10px] font-mono shrink-0">
                    {activeStepsCount > 0 ? `${currentStepIndex + 1} / ${activeStepsCount}` : '0 / 0'}
                  </Badge>
                </div>

                <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-200"
                    style={{
                      width: `${
                        activeStepsCount > 1 ? ((currentStepIndex + 1) / activeStepsCount) * 100 : 0
                      }%`,
                    }}
                  />
                </div>

                {/* Variables Pills (Clean & Scannable) */}
                {mode === 'code-visualizer' &&
                  currentJavaEvent &&
                  Object.keys(currentJavaEvent.variables).length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mr-1">
                        Vars:
                      </span>
                      {Object.entries(currentJavaEvent.variables).map(([key, val]) => (
                        <span
                          key={key}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted/60 border border-border/70 font-mono text-[11px]"
                        >
                          <span className="text-primary font-semibold">{key}</span>
                          <span className="text-muted-foreground">=</span>
                          <span className="text-foreground">{String(val)}</span>
                        </span>
                      ))}
                    </div>
                  )}

                {/* Console Output Pill (if any stdout) */}
                {mode === 'code-visualizer' && javaExecution?.stdout && javaExecution.stdout.length > 0 && (
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                    <Terminal className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{javaExecution.stdout.join(' | ')}</span>
                  </div>
                )}

                {/* Recursion Call Tree Cards (visual binary tree with / and \ arrows + Fullscreen) */}
                {mode === 'code-visualizer' &&
                  currentJavaEvent?.recursionTree &&
                  currentJavaEvent.recursionTree.length > 0 && (
                    <div className="pt-2.5 border-t border-border/50 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Recursion Tree (Array Splitting)
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setIsTreeFullscreen(true)}
                          className="h-6 px-2 text-[11px] gap-1 text-muted-foreground hover:text-foreground"
                          title="Open Recursion Tree in Fullscreen"
                        >
                          <Maximize2 className="h-3 w-3" />
                          <span>Fullscreen</span>
                        </Button>
                      </div>
                      <div className="overflow-x-auto overflow-y-auto max-h-64 p-3 rounded-xl bg-background/40 border border-border/50">
                        <div className="min-w-max space-y-2">
                          {currentJavaEvent.recursionTree
                            .filter((n) => n.parentId === null)
                            .map((rootNode) => (
                              <RecursionTreeBranch
                                key={rootNode.id}
                                node={rootNode}
                                allNodes={currentJavaEvent.recursionTree!}
                                isRoot
                              />
                            ))}
                        </div>
                      </div>
                    </div>
                  )}
              </div>
            </div>
          </div>
          </ResizablePanel>

          <ResizableHandle withHandle className={isMobile ? 'my-1' : 'mx-1'} />

          {/* RIGHT / BOTTOM PANEL: Source Code / Pseudocode Panel */}
          <ResizablePanel defaultSize={isMobile ? 45 : 44} minSize={25} className="min-w-0 min-h-0">
          <div className="h-full flex flex-col rounded-2xl border border-border/80 bg-card/60 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-border/70 flex items-center justify-between gap-2 bg-muted/20 shrink-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <FileCode className="h-3.5 w-3.5 text-primary" />
                <span>{mode === 'code-visualizer' ? 'Java Source' : 'Pseudocode'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-[10px] font-mono">
                  Line {activeLineNumber}
                </Badge>
                {mode === 'code-visualizer' && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsSavePresetOpen(true)}
                      className="h-7 px-2 text-xs gap-1"
                      title="Save current code as a preset"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Save Preset</span>
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => executeJavaSource(javaSource)}
                      className="h-7 px-2.5 text-xs font-semibold"
                    >
                      Run
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="flex-1 min-h-0">
              {mode === 'code-visualizer' ? (
                <CodeEditor
                  language="java"
                  value={javaSource}
                  onChange={handleJavaSourceChange}
                  options={editorOptions}
                  activeLine={activeLineNumber}
                />
              ) : (
                <div className="p-4 font-mono text-xs space-y-1 overflow-y-auto h-full">
                  {BUILTIN_PSEUDOCODE[guidedAlgorithm].map((line, idx) => {
                    const isLine = idx + 1 === activeLineNumber;
                    return (
                      <div
                        key={idx}
                        className={cn(
                          'flex items-center px-2.5 py-1 rounded transition-colors',
                          isLine
                            ? 'bg-primary/20 text-primary font-bold border-l-2 border-primary'
                            : 'text-muted-foreground'
                        )}
                      >
                        <span className="w-5 text-[10px] text-muted-foreground/50 shrink-0">
                          {idx + 1}
                        </span>
                        <span className="whitespace-pre">{line}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
      )}

      {/* Fullscreen Recursion Tree Modal */}
      <Dialog open={isTreeFullscreen} onOpenChange={setIsTreeFullscreen}>
        <DialogContent className="max-w-[95vw] w-[95vw] h-[88vh] flex flex-col p-4">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle className="text-base">Recursion Tree (Fullscreen)</DialogTitle>
            <DialogDescription className="text-xs">
              Step-by-step recursive call hierarchy and subarray splits.
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-auto p-6 rounded-xl bg-background/60 border border-border/60">
            <div className="min-w-max space-y-2">
              {currentJavaEvent?.recursionTree
                ?.filter((n) => n.parentId === null)
                .map((rootNode) => (
                  <RecursionTreeBranch
                    key={rootNode.id}
                    node={rootNode}
                    allNodes={currentJavaEvent.recursionTree!}
                    isRoot
                  />
                ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* AI Helper Slide-over Chat */}
      <VisualizerAiSheet
        open={isAiHelperOpen}
        onOpenChange={setIsAiHelperOpen}
        currentCode={javaSource}
        initialPrompt={aiInitialPrompt}
        onClearInitialPrompt={() => setAiInitialPrompt(null)}
        onApplyCode={(code) => {
          setMode('code-visualizer');
          handleJavaSourceChange(code);
        }}
      />

      {/* Save Preset Dialog */}
      <Dialog open={isSavePresetOpen} onOpenChange={setIsSavePresetOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save Code Preset</DialogTitle>
            <DialogDescription>
              Save your current Java code so you can reload it anytime in one click.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Label htmlFor="preset-name" className="text-xs">Preset Name</Label>
            <Input
              id="preset-name"
              placeholder="e.g. Insertion Sort"
              value={newPresetName}
              onChange={(e) => setNewPresetName(e.target.value)}
              className="mt-1.5 text-xs"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSavePreset();
                }
              }}
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" size="sm">Cancel</Button>
            </DialogClose>
            <Button size="sm" onClick={handleSavePreset} disabled={!newPresetName.trim()}>
              Save Preset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* DSA Building-Block Snippets Drawer */}
      <DsaSnippetsDrawer
        open={isSnippetsOpen}
        onOpenChange={setIsSnippetsOpen}
        onInsertSnippet={(snippetCode) => {
          setMode('code-visualizer');
          const updated = javaSource + '\n\n// Inserted Snippet:\n' + snippetCode;
          handleJavaSourceChange(updated);
        }}
      />
    </div>
  );
}

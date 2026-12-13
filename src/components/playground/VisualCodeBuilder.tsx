'use client';

import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeftRight,
  Plus,
  RotateCcw,
  Play,
  Trash2,
  MousePointerClick,
  GitCompare,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type BuilderAction =
  | { type: 'SWAP'; i: number; j: number }
  | { type: 'COMPARE'; i: number; j: number }
  | { type: 'SET'; i: number; val: number };

interface VisualCodeBuilderProps {
  onRunInVisualizer: (javaCode: string) => void;
}

interface FloatingToken {
  id: string;
  label: string;
  kind: 'pointer' | 'sign';
  x: number;
  y: number;
}

const POINTER_NAMES = ['i', 'j', 'low', 'mid', 'high'] as const;
const CODING_SIGNS = ['<', '>', '<=', '>=', '==', '!=', '=', '+', '-', '++', '--'] as const;

export function VisualCodeBuilder({ onRunInVisualizer }: VisualCodeBuilderProps) {
  const [initialArr, setInitialArr] = useState<number[]>([8, 3, 5, 2]);
  const [workingArr, setWorkingArr] = useState<number[]>([8, 3, 5, 2]);
  const [actions, setActions] = useState<BuilderAction[]>([]);
  const [tool, setTool] = useState<'swap' | 'compare' | 'set'>('swap');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [newVal, setNewVal] = useState('');
  const [setValInput, setSetValInput] = useState('0');
  const [pointers, setPointers] = useState<Record<string, number>>({});
  const [boardExpression, setBoardExpression] = useState<string>('');
  const [customPointerName, setCustomPointerName] = useState('');
  const [floatingTokens, setFloatingTokens] = useState<FloatingToken[]>([]);
  const [draggingTokenId, setDraggingTokenId] = useState<string | null>(null);
  const canvasRef = React.useRef<HTMLDivElement>(null);

  const spawnToken = (label: string, kind: 'pointer' | 'sign') => {
    const clean = label.trim();
    if (!clean) return;
    setFloatingTokens((prev) => [
      ...prev,
      {
        id: `tok_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: clean,
        kind,
        x: 24 + (prev.length % 5) * 52,
        y: 110 + Math.floor(prev.length / 5) * 34,
      },
    ]);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingTokenId || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width - 48, e.clientX - rect.left - 20));
    const y = Math.max(0, Math.min(rect.height - 28, e.clientY - rect.top - 14));
    setFloatingTokens((prev) =>
      prev.map((t) => (t.id === draggingTokenId ? { ...t, x, y } : t))
    );
  };

  const handleBoxClick = (idx: number) => {
    if (tool === 'set') {
      const v = parseInt(setValInput, 10) || 0;
      const next = [...workingArr];
      next[idx] = v;
      setWorkingArr(next);
      if (actions.length === 0) {
        setInitialArr(next);
      } else {
        setActions((prev) => [...prev, { type: 'SET', i: idx, val: v }]);
      }
      return;
    }

    if (selectedIdx === null) {
      setSelectedIdx(idx);
      return;
    }

    if (selectedIdx === idx) {
      setSelectedIdx(null);
      return;
    }

    if (tool === 'swap') {
      const next = [...workingArr];
      const tmp = next[selectedIdx];
      next[selectedIdx] = next[idx];
      next[idx] = tmp;
      setWorkingArr(next);
      setActions((prev) => [...prev, { type: 'SWAP', i: selectedIdx, j: idx }]);
    } else if (tool === 'compare') {
      setActions((prev) => [...prev, { type: 'COMPARE', i: selectedIdx, j: idx }]);
    }
    setSelectedIdx(null);
  };

  const handleAddBox = () => {
    const v = parseInt(newVal.trim(), 10);
    if (isNaN(v)) return;
    setInitialArr((p) => [...p, v]);
    setWorkingArr((p) => [...p, v]);
    setNewVal('');
  };

  const handleReset = () => {
    setWorkingArr([...initialArr]);
    setActions([]);
    setSelectedIdx(null);
  };

  // Generate clean, runnable Java code from the user's hand movements
  const generatedJava = useMemo(() => {
    const hasSwap = actions.some((a) => a.type === 'SWAP');
    const lines: string[] = [
      'import java.util.Arrays;',
      '',
      'public class Main {',
    ];

    if (hasSwap) {
      lines.push(
        '    public static void swap(int[] arr, int i, int j) {',
        '        int temp = arr[i];',
        '        arr[i] = arr[j];',
        '        arr[j] = temp;',
        '    }',
        ''
      );
    }

    lines.push(
      '    public static void main(String[] args) {',
      `        int[] arr = {${initialArr.join(', ')}};`
    );

    actions.forEach((act) => {
      if (act.type === 'SWAP') {
        lines.push(`        swap(arr, ${act.i}, ${act.j});`);
      } else if (act.type === 'COMPARE') {
        lines.push(
          `        if (arr[${act.i}] > arr[${act.j}]) {`,
          `            // arr[${act.i}] > arr[${act.j}]`,
          '        }'
        );
      } else if (act.type === 'SET') {
        lines.push(`        arr[${act.i}] = ${act.val};`);
      }
    });

    lines.push(
      '        System.out.println(Arrays.toString(arr));',
      '    }',
      '}'
    );

    return lines.join('\n');
  }, [initialArr, actions]);

  return (
    <div className="h-full w-full grid grid-cols-1 lg:grid-cols-12 gap-4 p-3 sm:p-4 overflow-y-auto">
      {/* Left: Interactive Array Boxes */}
      <div className="lg:col-span-7 flex flex-col gap-4">
        <div
          ref={canvasRef}
          onClick={() => setSelectedIdx(null)}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={() => setDraggingTokenId(null)}
          onPointerLeave={() => setDraggingTokenId(null)}
          className="relative p-5 rounded-2xl border border-border/80 bg-card/70 space-y-5 overflow-hidden"
        >
          {/* Freeform Draggable Pointers & Signs (Double-click or drag to Trash to remove) */}
          {floatingTokens.map((tok) => (
            <div
              key={tok.id}
              onPointerDown={(e) => {
                e.stopPropagation();
                setDraggingTokenId(tok.id);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                setFloatingTokens((prev) => prev.filter((x) => x.id !== tok.id));
              }}
              style={{ left: tok.x, top: tok.y }}
              title="Drag anywhere • Double-click to remove"
              className={cn(
                'absolute z-20 inline-flex items-center px-2.5 py-0.5 rounded-md font-mono text-xs font-bold shadow-md cursor-grab active:cursor-grabbing select-none border',
                tok.kind === 'pointer'
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-500'
                  : 'bg-primary/20 border-primary/50 text-primary'
              )}
            >
              <span>{tok.kind === 'pointer' ? `${tok.label} ↓` : tok.label}</span>
            </div>
          ))}

          {/* Trash Drop Zone (shown while dragging a token) */}
          {draggingTokenId && (
            <div
              onPointerUp={(e) => {
                e.stopPropagation();
                setFloatingTokens((prev) => prev.filter((x) => x.id !== draggingTokenId));
                setDraggingTokenId(null);
              }}
              className="absolute bottom-14 right-4 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-destructive/50 bg-destructive/15 text-destructive text-xs font-medium shadow-md"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Drop here to remove</span>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Interactive Array Canvas
              </h3>
              <p className="text-xs text-muted-foreground">
                {tool === 'swap'
                  ? 'Click any two boxes to swap them and generate Java swap code.'
                  : tool === 'compare'
                  ? 'Click two boxes to generate an if-comparison block.'
                  : 'Click any box to overwrite its value.'}
              </p>
            </div>

            <div className="flex items-center gap-1 bg-muted/60 p-0.5 rounded-lg border border-border/70">
              <button
                type="button"
                onClick={() => { setTool('swap'); setSelectedIdx(null); }}
                className={cn(
                  'flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium',
                  tool === 'swap' ? 'bg-background text-foreground shadow-2xs' : 'text-muted-foreground'
                )}
              >
                <ArrowLeftRight className="h-3 w-3 text-primary" />
                <span>Swap</span>
              </button>
              <button
                type="button"
                onClick={() => { setTool('compare'); setSelectedIdx(null); }}
                className={cn(
                  'flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium',
                  tool === 'compare' ? 'bg-background text-foreground shadow-2xs' : 'text-muted-foreground'
                )}
              >
                <GitCompare className="h-3 w-3 text-primary" />
                <span>Compare</span>
              </button>
              <button
                type="button"
                onClick={() => { setTool('set'); setSelectedIdx(null); }}
                className={cn(
                  'flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium',
                  tool === 'set' ? 'bg-background text-foreground shadow-2xs' : 'text-muted-foreground'
                )}
              >
                <MousePointerClick className="h-3 w-3 text-primary" />
                <span>Set</span>
              </button>
            </div>
          </div>

          {tool === 'set' && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">Value to set on click:</span>
              <Input
                type="number"
                value={setValInput}
                onChange={(e) => setSetValInput(e.target.value)}
                className="w-20 h-7 text-xs"
              />
            </div>
          )}

          {/* Clickable Array Boxes with Draggable Pointers */}
          <div className="flex items-end justify-center gap-3 flex-wrap py-6">
            {workingArr.map((val, idx) => {
              const isSelected = selectedIdx === idx;
              const activePtrs = Object.entries(pointers).filter(([, pIdx]) => pIdx === idx);
              return (
                <div
                  key={idx}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    const ptrName = e.dataTransfer.getData('text/plain');
                    if (ptrName) {
                      setPointers((prev) => ({ ...prev, [ptrName]: idx }));
                    }
                  }}
                  className="flex flex-col items-center gap-1.5"
                >
                  {/* Pointers sitting on this index */}
                  <div className="min-h-[24px] flex items-center gap-1 flex-wrap justify-center">
                    {activePtrs.map(([pName]) => (
                      <span
                        key={pName}
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData('text/plain', pName)}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setPointers((prev) => {
                            const next = { ...prev };
                            delete next[pName];
                            return next;
                          });
                        }}
                        className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-500/40 text-amber-500 text-[11px] font-mono font-bold cursor-grab active:cursor-grabbing"
                        title="Drag to another index • Double-click to remove"
                      >
                        {pName} ↓
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleBoxClick(idx);
                    }}
                    className="flex flex-col items-center gap-1.5 group outline-none"
                  >
                    <div
                      className={cn(
                        'w-14 h-16 rounded-xl flex items-center justify-center font-mono font-bold text-lg border transition-all',
                        isSelected
                          ? 'bg-primary/20 border-primary text-primary scale-105 ring-2 ring-primary/30'
                          : 'bg-background border-border text-foreground hover:border-primary/50 hover:bg-primary/5'
                      )}
                    >
                      {val}
                    </div>
                    <span className="text-[11px] font-mono text-muted-foreground">[{idx}]</span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Draggable Pointers Palette & Coding Signs */}
          <div className="p-3 rounded-xl bg-muted/30 border border-border/60 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-muted-foreground mr-1">
                Pointers:
              </span>
              {POINTER_NAMES.map((pName) => (
                <span
                  key={pName}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', pName)}
                  onClick={() => spawnToken(pName, 'pointer')}
                  className="px-2 py-0.5 rounded-md bg-background border border-border text-xs font-mono font-semibold text-foreground cursor-pointer hover:border-primary/50"
                  title="Click to spawn freeform pointer or drag onto a box"
                >
                  {pName}
                </span>
              ))}
              <div className="inline-flex items-center gap-1 ml-1">
                <Input
                  placeholder="Custom pointer..."
                  value={customPointerName}
                  onChange={(e) => setCustomPointerName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && customPointerName.trim()) {
                      spawnToken(customPointerName, 'pointer');
                      setCustomPointerName('');
                    }
                  }}
                  className="w-28 h-6 text-[11px] px-2 bg-background"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (customPointerName.trim()) {
                      spawnToken(customPointerName, 'pointer');
                      setCustomPointerName('');
                    }
                  }}
                  className="h-6 px-2 text-[11px]"
                >
                  + Pointer
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-muted-foreground mr-1">
                Coding Signs (click to place):
              </span>
              {CODING_SIGNS.map((sign) => (
                <button
                  key={sign}
                  type="button"
                  onClick={() => spawnToken(sign, 'sign')}
                  className="px-2 py-0.5 rounded-md bg-background border border-border text-xs font-mono font-semibold text-primary hover:bg-primary/10"
                >
                  {sign}
                </button>
              ))}
            </div>
          </div>

          {/* Box Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border/60">
            <div className="flex items-center gap-1.5">
              <Input
                type="number"
                placeholder="Add box..."
                value={newVal}
                onChange={(e) => setNewVal(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddBox()}
                className="w-24 h-8 text-xs"
              />
              <Button size="sm" variant="outline" onClick={handleAddBox} className="h-8 text-xs gap-1">
                <Plus className="h-3.5 w-3.5" />
                <span>Add Box</span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (workingArr.length > 0) {
                    setInitialArr((p) => p.slice(0, -1));
                    setWorkingArr((p) => p.slice(0, -1));
                  }
                }}
                disabled={workingArr.length === 0}
                className="h-8 text-xs gap-1"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove Box</span>
              </Button>
            </div>

            <div className="flex items-center gap-1.5">
              {floatingTokens.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setFloatingTokens([])}
                  className="h-8 text-xs gap-1 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear Tokens</span>
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={handleReset}
                className="h-8 text-xs gap-1 text-muted-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Moves</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Generated Java Code */}
      <div className="lg:col-span-5 flex flex-col rounded-2xl border border-border/80 bg-card/60 overflow-hidden">
        <div className="px-4 py-2.5 border-b border-border/70 flex items-center justify-between bg-muted/20">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Generated Java Code
            </span>
            <Badge variant="outline" className="text-[10px] font-mono">
              {actions.length} moves
            </Badge>
          </div>
          <Button
            size="sm"
            onClick={() => onRunInVisualizer(generatedJava)}
            className="h-7 px-3 text-xs gap-1.5 font-semibold"
          >
            <Play className="h-3 w-3 fill-current" />
            <span>Run in Visualizer</span>
          </Button>
        </div>
        <pre className="flex-1 p-4 font-mono text-xs leading-relaxed overflow-auto text-foreground bg-background/50">
          <code>{generatedJava}</code>
        </pre>
      </div>
    </div>
  );
}

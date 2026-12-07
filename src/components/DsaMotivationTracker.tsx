'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Trophy,
  Target,
  Plus,
  Calendar,
  ChevronDown,
  ChevronRight,
  Flame,
  CheckCircle2,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type TargetPeriod = 'weekly' | 'monthly';

export interface SolvedProblem {
  id: string;
  name: string;
  difficulty: Difficulty;
  date: string; // YYYY-MM-DD
  createdAt: number;
}

export interface DsaTarget {
  period: TargetPeriod;
  count: number;
}

function getTodayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getRank(total: number): { title: string; color: string } {
  if (total >= 100) return { title: 'Grandmaster', color: 'text-amber-500 border-amber-500/30 bg-amber-500/10' };
  if (total >= 50) return { title: 'Algorithm Master', color: 'text-purple-500 border-purple-500/30 bg-purple-500/10' };
  if (total >= 25) return { title: 'DSA Knight', color: 'text-blue-500 border-blue-500/30 bg-blue-500/10' };
  if (total >= 10) return { title: 'Problem Solver', color: 'text-emerald-500 border-emerald-500/30 bg-emerald-500/10' };
  return { title: 'Apprentice', color: 'text-muted-foreground border-border bg-muted/40' };
}

export function DsaMotivationTracker() {
  const [problems, setProblems] = useState<SolvedProblem[]>([]);
  const [target, setTarget] = useState<DsaTarget>({ period: 'weekly', count: 10 });
  const [problemName, setProblemName] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('Medium');
  const [expandedDate, setExpandedDate] = useState<string | null>(getTodayStr());
  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [targetInput, setTargetInput] = useState('10');

  useEffect(() => {
    try {
      const savedProblems = localStorage.getItem('codenote_dsa_log');
      if (savedProblems) setProblems(JSON.parse(savedProblems));
      const savedTarget = localStorage.getItem('codenote_dsa_target');
      if (savedTarget) {
        const parsed = JSON.parse(savedTarget);
        setTarget(parsed);
        setTargetInput(String(parsed.count));
      }
    } catch {}
  }, []);

  const saveProblems = (next: SolvedProblem[]) => {
    setProblems(next);
    try {
      localStorage.setItem('codenote_dsa_log', JSON.stringify(next));
    } catch {}
  };

  const saveTarget = (next: DsaTarget) => {
    setTarget(next);
    try {
      localStorage.setItem('codenote_dsa_target', JSON.stringify(next));
    } catch {}
  };

  const handleAddProblem = () => {
    const trimmed = problemName.trim();
    if (!trimmed) return;
    const today = getTodayStr();
    const newItem: SolvedProblem = {
      id: `prob_${Date.now()}`,
      name: trimmed,
      difficulty,
      date: today,
      createdAt: Date.now(),
    };
    saveProblems([newItem, ...problems]);
    setProblemName('');
    setExpandedDate(today);
  };

  const handleDeleteProblem = (id: string) => {
    saveProblems(problems.filter((p) => p.id !== id));
  };

  const todayStr = getTodayStr();
  const todayCount = problems.filter((p) => p.date === todayStr).length;
  const totalSolved = problems.length;
  const rank = getRank(totalSolved);

  // Target progress calculation
  const periodSolvedCount = useMemo(() => {
    const now = new Date();
    const cutoff = new Date();
    if (target.period === 'weekly') {
      cutoff.setDate(now.getDate() - 7);
    } else {
      cutoff.setDate(now.getDate() - 30);
    }
    const cutoffTime = cutoff.getTime();
    return problems.filter((p) => p.createdAt >= cutoffTime).length;
  }, [problems, target.period]);

  const targetPercent = Math.min(100, Math.round((periodSolvedCount / Math.max(1, target.count)) * 100));
  const targetAchieved = periodSolvedCount >= target.count;

  // Group by date descending
  const groupedByDate = useMemo(() => {
    const map = new Map<string, SolvedProblem[]>();
    for (const p of problems) {
      const list = map.get(p.date) || [];
      list.push(p);
      map.set(p.date, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [problems]);

  const formatDateLabel = (dateStr: string) => {
    if (dateStr === todayStr) return 'Today';
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(
      yesterday.getDate()
    ).padStart(2, '0')}`;
    if (dateStr === yStr) return 'Yesterday';
    return dateStr;
  };

  return (
    <div className="space-y-4">
      {/* 1. Total Solved & Rank Banner */}
      <div className="p-3.5 rounded-xl border border-border/80 bg-card/60 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
              <Trophy className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-semibold text-foreground">Total Solved</div>
              <div className="text-[11px] text-muted-foreground">{todayCount} solved today</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xl font-bold font-mono text-foreground">{totalSolved}</div>
            <Badge variant="outline" className={cn('text-[10px] font-medium', rank.color)}>
              {rank.title}
            </Badge>
          </div>
        </div>
      </div>

      {/* 2. Weekly / Monthly Target Achiever */}
      <div className="p-3.5 rounded-xl border border-border/80 bg-card/60 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Target className="h-3.5 w-3.5 text-primary" />
            <span>{target.period === 'weekly' ? 'Weekly' : 'Monthly'} Target</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsEditingTarget((v) => !v)}
            className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
          >
            {isEditingTarget ? 'Done' : 'Edit'}
          </Button>
        </div>

        {isEditingTarget ? (
          <div className="flex items-center gap-2 pt-1">
            <Select
              value={target.period}
              onValueChange={(val: TargetPeriod) => saveTarget({ ...target, period: val })}
            >
              <SelectTrigger className="h-8 text-xs w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="text-xs">
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
            <Input
              type="number"
              min={1}
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              className="h-8 text-xs w-20"
            />
            <Button
              size="sm"
              className="h-8 text-xs"
              onClick={() => {
                const n = Math.max(1, parseInt(targetInput, 10) || 10);
                saveTarget({ ...target, count: n });
                setIsEditingTarget(false);
              }}
            >
              Save
            </Button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                {periodSolvedCount} / {target.count} problems
              </span>
              <span className={cn('font-semibold', targetAchieved ? 'text-emerald-500' : 'text-primary')}>
                {targetPercent}%
              </span>
            </div>
            <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
              <div
                className={cn(
                  'h-full transition-all duration-300',
                  targetAchieved ? 'bg-emerald-500' : 'bg-primary'
                )}
                style={{ width: `${targetPercent}%` }}
              />
            </div>
            {targetAchieved && (
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-500 font-medium pt-0.5">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Target achieved! Keep the momentum going!</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* 3. Log Today's Solved Problem */}
      <div className="p-3.5 rounded-xl border border-border/80 bg-card/60 space-y-2.5">
        <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
          <span>Log Solved Problem</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Input
            placeholder="e.g. Insertion Sort, Two Sum..."
            value={problemName}
            onChange={(e) => setProblemName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddProblem()}
            className="h-8 text-xs bg-background"
          />
          <Select value={difficulty} onValueChange={(v: Difficulty) => setDifficulty(v)}>
            <SelectTrigger className="h-8 text-xs w-24 shrink-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="text-xs">
              <SelectItem value="Easy">Easy</SelectItem>
              <SelectItem value="Medium">Medium</SelectItem>
              <SelectItem value="Hard">Hard</SelectItem>
            </SelectContent>
          </Select>
          <Button size="icon" onClick={handleAddProblem} className="h-8 w-8 shrink-0" title="Log problem">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* 4. Clickable Day-by-Day History */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground px-1">
          <Calendar className="h-3.5 w-3.5" />
          <span>Solved History ({groupedByDate.length} days)</span>
        </div>

        {groupedByDate.length === 0 ? (
          <div className="p-4 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground">
            No problems logged yet. Add your first solved problem above!
          </div>
        ) : (
          <div className="space-y-1.5">
            {groupedByDate.map(([dateStr, items]) => {
              const isExpanded = expandedDate === dateStr;
              return (
                <div
                  key={dateStr}
                  className="rounded-xl border border-border/70 bg-card/50 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedDate(isExpanded ? null : dateStr)}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium hover:bg-muted/40 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                      )}
                      <span className="text-foreground">{formatDateLabel(dateStr)}</span>
                    </div>
                    <Badge variant="secondary" className="text-[10px] font-mono">
                      {items.length} {items.length === 1 ? 'problem' : 'problems'}
                    </Badge>
                  </button>

                  {isExpanded && (
                    <div className="px-3 pb-2.5 pt-1 space-y-1 border-t border-border/50 bg-background/40">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 py-1 px-2 rounded-md bg-muted/30 text-xs"
                        >
                          <span className="truncate font-medium text-foreground">{item.name}</span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={cn(
                                'text-[10px] px-1.5 py-0.5 rounded font-medium',
                                item.difficulty === 'Easy'
                                  ? 'bg-emerald-500/10 text-emerald-500'
                                  : item.difficulty === 'Medium'
                                  ? 'bg-amber-500/10 text-amber-500'
                                  : 'bg-rose-500/10 text-rose-500'
                              )}
                            >
                              {item.difficulty}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteProblem(item.id)}
                              className="text-muted-foreground hover:text-destructive p-0.5"
                              title="Remove"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

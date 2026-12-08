'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Trophy,
  Target,
  Plus,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Trash2,
  Sparkles,
  Palette,
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useNotes } from '@/context/NotesContext';
import { useAuth } from '@/context/AuthContext';
import { useFirestore } from '@/firebase';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';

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

export interface ColorRules {
  threshold: number;
  metColor: string;
  belowColor: string;
}

const COLOR_OPTIONS = [
  { label: 'Green', value: '#10b981' },
  { label: 'Red', value: '#ef4444' },
  { label: 'Blue', value: '#3b82f6' },
  { label: 'Amber', value: '#f59e0b' },
  { label: 'Purple', value: '#8b5cf6' },
];

function formatDateYMD(d: Date): string {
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
  const { todos } = useNotes();
  const { user } = useAuth();
  const firestore = useFirestore();
  const [problems, setProblems] = useState<SolvedProblem[]>([]);
  const [target, setTarget] = useState<DsaTarget>({ period: 'weekly', count: 10 });
  const [colorRules, setColorRules] = useState<ColorRules>({
    threshold: 3,
    metColor: '#10b981',
    belowColor: '#ef4444',
  });

  const [problemName, setProblemName] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('Medium');
  const [selectedDate, setSelectedDate] = useState<string>(formatDateYMD(new Date()));
  const [calendarMonth, setCalendarMonth] = useState<Date>(new Date());

  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [targetInput, setTargetInput] = useState('10');
  const [isEditingColors, setIsEditingColors] = useState(false);

  useEffect(() => {
    // Load local cache first for instant UI
    try {
      const savedProblems = localStorage.getItem('codenote_dsa_log');
      if (savedProblems) setProblems(JSON.parse(savedProblems));
      const savedTarget = localStorage.getItem('codenote_dsa_target');
      if (savedTarget) {
        const parsed = JSON.parse(savedTarget);
        setTarget(parsed);
        setTargetInput(String(parsed.count));
      }
      const savedColors = localStorage.getItem('codenote_dsa_color_rules');
      if (savedColors) setColorRules(JSON.parse(savedColors));
    } catch {}

    // Sync with Firestore DB
    if (!user || !firestore) return;
    const statsRef = doc(firestore, 'users', user.uid, 'studyStats', user.uid);
    const unsub = onSnapshot(statsRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data.dsaLog)) {
          setProblems(data.dsaLog);
          try { localStorage.setItem('codenote_dsa_log', JSON.stringify(data.dsaLog)); } catch {}
        }
        if (data.dsaTarget) {
          setTarget(data.dsaTarget);
          setTargetInput(String(data.dsaTarget.count));
          try { localStorage.setItem('codenote_dsa_target', JSON.stringify(data.dsaTarget)); } catch {}
        }
        if (data.dsaColorRules) {
          setColorRules(data.dsaColorRules);
          try { localStorage.setItem('codenote_dsa_color_rules', JSON.stringify(data.dsaColorRules)); } catch {}
        }
      }
    });
    return () => unsub();
  }, [user, firestore]);

  const saveProblems = (next: SolvedProblem[]) => {
    setProblems(next);
    try {
      localStorage.setItem('codenote_dsa_log', JSON.stringify(next));
    } catch {}
    if (user && firestore) {
      const statsRef = doc(firestore, 'users', user.uid, 'studyStats', user.uid);
      setDoc(statsRef, { dsaLog: next }, { merge: true }).catch(() => {});
    }
  };

  const saveTarget = (next: DsaTarget) => {
    setTarget(next);
    try {
      localStorage.setItem('codenote_dsa_target', JSON.stringify(next));
    } catch {}
    if (user && firestore) {
      const statsRef = doc(firestore, 'users', user.uid, 'studyStats', user.uid);
      setDoc(statsRef, { dsaTarget: next }, { merge: true }).catch(() => {});
    }
  };

  const saveColorRules = (next: ColorRules) => {
    setColorRules(next);
    try {
      localStorage.setItem('codenote_dsa_color_rules', JSON.stringify(next));
    } catch {}
    if (user && firestore) {
      const statsRef = doc(firestore, 'users', user.uid, 'studyStats', user.uid);
      setDoc(statsRef, { dsaColorRules: next }, { merge: true }).catch(() => {});
    }
  };

  const handleAddProblem = () => {
    const trimmed = problemName.trim();
    if (!trimmed) return;
    const today = formatDateYMD(new Date());
    const newItem: SolvedProblem = {
      id: `prob_${Date.now()}`,
      name: trimmed,
      difficulty,
      date: today,
      createdAt: Date.now(),
    };
    saveProblems([newItem, ...problems]);
    setProblemName('');
    setSelectedDate(today);
  };

  const handleDeleteProblem = (id: string) => {
    saveProblems(problems.filter((p) => p.id !== id));
  };

  // Merge solved problems + completed To-Do tasks by date
  const completedTodosByDate = useMemo(() => {
    const map = new Map<string, { id: string; name: string }[]>();
    for (const t of todos) {
      if (t.isCompleted && t.completedAt) {
        const d = t.completedAt.toDate ? t.completedAt.toDate() : new Date(t.completedAt as any);
        const dateStr = formatDateYMD(d);
        const list = map.get(dateStr) || [];
        list.push({ id: t.id, name: t.content });
        map.set(dateStr, list);
      }
    }
    return map;
  }, [todos]);

  const problemsByDate = useMemo(() => {
    const map = new Map<string, SolvedProblem[]>();
    for (const p of problems) {
      const list = map.get(p.date) || [];
      list.push(p);
      map.set(p.date, list);
    }
    return map;
  }, [problems]);

  const getCountForDate = (dateStr: string) => {
    return (problemsByDate.get(dateStr)?.length || 0) + (completedTodosByDate.get(dateStr)?.length || 0);
  };

  const todayStr = formatDateYMD(new Date());
  const todayCount = getCountForDate(todayStr);
  const totalCompletedTodos = Array.from(completedTodosByDate.values()).reduce((acc, l) => acc + l.length, 0);
  const totalSolved = problems.length + totalCompletedTodos;
  const rank = getRank(totalSolved);

  // Target progress calculation
  const periodSolvedCount = useMemo(() => {
    const now = new Date();
    const cutoff = new Date();
    cutoff.setDate(now.getDate() - (target.period === 'weekly' ? 7 : 30));
    const cutoffTime = cutoff.getTime();
    return problems.filter((p) => p.createdAt >= cutoffTime).length;
  }, [problems, target.period]);

  const targetPercent = Math.min(100, Math.round((periodSolvedCount / Math.max(1, target.count)) * 100));
  const targetAchieved = periodSolvedCount >= target.count;

  // Calendar grid days
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(formatDateYMD(new Date(year, month, d)));
    }
    return cells;
  }, [calendarMonth]);

  const selectedProblems = problemsByDate.get(selectedDate) || [];
  const selectedTodos = completedTodosByDate.get(selectedDate) || [];

  return (
    <div className="space-y-4">
      {/* 1. Total Solved & Rank Banner */}
      <div className="p-3.5 rounded-xl border border-border/80 bg-card/60 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
            <Trophy className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-foreground">Total Solved &amp; Tasks</div>
            <div className="text-[11px] text-muted-foreground">{todayCount} completed today</div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xl font-bold font-mono text-foreground">{totalSolved}</div>
          <Badge variant="outline" className={cn('text-[10px] font-medium', rank.color)}>
            {rank.title}
          </Badge>
        </div>
      </div>

      {/* 2. Weekly / Monthly Target Achiever */}
      <div className="p-3.5 rounded-xl border border-border/80 bg-card/60 space-y-2">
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
                <span>Target achieved! Keep going!</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* 3. Log Today's Solved Problem */}
      <div className="p-3.5 rounded-xl border border-border/80 bg-card/60 space-y-2">
        <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
          <span>Log Solved Problem</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Input
            placeholder="e.g. Insertion Sort..."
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

      {/* 4. Interactive Color-Coded Calendar + Color Rules */}
      <div className="p-3.5 rounded-xl border border-border/80 bg-card/60 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <CalendarIcon className="h-3.5 w-3.5 text-primary" />
            <span>
              {calendarMonth.toLocaleString('default', { month: 'short', year: 'numeric' })}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={() => setIsEditingColors((v) => !v)}
              title="Customize calendar colors & daily limit"
            >
              <Palette className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={() =>
                setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))
              }
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={() =>
                setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))
              }
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Dynamic Color Rules Editor */}
        {isEditingColors && (
          <div className="p-2.5 rounded-lg bg-muted/40 border border-border/70 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Daily goal (≥):</span>
              <Input
                type="number"
                min={1}
                value={colorRules.threshold}
                onChange={(e) =>
                  saveColorRules({ ...colorRules, threshold: Math.max(1, parseInt(e.target.value, 10) || 1) })
                }
                className="h-7 w-16 text-xs"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Goal met color:</span>
              <Select
                value={colorRules.metColor}
                onValueChange={(v) => saveColorRules({ ...colorRules, metColor: v })}
              >
                <SelectTrigger className="h-7 w-24 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="text-xs">
                  {COLOR_OPTIONS.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Below goal color:</span>
              <Select
                value={colorRules.belowColor}
                onValueChange={(v) => saveColorRules({ ...colorRules, belowColor: v })}
              >
                <SelectTrigger className="h-7 w-24 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="text-xs">
                  {COLOR_OPTIONS.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-muted-foreground font-medium">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
            <div key={i}>{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((dateStr, idx) => {
            if (!dateStr) return <div key={idx} className="h-7" />;
            const count = getCountForDate(dateStr);
            const dayNum = parseInt(dateStr.split('-')[2], 10);
            const isSelected = selectedDate === dateStr;
            const bgColor =
              count >= colorRules.threshold
                ? colorRules.metColor
                : count > 0
                ? colorRules.belowColor
                : undefined;

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => setSelectedDate(dateStr)}
                style={bgColor ? { backgroundColor: bgColor, color: '#ffffff' } : undefined}
                className={cn(
                  'h-7 rounded-md text-[11px] font-mono flex items-center justify-center transition-all',
                  !bgColor && 'bg-muted/30 text-foreground hover:bg-muted/60',
                  isSelected && 'ring-2 ring-primary ring-offset-1 ring-offset-background font-bold'
                )}
                title={`${dateStr}: ${count} completed`}
              >
                {dayNum}
              </button>
            );
          })}
        </div>

        {/* Selected Date History */}
        <div className="pt-2 border-t border-border/60 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
            <span>{selectedDate === todayStr ? 'Today' : selectedDate}</span>
            <span>{selectedProblems.length + selectedTodos.length} completed</span>
          </div>

          {selectedProblems.length === 0 && selectedTodos.length === 0 ? (
            <div className="text-[11px] text-muted-foreground/80 py-1">
              No problems or tasks completed on this date.
            </div>
          ) : (
            <div className="space-y-1 max-h-36 overflow-y-auto">
              {selectedProblems.map((item) => (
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
              {selectedTodos.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 py-1 px-2 rounded-md bg-primary/5 border border-primary/15 text-xs"
                >
                  <span className="truncate font-medium text-foreground">{t.name}</span>
                  <Badge variant="outline" className="text-[10px] shrink-0">
                    Task
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

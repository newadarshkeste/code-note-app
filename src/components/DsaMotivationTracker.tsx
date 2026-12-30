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
  Flame,
  BarChart3,
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useNotes } from '@/context/NotesContext';
import { useAuth } from '@/context/AuthContext';
import { useFirestore } from '@/firebase';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
} from 'recharts';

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
  const [chartPeriod, setChartPeriod] = useState<'weekly' | 'monthly' | 'yearly'>('weekly');

  useEffect(() => {
    if (!user) {
      setProblems([]);
      setTarget({ period: 'weekly', count: 10 });
      setTargetInput('10');
      setColorRules({ threshold: 3, metColor: '#10b981', belowColor: '#ef4444' });
      return;
    }

    const logKey = `codenote_dsa_log_${user.uid}`;
    const targetKey = `codenote_dsa_target_${user.uid}`;
    const colorKey = `codenote_dsa_color_rules_${user.uid}`;

    // Load user-scoped local cache first
    try {
      const savedProblems = localStorage.getItem(logKey);
      setProblems(savedProblems ? JSON.parse(savedProblems) : []);
      const savedTarget = localStorage.getItem(targetKey);
      if (savedTarget) {
        const parsed = JSON.parse(savedTarget);
        setTarget(parsed);
        setTargetInput(String(parsed.count));
      } else {
        setTarget({ period: 'weekly', count: 10 });
        setTargetInput('10');
      }
      const savedColors = localStorage.getItem(colorKey);
      if (savedColors) setColorRules(JSON.parse(savedColors));
      else setColorRules({ threshold: 3, metColor: '#10b981', belowColor: '#ef4444' });
    } catch {}

    // Sync with Firestore DB
    if (!firestore) return;
    const statsRef = doc(firestore, 'users', user.uid, 'studyStats', user.uid);
    const unsub = onSnapshot(statsRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data.dsaLog)) {
          setProblems(data.dsaLog);
          try { localStorage.setItem(logKey, JSON.stringify(data.dsaLog)); } catch {}
        }
        if (data.dsaTarget) {
          setTarget(data.dsaTarget);
          setTargetInput(String(data.dsaTarget.count));
          try { localStorage.setItem(targetKey, JSON.stringify(data.dsaTarget)); } catch {}
        }
        if (data.dsaColorRules) {
          setColorRules(data.dsaColorRules);
          try { localStorage.setItem(colorKey, JSON.stringify(data.dsaColorRules)); } catch {}
        }
      }
    }, () => {
      // Ignore transient Firestore watch-stream errors
    });

    const handleDsaLogUpdated = () => {
      try {
        const raw = localStorage.getItem(logKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          setProblems(parsed);
          if (firestore) {
            setDoc(doc(firestore, 'users', user.uid, 'studyStats', user.uid), { dsaLog: parsed }, { merge: true }).catch(() => {});
          }
        }
      } catch {}
    };
    window.addEventListener('codenote:dsa-log-updated', handleDsaLogUpdated);

    return () => {
      window.removeEventListener('codenote:dsa-log-updated', handleDsaLogUpdated);
      try {
        unsub();
      } catch {
        // Ignore Firestore internal assertion on cleanup
      }
    };
  }, [user, firestore]);

  const saveProblems = (next: SolvedProblem[]) => {
    setProblems(next);
    if (!user) return;
    try {
      localStorage.setItem(`codenote_dsa_log_${user.uid}`, JSON.stringify(next));
    } catch {}
    if (firestore) {
      const statsRef = doc(firestore, 'users', user.uid, 'studyStats', user.uid);
      setDoc(statsRef, { dsaLog: next }, { merge: true }).catch(() => {});
    }
  };

  const saveTarget = (next: DsaTarget) => {
    setTarget(next);
    if (!user) return;
    try {
      localStorage.setItem(`codenote_dsa_target_${user.uid}`, JSON.stringify(next));
    } catch {}
    if (firestore) {
      const statsRef = doc(firestore, 'users', user.uid, 'studyStats', user.uid);
      setDoc(statsRef, { dsaTarget: next }, { merge: true }).catch(() => {});
    }
  };

  const saveColorRules = (next: ColorRules) => {
    setColorRules(next);
    if (!user) return;
    try {
      localStorage.setItem(`codenote_dsa_color_rules_${user.uid}`, JSON.stringify(next));
    } catch {}
    if (firestore) {
      const statsRef = doc(firestore, 'users', user.uid, 'studyStats', user.uid);
      setDoc(statsRef, { dsaColorRules: next }, { merge: true }).catch(() => {});
    }
  };

  const handleAddProblem = () => {
    const trimmed = problemName.trim();
    if (!trimmed) return;
    const targetDate = selectedDate || formatDateYMD(new Date());
    const [y, m, d] = targetDate.split('-').map(Number);
    const dateTimestamp = new Date(y, m - 1, d, 12, 0, 0).getTime();
    const newItem: SolvedProblem = {
      id: `prob_${Date.now()}`,
      name: trimmed,
      difficulty,
      date: targetDate,
      createdAt: dateTimestamp,
    };
    saveProblems([newItem, ...problems]);
    setProblemName('');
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

  // Merge manual/Firestore DSA log + Practice Logs checkboxes from LibraryExplorer
  const mergedProblems = useMemo(() => {
    const combined: SolvedProblem[] = [...problems];
    const seen = new Set(problems.map((p) => `${p.date}::${p.name.toLowerCase()}`));

    if (user && typeof window !== 'undefined') {
      try {
        const rawPractice = localStorage.getItem(`codenote_practice_state_${user.uid}`);
        if (rawPractice) {
          const state = JSON.parse(rawPractice);
          const history: Array<{ id: string; noteId?: string; title: string; topicName?: string; date: string; time?: string; timestamp?: number }> =
            Array.isArray(state?.history) ? state.history : [];
          for (const entry of history) {
            const label = entry.topicName
              ? `${entry.title} (${entry.topicName}${entry.time ? ` · ${entry.time}` : ''})`
              : entry.title;
            const keyExact = `${entry.date}::${label.toLowerCase()}`;
            const keyTitle = `${entry.date}::${entry.title.toLowerCase()}`;
            if (seen.has(keyExact) || seen.has(keyTitle)) continue;
            // Also avoid duplicating if manual/auto log starts with the same title on the same day
            const prefixMatch = combined.some(
              (p) => p.date === entry.date && p.name.toLowerCase().startsWith(entry.title.toLowerCase())
            );
            if (prefixMatch) continue;
            seen.add(keyExact);
            combined.push({
              id: entry.id || `prac_${entry.noteId || entry.title}_${entry.date}`,
              name: label,
              difficulty: 'Medium',
              date: entry.date,
              createdAt: entry.timestamp || Date.now(),
            });
          }
        }
      } catch {}
    }

    return combined;
  }, [problems, user]);

  const problemsByDate = useMemo(() => {
    const map = new Map<string, SolvedProblem[]>();
    for (const p of mergedProblems) {
      const list = map.get(p.date) || [];
      list.push(p);
      map.set(p.date, list);
    }
    return map;
  }, [mergedProblems]);

  const getCountForDate = (dateStr: string) => {
    return (problemsByDate.get(dateStr)?.length || 0) + (completedTodosByDate.get(dateStr)?.length || 0);
  };

  const todayStr = formatDateYMD(new Date());
  const todayCount = getCountForDate(todayStr);
  const totalCompletedTodos = Array.from(completedTodosByDate.values()).reduce((acc, l) => acc + l.length, 0);
  const totalSolved = mergedProblems.length + totalCompletedTodos;
  const rank = getRank(totalSolved);

  // Calculate consecutive-day streak directly from calendar data
  const calendarStreak = useMemo(() => {
    let streak = 0;
    const d = new Date();
    // If nothing logged today yet, check starting from yesterday
    if (getCountForDate(formatDateYMD(d)) === 0) {
      d.setDate(d.getDate() - 1);
    }
    while (getCountForDate(formatDateYMD(d)) > 0) {
      streak++;
      d.setDate(d.getDate() - 1);
    }
    return streak;
  }, [problemsByDate, completedTodosByDate]);

  // Sync user's latest solved count & streak to Community Leaderboard when Share Progress is enabled
  useEffect(() => {
    if (!user) return;
    let shareProgress = true;
    let displayName = user.displayName || user.email?.split('@')[0] || 'Coder';
    let targetRole = 'Developer';
    let bio = '';

    try {
      const rawProfile = localStorage.getItem(`codenote_profile_${user.uid}`);
      if (rawProfile) {
        const parsed = JSON.parse(rawProfile);
        shareProgress = parsed.shareProgress !== false;
        if (parsed.displayName) displayName = parsed.displayName;
        if (parsed.targetRole) targetRole = parsed.targetRole;
        if (parsed.bio) bio = parsed.bio;
      }
    } catch {}

    if (!shareProgress) return;

    const entry = {
      uid: user.uid,
      displayName,
      targetRole,
      bio,
      totalSolved,
      streak: calendarStreak,
    };

    try {
      const rawComm = localStorage.getItem('codenote_community_progress');
      const list = rawComm ? JSON.parse(rawComm) : [];
      const next = [entry, ...list.filter((c: any) => c.uid !== user.uid)];
      localStorage.setItem('codenote_community_progress', JSON.stringify(next));
    } catch {}

    if (firestore) {
      setDoc(doc(firestore, 'communityProgress', user.uid), entry, { merge: true }).catch(() => {});
    }
  }, [user, firestore, totalSolved, calendarStreak]);

  const [showPeriodList, setShowPeriodList] = useState<'none' | 'thisWeek' | 'lastWeek' | 'thisMonth'>('none');

  // Calendar-aligned Weekly (Monday reset) & Monthly (1st of month reset) breakdown anchored to selectedDate
  const periodStats = useMemo(() => {
    const [sy, sm, sd] = selectedDate.split('-').map(Number);
    const anchor = new Date(sy, (sm || 1) - 1, sd || 1);
    const dayOfWeek = anchor.getDay(); // 0 = Sun, 1 = Mon, ...
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

    const thisWeekStart = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - diffToMonday);
    const thisWeekEnd = new Date(thisWeekStart.getFullYear(), thisWeekStart.getMonth(), thisWeekStart.getDate() + 6);
    const lastWeekStart = new Date(thisWeekStart.getFullYear(), thisWeekStart.getMonth(), thisWeekStart.getDate() - 7);
    const lastWeekEnd = new Date(thisWeekStart.getFullYear(), thisWeekStart.getMonth(), thisWeekStart.getDate() - 1);

    const thisWeekStartStr = formatDateYMD(thisWeekStart);
    const thisWeekEndStr = formatDateYMD(thisWeekEnd);
    const lastWeekStartStr = formatDateYMD(lastWeekStart);
    const lastWeekEndStr = formatDateYMD(lastWeekEnd);

    const thisMonthPrefix = `${anchor.getFullYear()}-${String(anchor.getMonth() + 1).padStart(2, '0')}`;
    const lastMonthDate = new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1);
    const lastMonthPrefix = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;

    const thisWeek = mergedProblems.filter((p) => p.date >= thisWeekStartStr && p.date <= thisWeekEndStr);
    const lastWeek = mergedProblems.filter((p) => p.date >= lastWeekStartStr && p.date <= lastWeekEndStr);
    const thisMonth = mergedProblems.filter((p) => p.date.startsWith(thisMonthPrefix));
    const lastMonth = mergedProblems.filter((p) => p.date.startsWith(lastMonthPrefix));

    const fmtShort = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const weekLabel = `${fmtShort(thisWeekStart)} – ${fmtShort(thisWeekEnd)}`;
    const monthLabel = anchor.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

    return { thisWeek, lastWeek, thisMonth, lastMonth, weekLabel, monthLabel };
  }, [mergedProblems, selectedDate]);

  // Target progress calculation (resets every Monday for weekly, 1st of month for monthly)
  const periodSolvedCount = target.period === 'weekly'
    ? periodStats.thisWeek.length
    : periodStats.thisMonth.length;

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

  // Animated Progress Graph Data (Weekly / Monthly / Yearly)
  const chartData = useMemo(() => {
    if (chartPeriod === 'weekly') {
      const days: { label: string; count: number }[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = formatDateYMD(d);
        days.push({
          label: d.toLocaleDateString('en-US', { weekday: 'short' }),
          count: getCountForDate(dateStr),
        });
      }
      return days;
    }

    if (chartPeriod === 'monthly') {
      const days: { label: string; count: number }[] = [];
      for (let i = 29; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = formatDateYMD(d);
        days.push({
          label: `${d.getDate()}/${d.getMonth() + 1}`,
          count: getCountForDate(dateStr),
        });
      }
      return days;
    }

    // Yearly (last 12 months)
    const months: { label: string; count: number }[] = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      let sum = 0;
      problemsByDate.forEach((list, dateKey) => {
        if (dateKey.startsWith(ym)) sum += list.length;
      });
      completedTodosByDate.forEach((list, dateKey) => {
        if (dateKey.startsWith(ym)) sum += list.length;
      });
      months.push({
        label: d.toLocaleDateString('en-US', { month: 'short' }),
        count: sum,
      });
    }
    return months;
  }, [chartPeriod, problemsByDate, completedTodosByDate]);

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
            <div className="text-[11px] text-muted-foreground flex items-center gap-2">
              <span>{todayCount} today</span>
              <span className="inline-flex items-center gap-0.5 text-orange-500 font-semibold">
                <Flame className="h-3 w-3" />
                {calendarStreak}d streak
              </span>
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xl font-bold font-mono text-foreground">{totalSolved}</div>
          <Badge variant="outline" className={cn('text-[10px] font-medium', rank.color)}>
            {rank.title}
          </Badge>
        </div>
      </div>

      {/* 1.5. Animated Progress Graph (Weekly / Monthly / Yearly) */}
      <div className="p-3.5 rounded-xl border border-border/80 bg-card/60 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <BarChart3 className="h-3.5 w-3.5 text-primary" />
            <span>Progress Graph</span>
          </span>
          <div className="flex items-center bg-muted/60 p-0.5 rounded-lg border border-border/70 text-[10px]">
            {(['weekly', 'monthly', 'yearly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setChartPeriod(p)}
                className={cn(
                  'px-2 py-0.5 rounded-md capitalize font-medium transition-all',
                  chartPeriod === p
                    ? 'bg-background text-foreground shadow-2xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="h-36 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="dsaProgressGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.4} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                axisLine={false}
                tickLine={false}
              />
              <RechartsTooltip
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  borderColor: 'hsl(var(--border))',
                  borderRadius: '8px',
                  fontSize: '11px',
                }}
              />
              <Area
                type="monotone"
                dataKey="count"
                name="Solved"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#dsaProgressGrad)"
                isAnimationActive={true}
                animationDuration={600}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Weekly / Monthly Target Achiever */}
      <div className="p-3.5 rounded-xl border border-border/80 bg-card/60 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Target className="h-3.5 w-3.5 text-primary" />
            <span>{target.period === 'weekly' ? 'Weekly' : 'Monthly'} Target</span>
            <span className="text-[10px] font-normal text-muted-foreground">
              ({target.period === 'weekly' ? periodStats.weekLabel : periodStats.monthLabel})
            </span>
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

            {/* Weekly (Mon–Sun) & Monthly breakdown + clickable solved list */}
            <div className="grid grid-cols-3 gap-1.5 pt-1.5 border-t border-border/50 text-[11px]">
              <button
                type="button"
                onClick={() => setShowPeriodList((v) => (v === 'thisWeek' ? 'none' : 'thisWeek'))}
                className={cn(
                  'px-2 py-1 rounded-md text-left transition-colors border',
                  showPeriodList === 'thisWeek'
                    ? 'bg-primary/10 border-primary/30 text-primary font-medium'
                    : 'bg-muted/30 border-transparent hover:bg-muted/60 text-muted-foreground'
                )}
              >
                <div className="text-[10px] opacity-80">This Week</div>
                <div className="font-semibold text-foreground">{periodStats.thisWeek.length} solved</div>
              </button>
              <button
                type="button"
                onClick={() => setShowPeriodList((v) => (v === 'lastWeek' ? 'none' : 'lastWeek'))}
                className={cn(
                  'px-2 py-1 rounded-md text-left transition-colors border',
                  showPeriodList === 'lastWeek'
                    ? 'bg-primary/10 border-primary/30 text-primary font-medium'
                    : 'bg-muted/30 border-transparent hover:bg-muted/60 text-muted-foreground'
                )}
              >
                <div className="text-[10px] opacity-80">Last Week</div>
                <div className="font-semibold text-foreground">{periodStats.lastWeek.length} solved</div>
              </button>
              <button
                type="button"
                onClick={() => setShowPeriodList((v) => (v === 'thisMonth' ? 'none' : 'thisMonth'))}
                className={cn(
                  'px-2 py-1 rounded-md text-left transition-colors border',
                  showPeriodList === 'thisMonth'
                    ? 'bg-primary/10 border-primary/30 text-primary font-medium'
                    : 'bg-muted/30 border-transparent hover:bg-muted/60 text-muted-foreground'
                )}
              >
                <div className="text-[10px] opacity-80">This Month</div>
                <div className="font-semibold text-foreground">{periodStats.thisMonth.length} solved</div>
              </button>
            </div>

            {showPeriodList !== 'none' && (
              <div className="mt-2 pt-2 border-t border-border/50 max-h-36 overflow-y-auto space-y-1">
                {(showPeriodList === 'thisWeek'
                  ? periodStats.thisWeek
                  : showPeriodList === 'lastWeek'
                    ? periodStats.lastWeek
                    : periodStats.thisMonth
                ).length === 0 ? (
                  <p className="text-[11px] text-muted-foreground py-1">No problems logged in this period.</p>
                ) : (
                  (showPeriodList === 'thisWeek'
                    ? periodStats.thisWeek
                    : showPeriodList === 'lastWeek'
                      ? periodStats.lastWeek
                      : periodStats.thisMonth
                  ).map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-[11px] px-2 py-1 rounded bg-muted/30"
                    >
                      <span className="truncate font-medium text-foreground">{p.name}</span>
                      <span className="text-[10px] text-muted-foreground shrink-0 ml-2">{p.date}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* 3. Log Solved Problem (for Selected Date) */}
      <div className="p-3.5 rounded-xl border border-border/80 bg-card/60 space-y-2">
        <div className="text-xs font-semibold text-foreground flex items-center justify-between gap-1.5">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
            <span>Log Solved Problem</span>
          </span>
          <Badge variant="outline" className="text-[10px] font-mono">
            {selectedDate === todayStr ? 'Today' : selectedDate}
          </Badge>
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

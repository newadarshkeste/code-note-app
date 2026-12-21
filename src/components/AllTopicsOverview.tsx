'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useNotes } from '@/context/NotesContext';
import { useUI } from '@/context/UIContext';
import { useAuth } from '@/context/AuthContext';
import { getAllLocalNotes } from '@/lib/indexedDb';
import { FolderIconPickerDialog } from './FolderIconPickerDialog';
import { getFolderIconOption, loadSavedFolderIcons, saveFolderIconKey } from '@/lib/folderIcons';
import {
  PRESET_CATEGORIES,
  PREFS_UPDATED_EVENT,
  loadFavoriteTopics,
  toggleFavoriteTopic,
  loadRecentTopics,
  recordTopicVisit,
  loadTopicCategories,
  saveTopicCategory,
  type RecentTopicEntry,
} from '@/lib/workspacePrefs';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Folder,
  Search,
  Plus,
  BookOpen,
  ArrowRight,
  MoreHorizontal,
  Pencil,
  Trash2,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  BrainCircuit,
  Flame,
  Clock,
  TrendingUp,
  LayoutGrid,
  List as ListIcon,
  Palette,
  Star,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { ScrollArea } from './ui/scroll-area';
import { Skeleton } from './ui/skeleton';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function AllTopicsOverview() {
  const { user } = useAuth();
  const {
    topics,
    topicsLoading,
    setActiveTopicId,
    setActiveNoteId,
    addTopic,
    updateTopic,
    deleteTopic,
    activeTopicId,
    studyStats,
  } = useNotes();
  const { setMainDestination, setPlaygroundTab } = useUI();

  const [searchQuery, setSearchQuery] = useState('');
  const [isNewTopicDialogOpen, setIsNewTopicDialogOpen] = useState(false);
  const [newTopicName, setNewTopicName] = useState('');
  const [renameTopic, setRenameTopic] = useState<any | null>(null);
  const [renamingName, setRenamingName] = useState('');
  const [studySecondsToday, setStudySecondsToday] = useState(0);
  const [topicNoteCounts, setTopicNoteCounts] = useState<Record<string, { total: number; completed: number }>>({});
  const [weekActivity, setWeekActivity] = useState<boolean[]>([false, false, false, false, false, false, false]);
  const [savedIcons, setSavedIcons] = useState<Record<string, string>>({});
  const [iconPickerTopic, setIconPickerTopic] = useState<any | null>(null);
  const [topicViewMode, setTopicViewMode] = useState<'grid' | 'list'>('grid');
  const [topicSort, setTopicSort] = useState<'recent' | 'name' | 'notes'>('recent');
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [topicCategories, setTopicCategories] = useState<Record<string, string>>({});
  const [recentEntries, setRecentEntries] = useState<RecentTopicEntry[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [editingCategory, setEditingCategory] = useState<string>('');

  const firstName = user?.displayName ? user.displayName.split(' ')[0] : 'Coder';

  // 1. Real Screen-Up / Study Time Tracker (increments every 15s while tab is visible)
  useEffect(() => {
    if (!user) return;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const key = `codenote_study_time_${user.uid}_${todayStr}`;

    try {
      const saved = parseInt(localStorage.getItem(key) || '0', 10);
      if (!isNaN(saved)) setStudySecondsToday(saved);
    } catch {}

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        setStudySecondsToday((prev) => {
          const next = prev + 15;
          try {
            localStorage.setItem(key, String(next));
          } catch {}
          return next;
        });
      }
    }, 15000);

    return () => clearInterval(interval);
  }, [user]);

  // 2. Real per-topic note counts, completion %, and 7-day activity dots
  useEffect(() => {
    if (!user) return;
    const loadStats = async () => {
      setSavedIcons(loadSavedFolderIcons(user.uid));
      setFavoriteIds(loadFavoriteTopics(user.uid));
      setTopicCategories(loadTopicCategories(user.uid));
      setRecentEntries(loadRecentTopics(user.uid));
      try {
        const allNotes = await getAllLocalNotes();
        const rawCompleted = localStorage.getItem(`codenote_completed_notes_${user.uid}`);
        const completedMap: Record<string, { completedAt: string }> = rawCompleted ? JSON.parse(rawCompleted) : {};

        const counts: Record<string, { total: number; completed: number }> = {};
        for (const n of allNotes) {
          if (n.type === 'folder') continue;
          if (!counts[n.topicId]) counts[n.topicId] = { total: 0, completed: 0 };
          counts[n.topicId].total += 1;
          if (completedMap[n.id]) counts[n.topicId].completed += 1;
        }
        setTopicNoteCounts(counts);

        // 7-day activity (Sun..Sat)
        const rawDsa = localStorage.getItem(`codenote_dsa_log_${user.uid}`);
        const dsaList: { date: string }[] = rawDsa ? JSON.parse(rawDsa) : [];
        const activeDates = new Set<string>([
          ...dsaList.map((d) => d.date),
          ...Object.values(completedMap).map((c) => c.completedAt),
        ]);

        const now = new Date();
        const sunday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
        const dots: boolean[] = [];
        for (let i = 0; i < 7; i++) {
          const d = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + i);
          const dStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          dots.push(activeDates.has(dStr));
        }
        setWeekActivity(dots);
      } catch {}
    };
    loadStats();
    window.addEventListener(PREFS_UPDATED_EVENT, loadStats);
    return () => window.removeEventListener(PREFS_UPDATED_EVENT, loadStats);
  }, [user, topics]);

  const formattedStudyTime = useMemo(() => {
    const mins = Math.floor(studySecondsToday / 60);
    if (mins < 60) return `${mins}m studied`;
    const hrs = (studySecondsToday / 3600).toFixed(1);
    return `${hrs} hrs studied`;
  }, [studySecondsToday]);

  const overallCompletion = useMemo(() => {
    const vals = Object.values(topicNoteCounts);
    const total = vals.reduce((acc, v) => acc + v.total, 0);
    const completed = vals.reduce((acc, v) => acc + v.completed, 0);
    if (total === 0) return 0;
    return Math.round((completed / total) * 100);
  }, [topicNoteCounts]);

  const handleAddTopic = async () => {
    if (newTopicName.trim()) {
      await addTopic(newTopicName.trim());
      setNewTopicName('');
      setIsNewTopicDialogOpen(false);
    }
  };

  const handleRenameTopic = async () => {
    if (renameTopic && renamingName.trim()) {
      await updateTopic(renameTopic.id, renamingName.trim());
      if (user?.uid) {
        setTopicCategories(saveTopicCategory(user.uid, renameTopic.id, editingCategory));
      }
      setRenameTopic(null);
      setRenamingName('');
      setEditingCategory('');
    }
  };

  const handleDeleteClick = (topic: any) => {
    if (window.confirm(`Are you sure you want to delete the topic "${topic.name}" and all its notes?`)) {
      deleteTopic(topic.id);
    }
  };

  const handleOpenPlayground = (tab: 'array' | 'recursion') => {
    setMainDestination('playground');
    setPlaygroundTab(tab);
  };

  const availableCategories = useMemo(() => {
    const used = new Set<string>();
    for (const t of topics) {
      const cat = topicCategories[t.id];
      if (cat) used.add(cat);
    }
    return Array.from(used).sort((a, b) => a.localeCompare(b));
  }, [topics, topicCategories]);

  const filteredTopics = useMemo(() => {
    const lastActiveMap = new Map(recentEntries.map((e) => [e.topicId, e.visitedAt]));
    let list = topics.filter((t) => {
      if (selectedCategory !== 'ALL' && topicCategories[t.id] !== selectedCategory) return false;
      return true;
    });
    if (topicSort === 'name') {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    } else if (topicSort === 'notes') {
      list = [...list].sort((a, b) => (topicNoteCounts[b.id]?.total || 0) - (topicNoteCounts[a.id]?.total || 0));
    } else {
      list = [...list].sort((a, b) => (lastActiveMap.get(b.id) || 0) - (lastActiveMap.get(a.id) || 0));
    }
    return list;
  }, [topics, topicCategories, selectedCategory, topicSort, recentEntries, topicNoteCounts]);

  return (
    <div className="h-full w-full flex flex-col bg-background min-h-0 select-none">
      <ScrollArea className="flex-grow min-h-0">
        <div className="py-5 px-4 sm:px-6 max-w-[880px] mx-auto space-y-5">
          {/* 1. Modern Notebook Home Hero */}
          <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-[11px] font-medium text-primary flex items-center gap-1.5">
                <Sparkles className="h-3 w-3" />
                <span>{getGreeting()}, {firstName}</span>
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Your Study Workspace
              </h1>
              <p className="text-[11px] text-muted-foreground">
                {topics.length} study topic{topics.length === 1 ? '' : 's'} organized in your notebook
                {favoriteIds.length > 0 ? ` · ${favoriteIds.length} favorited` : ''}
              </p>
            </div>

            <Button
              size="sm"
              onClick={() => setIsNewTopicDialogOpen(true)}
              className="gap-1.5 h-8 px-3.5 text-xs font-semibold shadow-xs rounded-lg self-start sm:self-auto"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Topic</span>
            </Button>
          </section>

          {/* 1.5 Real-Time Stats Row (Compact ~65px) */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Card 1: Streak + 7-Day Activity */}
            <div className="px-3.5 py-2.5 rounded-xl border border-border/80 bg-card/70 flex items-center justify-between gap-2 shadow-2xs min-h-[64px]">
              <div className="space-y-0.5">
                <div className="text-sm font-bold tracking-tight text-foreground">
                  {studyStats.streak.current}d Streak
                </div>
                <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Flame className="h-3 w-3 text-orange-500" />
                  <span>{studyStats.streak.current > 0 ? 'Active daily' : 'Start today'}</span>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <div className="grid grid-cols-7 gap-1 text-[9px] font-medium text-muted-foreground text-center">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                    <span key={i} className="w-2.5">{d}</span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {weekActivity.map((active, i) => (
                    <span
                      key={i}
                      className={`h-2.5 w-2.5 rounded-full transition-colors ${
                        active ? 'bg-emerald-500 shadow-xs' : 'bg-muted/60 border border-border/60'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Card 2: Today's Study / Screen-Up Time */}
            <div className="px-3.5 py-2.5 rounded-xl border border-border/80 bg-card/70 flex items-center justify-between gap-2 shadow-2xs min-h-[64px]">
              <div className="space-y-0.5">
                <div className="text-sm font-bold tracking-tight text-foreground">
                  {formattedStudyTime}
                </div>
                <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3 text-blue-500" />
                  <span>Today&apos;s session</span>
                </div>
              </div>
              <div className="h-8 w-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-500 shrink-0">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>

            {/* Card 3: Overall Completion */}
            <div className="px-3.5 py-2.5 rounded-xl border border-border/80 bg-card/70 flex items-center justify-between gap-2 shadow-2xs min-h-[64px]">
              <div className="space-y-0.5">
                <div className="text-sm font-bold tracking-tight text-foreground">
                  {overallCompletion}% completed
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {topics.length} topics organized
                </div>
              </div>
              <div className="relative h-9 w-9 shrink-0 flex items-center justify-center">
                <svg className="h-9 w-9 -rotate-90" viewBox="0 0 36 36">
                  <circle
                    cx="18"
                    cy="18"
                    r="14"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.5"
                    className="text-muted/40"
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r="14"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.5"
                    strokeDasharray={`${(overallCompletion / 100) * 87.96} 87.96`}
                    strokeLinecap="round"
                    className="text-primary transition-all duration-500"
                  />
                </svg>
              </div>
            </div>
          </section>

          {/* 2. Guided Interactive Tools */}
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Interactive Playground
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div
                onClick={() => handleOpenPlayground('array')}
                className="group flex items-center justify-between gap-3 p-4 rounded-2xl border border-blue-500/30 bg-gradient-to-br from-blue-500/15 via-card to-card hover:border-blue-500/60 transition-all cursor-pointer shadow-xs min-h-[120px]"
              >
                <div className="flex flex-col justify-between h-full gap-3 min-w-0">
                  <div className="flex items-start gap-3">
                    <div className="h-9 w-9 rounded-xl bg-blue-500/20 border border-blue-500/30 text-blue-400 flex items-center justify-center shrink-0">
                      <SlidersHorizontal className="h-4 w-4" />
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-sm font-bold text-foreground">Code Visualizer</h3>
                        <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
                          Live Debugger
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-snug">
                        Step through Java code, variables, and recursion trees live.
                      </p>
                    </div>
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-blue-600 text-white group-hover:bg-blue-500 transition-colors">
                      Launch Visualizer <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </div>
                <div className="hidden sm:flex shrink-0 w-24 h-20 rounded-lg border border-blue-500/20 bg-background/60 p-2 flex-col items-center justify-center gap-1.5" aria-hidden="true">
                  <div className="w-8 h-3 rounded bg-blue-500/40" />
                  <div className="flex gap-2">
                    <div className="w-6 h-3 rounded bg-blue-400/30" />
                    <div className="w-6 h-3 rounded bg-blue-400/30" />
                  </div>
                  <div className="flex gap-1">
                    <div className="w-3.5 h-2.5 rounded bg-blue-300/25" />
                    <div className="w-3.5 h-2.5 rounded bg-blue-300/25" />
                    <div className="w-3.5 h-2.5 rounded bg-blue-300/25" />
                  </div>
                </div>
              </div>

              <div
                onClick={() => handleOpenPlayground('recursion')}
                className="group flex items-center justify-between gap-3 p-4 rounded-2xl border border-purple-500/30 bg-gradient-to-br from-purple-500/15 via-card to-card hover:border-purple-500/60 transition-all cursor-pointer shadow-xs min-h-[120px]"
              >
                <div className="flex flex-col justify-between h-full gap-3 min-w-0">
                  <div className="flex items-start gap-3">
                    <div className="h-9 w-9 rounded-xl bg-purple-500/20 border border-purple-500/30 text-purple-400 flex items-center justify-center shrink-0">
                      <Share2 className="h-4 w-4" />
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-sm font-bold text-foreground">Drawing Board</h3>
                        <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-400 border border-purple-500/30">
                          Excalidraw
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-snug">
                        Sketch algorithms, trees, and diagrams &amp; save them.
                      </p>
                    </div>
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-purple-600 text-white group-hover:bg-purple-500 transition-colors">
                      Open Board <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </div>
                <div className="hidden sm:flex shrink-0 w-24 h-20 rounded-lg border border-purple-500/20 bg-background/60 p-2 items-center justify-center" aria-hidden="true">
                  <svg viewBox="0 0 64 48" className="w-full h-full stroke-purple-400/70 fill-none" strokeWidth="2">
                    <rect x="22" y="4" width="20" height="10" rx="3" />
                    <path d="M32 14v8M20 22h24M20 22v6M44 22v6" />
                    <rect x="8" y="28" width="22" height="10" rx="3" />
                    <circle cx="44" cy="33" r="6" />
                  </svg>
                </div>
              </div>
            </div>
          </section>

          {/* 3. Study Topics Directory */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Study Topics ({filteredTopics.length})
                </h2>
                <div className="inline-flex items-center rounded-lg border border-border/70 bg-card/60 p-0.5">
                  <button
                    type="button"
                    onClick={() => setTopicViewMode('grid')}
                    title="Grid view"
                    aria-label="Grid view"
                    className={cn(
                      'p-1 rounded-md transition-colors',
                      topicViewMode === 'grid' ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setTopicViewMode('list')}
                    title="List view"
                    aria-label="List view"
                    className={cn(
                      'p-1 rounded-md transition-colors',
                      topicViewMode === 'list' ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <ListIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-muted-foreground">Sort:</span>
                <select
                  value={topicSort}
                  onChange={(e) => setTopicSort(e.target.value as 'recent' | 'name' | 'notes')}
                  aria-label="Sort topics"
                  className="bg-card border border-border/70 rounded-lg px-2 py-1 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="recent">Last Active</option>
                  <option value="name">Name (A–Z)</option>
                  <option value="notes">Most Notes</option>
                </select>
              </div>
            </div>

            {availableCategories.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('ALL')}
                  className={cn(
                    'px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-colors',
                    selectedCategory === 'ALL'
                      ? 'bg-primary/15 text-primary border-primary/40'
                      : 'bg-card/60 text-muted-foreground border-border/70 hover:text-foreground'
                  )}
                >
                  All Topics
                </button>
                {availableCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={cn(
                      'px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-colors',
                      selectedCategory === cat
                        ? 'bg-primary/15 text-primary border-primary/40'
                        : 'bg-card/60 text-muted-foreground border-border/70 hover:text-foreground'
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            {topicsLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            ) : filteredTopics.length > 0 ? (
              <div
                className={cn(
                  topicViewMode === 'grid'
                    ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5'
                    : 'flex flex-col gap-2'
                )}
              >
                {filteredTopics.map((topic) => {
                  const counts = topicNoteCounts[topic.id];
                  const pct = counts && counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : null;
                  const category = topicCategories[topic.id];
                  const isFav = favoriteIds.includes(topic.id);

                  return (
                    <div
                      key={topic.id}
                      onClick={() => {
                        setMainDestination('topics');
                        setActiveTopicId(topic.id);
                        setActiveNoteId(null);
                        if (user?.uid) recordTopicVisit(user.uid, topic.id);
                      }}
                      className="group relative flex flex-col justify-between p-2.5 rounded-xl border border-border/70 bg-card hover:bg-accent/40 hover:border-primary/40 transition-all cursor-pointer shadow-2xs outline-none focus-visible:ring-2 focus-visible:ring-primary min-h-[56px]"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          setMainDestination('topics');
                          setActiveTopicId(topic.id);
                          setActiveNoteId(null);
                          if (user?.uid) recordTopicVisit(user.uid, topic.id);
                        }
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0 flex-grow">
                          <div className={cn(
                            'h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform',
                            getFolderIconOption(savedIcons[topic.id]).colorClass
                          )}>
                            {React.createElement(getFolderIconOption(savedIcons[topic.id]).icon, { className: 'h-4 w-4' })}
                          </div>
                          <div className="min-w-0 flex-grow">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <h3 className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                                {topic.name}
                              </h3>
                              {category && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border/60 shrink-0">
                                  {category}
                                </span>
                              )}
                              {isFav && (
                                <Star className="h-3 w-3 text-amber-400 fill-amber-400 shrink-0" />
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                              {counts && counts.total > 0 ? (
                                <>
                                  <span className="text-[10px] text-muted-foreground shrink-0">
                                    {counts.total} note{counts.total === 1 ? '' : 's'}
                                  </span>
                                  {pct !== null && (
                                    <div className="flex items-center gap-1.5 flex-1 max-w-[90px]">
                                      <div className="h-1 flex-1 rounded-full bg-muted overflow-hidden">
                                        <div
                                          className="h-full rounded-full bg-primary transition-all"
                                          style={{ width: `${pct}%` }}
                                        />
                                      </div>
                                      <span className="text-[10px] font-medium text-muted-foreground">
                                        {pct}%
                                      </span>
                                    </div>
                                  )}
                                </>
                              ) : (
                                <span className="text-[10px] text-muted-foreground/70">No cached notes</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground opacity-60 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                                title="Topic options"
                                aria-label={`Options for ${topic.name}`}
                              >
                                <MoreHorizontal className="h-3.5 w-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44 rounded-lg text-xs p-1">
                              <DropdownMenuItem
                                onClick={() => {
                                  if (user?.uid) {
                                    setFavoriteIds(toggleFavoriteTopic(user.uid, topic.id));
                                  }
                                }}
                                className="gap-2 cursor-pointer py-1.5"
                              >
                                <Star className={cn('h-3.5 w-3.5', isFav && 'text-amber-400 fill-amber-400')} />
                                <span>{isFav ? 'Remove favorite' : 'Add to favorites'}</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => setIconPickerTopic(topic)}
                                className="gap-2 cursor-pointer py-1.5"
                              >
                                <Palette className="h-3.5 w-3.5" />
                                <span>Change icon</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => {
                                  setRenameTopic(topic);
                                  setRenamingName(topic.name);
                                  setEditingCategory(topicCategories[topic.id] || '');
                                }}
                                className="gap-2 cursor-pointer py-1.5"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>Edit name &amp; category</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleDeleteClick(topic)}
                                className="gap-2 text-destructive focus:text-destructive cursor-pointer py-1.5"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12 border border-dashed border-border rounded-xl p-8 bg-card/40">
                <BookOpen className="h-10 w-10 text-muted-foreground/50 mx-auto mb-3" />
                <h3 className="text-sm font-semibold text-foreground">
                  {searchQuery ? 'No matching topics found' : 'No study topics yet'}
                </h3>
                <p className="text-xs text-muted-foreground max-w-xs mx-auto mt-1 mb-4">
                  {searchQuery
                    ? `No topic matches "${searchQuery}". Clear your search or create a new topic.`
                    : 'Create your first study topic to organize notes, code snippets, and folders.'}
                </p>
                <Button
                  size="sm"
                  onClick={() => setIsNewTopicDialogOpen(true)}
                  className="gap-1.5 text-xs h-8"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create topic</span>
                </Button>
              </div>
            )}
          </section>
        </div>
      </ScrollArea>

      {/* Dialog for creating a new topic */}
      <Dialog open={isNewTopicDialogOpen} onOpenChange={setIsNewTopicDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Topic</DialogTitle>
            <DialogDescription>
              Add a new topic category to organize your study notes and code exercises.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Label htmlFor="new-topic-name" className="text-xs">Topic Title</Label>
            <Input
              id="new-topic-name"
              placeholder="e.g. Graph Algorithms"
              value={newTopicName}
              onChange={(e) => setNewTopicName(e.target.value)}
              className="mt-1.5 text-xs"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTopic();
                }
              }}
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" size="sm">Cancel</Button>
            </DialogClose>
            <Button size="sm" onClick={handleAddTopic} disabled={!newTopicName.trim()}>
              Create Topic
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog for editing topic name & category */}
      <Dialog open={renameTopic !== null} onOpenChange={(open) => !open && setRenameTopic(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Edit Topic</DialogTitle>
            <DialogDescription>
              Update the name and category for &ldquo;{renameTopic?.name}&rdquo;.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2 space-y-3">
            <div>
              <Label htmlFor="rename-topic-title" className="text-xs">Topic Title</Label>
              <Input
                id="rename-topic-title"
                value={renamingName}
                onChange={(e) => setRenamingName(e.target.value)}
                className="mt-1.5 text-xs"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleRenameTopic();
                  }
                }}
              />
            </div>
            <div>
              <Label htmlFor="edit-topic-category" className="text-xs">Category (optional)</Label>
              <select
                id="edit-topic-category"
                value={editingCategory}
                onChange={(e) => setEditingCategory(e.target.value)}
                className="mt-1.5 w-full h-9 rounded-md border border-input bg-background px-3 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">None</option>
                {PRESET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setRenameTopic(null)}>Cancel</Button>
            <Button size="sm" onClick={handleRenameTopic} disabled={!renamingName.trim()}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Built-in Folder/Topic Icon Picker */}
      <FolderIconPickerDialog
        open={!!iconPickerTopic}
        onOpenChange={(open) => {
          if (!open) setIconPickerTopic(null);
        }}
        itemName={iconPickerTopic?.name || 'Topic'}
        currentIconKey={iconPickerTopic ? savedIcons[iconPickerTopic.id] : null}
        onSave={(iconKey) => {
          if (user && iconPickerTopic) {
            setSavedIcons(saveFolderIconKey(user.uid, iconPickerTopic.id, iconKey));
          }
        }}
      />
    </div>
  );
}

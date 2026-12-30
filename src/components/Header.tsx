'use client';

import React from 'react';
import { Button } from './ui/button';
import { 
  PanelLeftClose, 
  PanelLeft, 
  LogOut, 
  Timer, 
  BrainCircuit, 
  Sparkles,
  Flame,
  CheckCircle2,
  User,
  Users,
  Share2,
  Trophy,
  WifiOff,
  RefreshCw,
  Cloud,
  Search,
  Folder,
  FileText,
  Code2,
  TerminalSquare,
} from 'lucide-react';
import { QuickCodeScratchpadModal } from './QuickCodeScratchpadModal';
import { getAllLocalNotes } from '@/lib/indexedDb';
import { getFolderIconOption, loadSavedFolderIcons } from '@/lib/folderIcons';
import { recordTopicVisit, PREFS_UPDATED_EVENT } from '@/lib/workspacePrefs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Input } from './ui/input';
import type { Note } from '@/lib/types';
import { CodeNoteLogo } from './CodeNoteLogo';
import { ThemeCustomizer } from './ThemeCustomizer';
import { ThemeToggle } from './ThemeToggle';
import { ProfileAndCommunityModal } from './ProfileAndCommunityModal';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { useAuth } from '@/context/AuthContext';
import { useUI } from '@/context/UIContext';
import { useNotes } from '@/context/NotesContext';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Badge } from '@/components/ui/badge';

interface HeaderProps {
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
  mobileView?: 'topics' | 'notes' | 'editor';
  setMobileView?: (view: 'topics' | 'notes' | 'editor') => void;
}

export function Header({ isSidebarOpen, toggleSidebar }: HeaderProps) {
  const { user, logout } = useAuth();
  const { showStudyTools, showQuizGenerator, setMainDestination, setPlaygroundTab } = useUI();
  const {
    studyStats,
    topics,
    activeTopic,
    activeNote,
    setActiveTopicId,
    setActiveNoteId,
    isOnline,
    pendingSyncCount,
    isSyncing,
  } = useNotes();
  const { pomodoro, streak } = studyStats;
  const [profileModalOpen, setProfileModalOpen] = React.useState(false);
  const [profileModalTab, setProfileModalTab] = React.useState<'profile' | 'community' | 'share'>('profile');

  // Global Search (Ctrl/Cmd + K) & Quick Scratchpad (Ctrl/Cmd + Shift + E)
  const [isSearchOpen, setIsSearchOpen] = React.useState(false);
  const [isScratchpadOpen, setIsScratchpadOpen] = React.useState(false);
  const [globalQuery, setGlobalQuery] = React.useState('');
  const [cachedNotes, setCachedNotes] = React.useState<Note[]>([]);
  const [savedIcons, setSavedIcons] = React.useState<Record<string, string>>({});
  const [selectedIndex, setSelectedIndex] = React.useState(0);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setIsScratchpadOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  React.useEffect(() => {
    const loadIcons = () => setSavedIcons(loadSavedFolderIcons(user?.uid));
    loadIcons();
    window.addEventListener(PREFS_UPDATED_EVENT, loadIcons);
    return () => window.removeEventListener(PREFS_UPDATED_EVENT, loadIcons);
  }, [user?.uid]);

  React.useEffect(() => {
    if (!isSearchOpen) return;
    setGlobalQuery('');
    setSelectedIndex(0);
    getAllLocalNotes()
      .then((all) => setCachedNotes(all))
      .catch(() => {});
  }, [isSearchOpen]);

  const searchResults = React.useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    const matchedTopics = topics
      .filter((t) => !q || t.name.toLowerCase().includes(q))
      .slice(0, q ? 8 : 6)
      .map((t) => ({ kind: 'topic' as const, id: t.id, title: t.name, topicId: t.id }));

    const topicNameMap = new Map(topics.map((t) => [t.id, t.name]));
    const matchedNotes = q
      ? cachedNotes
          .filter((n) => n.title.toLowerCase().includes(q))
          .slice(0, 12)
          .map((n) => ({
            kind: 'note' as const,
            id: n.id,
            title: n.title,
            topicId: n.topicId,
            topicName: topicNameMap.get(n.topicId) || 'Topic',
            noteType: n.type,
          }))
      : [];

    return [...matchedTopics, ...matchedNotes];
  }, [globalQuery, topics, cachedNotes]);

  const handleSelectResult = (item: (typeof searchResults)[number]) => {
    setMainDestination('topics');
    setActiveTopicId(item.topicId);
    if (user?.uid) recordTopicVisit(user.uid, item.topicId);
    setActiveNoteId(item.kind === 'note' && item.noteType !== 'folder' ? item.id : null);
    setIsSearchOpen(false);
  };

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <TooltipProvider delayDuration={300}>
      <header className="flex-shrink-0 flex items-center justify-between px-2.5 sm:px-3 md:px-4 pt-1 pb-1.5 border-b border-border min-h-[54px] bg-background/95 backdrop-blur-xs select-none z-30 gap-1.5 sm:gap-2 overflow-hidden">
        {/* Left Section: Sidebar Toggle & Brand */}
        <div className="flex items-center gap-2.5 min-w-0">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleSidebar}
                aria-label={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
                className="h-8 w-8 text-muted-foreground hover:text-foreground rounded-md transition-colors"
              >
                {isSidebarOpen ? (
                  <PanelLeftClose className="h-4 w-4" />
                ) : (
                  <PanelLeft className="h-4 w-4" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" align="start">
              <span>{isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}</span>
            </TooltipContent>
          </Tooltip>

          <div className="flex items-center gap-2 min-w-0">
            <CodeNoteLogo />
          </div>

          {/* Breadcrumb indicator on desktop */}
          <div className="hidden xl:flex items-center gap-1.5 text-xs text-muted-foreground ml-2 border-l border-border pl-2.5 truncate">
            <span className="font-medium text-foreground/80">{activeTopic ? activeTopic.name : 'Workspace'}</span>
            {activeNote && (
              <>
                <span>/</span>
                <span className="truncate max-w-[140px] text-muted-foreground">{activeNote.title}</span>
              </>
            )}
          </div>

          {/* Global Search Trigger (Ctrl/Cmd + K) */}
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            aria-label="Search topics and notes"
            className="hidden md:flex items-center justify-between gap-3 h-8 w-[220px] lg:w-[270px] ml-2 px-2.5 rounded-lg border border-border/80 bg-muted/40 hover:bg-muted/70 text-xs text-muted-foreground transition-colors"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Search topics or notes...</span>
            </span>
            <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-background border border-border/70 text-muted-foreground shrink-0">
              Ctrl K
            </kbd>
          </button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsSearchOpen(true)}
            aria-label="Search topics and notes"
            className="md:hidden h-8 w-8 text-muted-foreground hover:text-foreground"
          >
            <Search className="h-4 w-4" />
          </Button>
        </div>

        {/* Center / Action Area: Quick Study & Focus Actions (Right-aligned) */}
        <div className="flex items-center gap-1.5 sm:gap-2 ml-auto mr-1">
          {/* Offline / Local Storage & Sync Status Indicator */}
          {(!isOnline || isSyncing || pendingSyncCount > 0) && (
            <Tooltip>
              <TooltipTrigger asChild>
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${
                    !isOnline
                      ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
                      : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30'
                  }`}
                >
                  {!isOnline ? (
                    <WifiOff className="h-3.5 w-3.5" />
                  ) : (
                    <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  )}
                  <span className="hidden sm:inline">
                    {!isOnline
                      ? pendingSyncCount > 0
                        ? `Offline · ${pendingSyncCount} local`
                        : 'Offline · Saved locally'
                      : isSyncing
                        ? 'Syncing...'
                        : `${pendingSyncCount} pending`}
                  </span>
                </div>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <span>
                  {!isOnline
                    ? 'You are offline. Changes are stored in local storage and will sync automatically when online.'
                    : 'Syncing local changes to the database...'}
                </span>
              </TooltipContent>
            </Tooltip>
          )}

          {/* Integrated Pomodoro Quick Indicator */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={showStudyTools}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                  pomodoro.isActive
                    ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 font-semibold animate-pulse'
                    : 'bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground border-border'
                }`}
                aria-label="Study Timer"
              >
                <Timer className="h-3.5 w-3.5" />
                <span className={pomodoro.isActive ? '' : 'hidden sm:inline'}>
                  {pomodoro.isActive ? formatTimer(pomodoro.timeLeft) : 'Focus Hub'}
                </span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <span>{pomodoro.isActive ? `Focus session in progress (${formatTimer(pomodoro.timeLeft)})` : 'Open Focus Hub, DSA Tracker & To-Do'}</span>
            </TooltipContent>
          </Tooltip>

          {/* Streak Indicator */}
          {streak.current > 0 && (
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
                  <Flame className="h-3.5 w-3.5" />
                  <span>{streak.current}d</span>
                </div>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <span>{streak.current}-day streak (Best: {streak.best}d)</span>
              </TooltipContent>
            </Tooltip>
          )}

          {/* AI Quiz Generator trigger */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={showQuizGenerator}
                className="hidden md:inline-flex items-center gap-1.5 h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <BrainCircuit className="h-3.5 w-3.5 text-primary" />
                <span>Quiz</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <span>Generate AI Quiz from notes</span>
            </TooltipContent>
          </Tooltip>

          {/* Quick Code Scratchpad trigger (Ctrl+Shift+E) */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsScratchpadOpen(true)}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                aria-label="Quick Code Scratchpad"
              >
                <TerminalSquare className="h-3.5 w-3.5 text-cyan-400" />
                <span className="hidden sm:inline">Scratchpad</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <span>Quick Code Scratchpad (Ctrl+Shift+E)</span>
            </TooltipContent>
          </Tooltip>

          {/* Free AI Browser Quick Launcher */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span className="hidden sm:inline">AI</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40 rounded-xl p-1 text-xs">
              <DropdownMenuLabel className="text-[11px] text-muted-foreground font-normal px-2 py-1">
                Open Free AI Window
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {[
                { name: 'ChatGPT', url: 'https://chatgpt.com/' },
                { name: 'Gemini', url: 'https://gemini.google.com/' },
                { name: 'LMArena', url: 'https://lmarena.ai/' },
                { name: 'Claude', url: 'https://claude.ai/' },
              ].map((site) => (
                <DropdownMenuItem
                  key={site.name}
                  onClick={() =>
                    window.open(site.url, 'CodeNoteAIBrowser', 'width=480,height=720,resizable=yes,scrollbars=yes')
                  }
                  className="cursor-pointer rounded-lg"
                >
                  {site.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Leaderboard trigger */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setPlaygroundTab('leaderboard');
                  setMainDestination('playground');
                }}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-500" />
                <span className="hidden sm:inline">Leaderboard</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <span>Open Leaderboard &amp; DSA Tracker</span>
            </TooltipContent>
          </Tooltip>
        </div>

        {/* Right Section: Theme Controls & User Account Profile */}
        <div className="flex items-center gap-1.5">
          <ThemeCustomizer />
          <ThemeToggle />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                variant="ghost" 
                className="relative h-8 w-8 rounded-full p-0 ml-1 hover:ring-2 hover:ring-primary/20 transition-all"
                aria-label="User account menu"
              >
                <Avatar className="h-7 w-7 border border-border">
                  <AvatarImage src={user?.photoURL || ''} alt={user?.displayName || 'User'} />
                  <AvatarFallback className="text-xs font-medium bg-primary/10 text-primary">
                    {user?.displayName ? user.displayName.charAt(0).toUpperCase() : (user?.email ? user.email.charAt(0).toUpperCase() : 'U')}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56 rounded-xl p-1.5 shadow-lg border-border" align="end" forceMount>
              <DropdownMenuLabel className="font-normal px-2 py-1.5">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none text-foreground">{user?.displayName || 'CodeNote User'}</p>
                  <p className="text-xs leading-none text-muted-foreground truncate">
                    {user?.email}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="my-1" />
              <DropdownMenuItem 
                onSelect={() => setTimeout(() => { setProfileModalTab('profile'); setProfileModalOpen(true); }, 0)}
                className="cursor-pointer text-xs rounded-lg py-1.5 flex items-center gap-2"
              >
                <User className="h-3.5 w-3.5 text-muted-foreground" />
                <span>My Profile</span>
              </DropdownMenuItem>
              <DropdownMenuItem 
                onSelect={() => setTimeout(() => { setProfileModalTab('share'); setProfileModalOpen(true); }, 0)}
                className="cursor-pointer text-xs rounded-lg py-1.5 flex items-center gap-2"
              >
                <Share2 className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Share with Friends</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="my-1" />
              <DropdownMenuItem 
                onClick={showStudyTools} 
                className="cursor-pointer text-xs rounded-lg py-1.5 flex items-center gap-2"
              >
                <Timer className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Study & Focus Tools</span>
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={showQuizGenerator} 
                className="cursor-pointer text-xs rounded-lg py-1.5 flex items-center gap-2"
              >
                <BrainCircuit className="h-3.5 w-3.5 text-muted-foreground" />
                <span>AI Quiz Generator</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="my-1" />
              <DropdownMenuItem 
                onClick={logout} 
                className="cursor-pointer text-xs rounded-lg py-1.5 text-destructive focus:text-destructive flex items-center gap-2"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      <ProfileAndCommunityModal
        open={profileModalOpen}
        onOpenChange={setProfileModalOpen}
        defaultTab={profileModalTab}
      />

      <QuickCodeScratchpadModal
        open={isScratchpadOpen}
        onOpenChange={setIsScratchpadOpen}
      />

      {/* Global Search Dialog (Ctrl/Cmd + K) */}
      <Dialog open={isSearchOpen} onOpenChange={setIsSearchOpen}>
        <DialogContent className="sm:max-w-[500px] p-0 gap-0 overflow-hidden rounded-2xl border-border bg-card">
          <DialogHeader className="sr-only">
            <DialogTitle>Search topics and notes</DialogTitle>
            <DialogDescription>Jump directly to any topic or cached note.</DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border">
            <Search className="h-4 w-4 text-muted-foreground shrink-0" />
            <Input
              autoFocus
              value={globalQuery}
              onChange={(e) => {
                setGlobalQuery(e.target.value);
                setSelectedIndex(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setSelectedIndex((i) => Math.min(searchResults.length - 1, i + 1));
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setSelectedIndex((i) => Math.max(0, i - 1));
                } else if (e.key === 'Enter' && searchResults[selectedIndex]) {
                  e.preventDefault();
                  handleSelectResult(searchResults[selectedIndex]);
                }
              }}
              placeholder="Search topics and notes..."
              className="border-0 shadow-none focus-visible:ring-0 h-8 px-1 text-sm bg-transparent"
            />
          </div>
          <div className="max-h-[320px] overflow-y-auto p-2 space-y-0.5">
            {searchResults.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                No matching topics or cached notes found.
              </div>
            ) : (
              searchResults.map((item, idx) => {
                const isActive = idx === selectedIndex;
                const topicIconOpt = getFolderIconOption(savedIcons[item.kind === 'topic' ? item.id : item.topicId]);
                const ItemIcon =
                  item.kind === 'topic'
                    ? topicIconOpt.icon
                    : item.noteType === 'folder'
                      ? Folder
                      : item.noteType === 'code'
                        ? Code2
                        : FileText;
                return (
                  <button
                    key={`${item.kind}-${item.id}`}
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => handleSelectResult(item)}
                    className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl text-left text-xs transition-colors ${
                      isActive ? 'bg-primary/15 text-foreground' : 'text-foreground/90 hover:bg-muted/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ItemIcon className={`h-4 w-4 shrink-0 ${item.kind === 'topic' ? topicIconOpt.colorClass.split(' ')[0] : 'text-muted-foreground'}`} />
                      <span className="truncate font-medium">{item.title}</span>
                    </div>
                    <span className="text-[10px] text-muted-foreground shrink-0">
                      {item.kind === 'topic' ? 'Topic' : item.topicName}
                    </span>
                  </button>
                );
              })
            )}
          </div>
          <div className="px-3 py-1.5 border-t border-border/60 bg-muted/20 text-[10px] text-muted-foreground flex items-center justify-between">
            <span>Scope: Topics &amp; locally cached notes</span>
            <span>↑↓ Navigate · Enter Open · Esc Close</span>
          </div>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
}

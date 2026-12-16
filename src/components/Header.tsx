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
  Cloud
} from 'lucide-react';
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
  const { studyStats, activeTopic, activeNote, isOnline, pendingSyncCount, isSyncing } = useNotes();
  const { pomodoro, streak } = studyStats;
  const [profileModalOpen, setProfileModalOpen] = React.useState(false);
  const [profileModalTab, setProfileModalTab] = React.useState<'profile' | 'community' | 'share'>('profile');

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <TooltipProvider delayDuration={300}>
      <header className="flex-shrink-0 flex items-center justify-between px-3 md:px-4 border-b border-border h-14 bg-background/95 backdrop-blur-xs select-none z-30">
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
          <div className="hidden lg:flex items-center gap-1.5 text-xs text-muted-foreground ml-3 border-l border-border pl-3 truncate">
            <span className="font-medium text-foreground/80">{activeTopic ? activeTopic.name : 'Workspace'}</span>
            {activeNote && (
              <>
                <span>/</span>
                <span className="truncate max-w-[200px] text-muted-foreground">{activeNote.title}</span>
              </>
            )}
          </div>
        </div>

        {/* Center / Action Area: Quick Study & Focus Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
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
                <span>{pomodoro.isActive ? formatTimer(pomodoro.timeLeft) : 'Focus Hub'}</span>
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
    </TooltipProvider>
  );
}

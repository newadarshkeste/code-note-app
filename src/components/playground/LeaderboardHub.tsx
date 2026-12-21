'use client';

import React, { useState, useEffect } from 'react';
import { DsaMotivationTracker } from '@/components/DsaMotivationTracker';
import { useFirestore } from '@/firebase';
import { useAuth } from '@/context/AuthContext';
import { useNotes } from '@/context/NotesContext';
import { collection, getDocs } from 'firebase/firestore';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Trophy, Flame, Crown, Users, Folder } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LeaderboardEntry {
  uid: string;
  displayName: string;
  targetRole: string;
  bio: string;
  totalSolved: number;
  streak: number;
  topicsCount?: number;
}

export function LeaderboardHub() {
  const firestore = useFirestore();
  const { user } = useAuth();
  const { topics } = useNotes();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    const loadLocal = () => {
      try {
        const raw = localStorage.getItem('codenote_community_progress');
        if (raw) setEntries(JSON.parse(raw));
      } catch {}
    };
    loadLocal();

    if (!firestore) return;
    getDocs(collection(firestore, 'communityProgress'))
      .then((snap) => {
        const list = snap.docs.map((d) => d.data() as LeaderboardEntry);
        if (list.length > 0) setEntries(list);
      })
      .catch(() => {
        // Ignore transient Firestore errors and keep local cache
      });
  }, [firestore]);

  // Ensure current signed-in user's live solved count & topics count are always reflected
  const mergedEntries = React.useMemo(() => {
    if (!user) return entries;
    let localSolved = 0;
    try {
      const rawLog = localStorage.getItem(`codenote_dsa_log_${user.uid}`);
      if (rawLog) localSolved = JSON.parse(rawLog).length;
    } catch {}

    const existing = entries.find((e) => e.uid === user.uid);
    const currentEntry: LeaderboardEntry = {
      uid: user.uid,
      displayName: existing?.displayName || user.displayName || user.email?.split('@')[0] || 'You',
      targetRole: existing?.targetRole || 'Learner',
      bio: existing?.bio || '',
      totalSolved: Math.max(localSolved, existing?.totalSolved || 0),
      streak: existing?.streak || (localSolved > 0 ? 1 : 0),
      topicsCount: topics.length,
    };

    return [currentEntry, ...entries.filter((e) => e.uid !== user.uid)];
  }, [entries, user, topics.length]);

  const sorted = [...mergedEntries].sort((a, b) => b.totalSolved - a.totalSolved);
  const topSolver = sorted[0] || null;

  return (
    <ScrollArea className="h-full w-full">
      <div className="p-4 sm:p-6 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN (7 cols): Top Solver Spotlight + Community Leaderboard */}
        <div className="lg:col-span-7 space-y-5">
          {/* Top Solver Spotlight */}
          {topSolver && (
            <div className="p-5 rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-card to-card shadow-xs flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="h-12 w-12 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-500 shrink-0">
                  <Crown className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-500">
                    Top Problem Solver
                  </div>
                  <h2 className="text-lg font-bold text-foreground">{topSolver.displayName}</h2>
                  <p className="text-xs text-muted-foreground">
                    {topSolver.targetRole} {topSolver.bio ? `• ${topSolver.bio}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge className="bg-amber-500 text-white font-mono text-xs gap-1 px-2.5 py-1">
                  <Trophy className="h-3.5 w-3.5" />
                  {topSolver.totalSolved} solved
                </Badge>
                <Badge variant="outline" className="font-mono text-xs gap-1 text-orange-500 border-orange-500/30 px-2.5 py-1">
                  <Flame className="h-3.5 w-3.5" />
                  {topSolver.streak}d
                </Badge>
              </div>
            </div>
          )}

          {/* Community Rankings */}
          <div className="p-4 sm:p-5 rounded-2xl border border-border/80 bg-card/60 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <span>Community Leaderboard</span>
              </h3>
              <span className="text-xs text-muted-foreground">{sorted.length} learners</span>
            </div>

            {sorted.length === 0 ? (
              <div className="p-8 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground">
                No learners on the leaderboard yet. Enable &ldquo;Share Progress&rdquo; in My Profile to appear here!
              </div>
            ) : (
              <div className="space-y-2">
                {sorted.map((entry, idx) => (
                  <div
                    key={entry.uid}
                    className={cn(
                      'p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors',
                      idx === 0
                        ? 'bg-amber-500/5 border-amber-500/30'
                        : 'bg-background/60 border-border/70'
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={cn(
                          'h-8 w-8 rounded-full font-bold text-xs flex items-center justify-center shrink-0',
                          idx === 0
                            ? 'bg-amber-500 text-white'
                            : idx === 1
                            ? 'bg-slate-400 text-white'
                            : idx === 2
                            ? 'bg-amber-700 text-white'
                            : 'bg-muted text-muted-foreground'
                        )}
                      >
                        #{idx + 1}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-foreground truncate">
                          {entry.displayName}
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {entry.targetRole}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {entry.topicsCount !== undefined && (
                        <Badge variant="outline" className="text-xs font-mono gap-1">
                          <Folder className="h-3 w-3 text-primary" />
                          {entry.topicsCount}
                        </Badge>
                      )}
                      <Badge variant="secondary" className="text-xs font-mono gap-1">
                        <Trophy className="h-3 w-3 text-amber-500" />
                        {entry.totalSolved}
                      </Badge>
                      <Badge variant="outline" className="text-xs font-mono gap-1 text-orange-500 border-orange-500/30">
                        <Flame className="h-3 w-3" />
                        {entry.streak}d
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): Your Daily Problem Log, Color-Coded Calendar & 7-Day Graph */}
        <div className="lg:col-span-5">
          <DsaMotivationTracker />
        </div>
      </div>
    </ScrollArea>
  );
}

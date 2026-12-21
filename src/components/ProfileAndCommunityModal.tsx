'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  User,
  Share2,
  Check,
  Download,
  ShieldCheck,
  Copy,
  Send,
  Users,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useNotes } from '@/context/NotesContext';
import { useFirestore } from '@/firebase';
import {
  doc,
  onSnapshot,
  setDoc,
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { verifyAdminCredentials } from '@/app/actions';

export interface UserProfileData {
  displayName: string;
  bio: string;
  targetRole: string;
  preferredLanguage: string;
  githubUrl: string;
  linkedinUrl: string;
}

interface SharedNotePayload {
  origId: string;
  origParentId: string | null;
  title: string;
  type: 'code' | 'text' | 'folder';
  content: string;
  language?: string;
  order: number;
}

interface SharedTopicEntry {
  id: string;
  topicName: string;
  sharedBy: string;
  senderUid?: string;
  targetUid?: string;
  targetEmail?: string;
  notes?: SharedNotePayload[];
}

interface AdminUserEntry {
  uid: string;
  displayName: string;
  email?: string;
  targetRole: string;
  totalSolved: number;
  streak: number;
}

interface ProfileAndCommunityModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: 'profile' | 'community' | 'share';
}

export function ProfileAndCommunityModal({
  open,
  onOpenChange,
  defaultTab = 'profile',
}: ProfileAndCommunityModalProps) {
  const { user } = useAuth();
  const { topics, addTopic } = useNotes();
  const firestore = useFirestore();
  const { toast } = useToast();

  const [tab, setTab] = useState<'profile' | 'share' | 'admin'>(
    defaultTab === 'share' ? 'share' : 'profile'
  );
  const [profile, setProfile] = useState<UserProfileData>({
    displayName: user?.displayName || 'CodeNote User',
    bio: '',
    targetRole: 'Software Engineer',
    preferredLanguage: 'Java',
    githubUrl: '',
    linkedinUrl: '',
  });
  const [savedToast, setSavedToast] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  // Friend Sharing State (Normal Users)
  const [sharedTopics, setSharedTopics] = useState<SharedTopicEntry[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<string>('');
  const [friendIdOrEmail, setFriendIdOrEmail] = useState('');

  // Admin State (Strictly hidden behind Admin Login)
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminUser, setAdminUser] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [adminError, setAdminError] = useState<string | null>(null);
  const [allUsers, setAllUsers] = useState<AdminUserEntry[]>([]);

  useEffect(() => {
    try {
      if (sessionStorage.getItem('codenote_is_admin') === 'true') {
        setIsAdmin(true);
      }
    } catch {}
  }, []);

  useEffect(() => {
    setTab(defaultTab === 'share' ? 'share' : 'profile');
    if (!open) {
      document.body.style.pointerEvents = '';
      const t = setTimeout(() => {
        document.body.style.pointerEvents = '';
      }, 200);
      return () => clearTimeout(t);
    }
  }, [defaultTab, open]);

  // Load profile from Firestore + user-scoped localStorage
  useEffect(() => {
    if (!user) return;
    try {
      const raw = localStorage.getItem(`codenote_profile_${user.uid}`);
      if (raw) setProfile(JSON.parse(raw));
    } catch {}

    if (!firestore) return;
    const statsRef = doc(firestore, 'users', user.uid, 'studyStats', user.uid);
    const unsub = onSnapshot(statsRef, (snap) => {
      if (snap.exists() && snap.data().profile) {
        setProfile(snap.data().profile);
      }
    }, () => {
      // Ignore transient Firestore watch-stream errors
    });
    return () => {
      try {
        unsub();
      } catch {
        // Ignore Firestore internal assertion on cleanup
      }
    };
  }, [user, firestore]);

  // Load shared topics & (if admin) user list
  useEffect(() => {
    if (!open) return;
    try {
      const rawShared = localStorage.getItem('codenote_shared_topics');
      if (rawShared) setSharedTopics(JSON.parse(rawShared));
      if (isAdmin) {
        const rawComm = localStorage.getItem('codenote_community_progress');
        if (rawComm) setAllUsers(JSON.parse(rawComm));
      }
    } catch {}

    if (!firestore) return;
    getDocs(collection(firestore, 'sharedTopics'))
      .then((snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as SharedTopicEntry));
        if (list.length > 0) setSharedTopics(list);
      })
      .catch(() => {});

    if (isAdmin) {
      getDocs(collection(firestore, 'communityProgress'))
        .then((snap) => {
          const list = snap.docs.map((d) => d.data() as AdminUserEntry);
          if (list.length > 0) setAllUsers(list);
        })
        .catch(() => {});
    }
  }, [open, firestore, isAdmin]);

  const handleCopyShareId = () => {
    if (!user) return;
    navigator.clipboard?.writeText(user.uid);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1500);
    toast({ title: 'Copied Share ID', description: 'Share this ID with friends so they can send you topics.' });
  };

  const handleSaveProfile = async () => {
    if (!user) return;
    try {
      localStorage.setItem(`codenote_profile_${user.uid}`, JSON.stringify(profile));
    } catch {}

    if (firestore) {
      const statsRef = doc(firestore, 'users', user.uid, 'studyStats', user.uid);
      setDoc(statsRef, { profile }, { merge: true }).catch(() => {});
    }

    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1500);
    toast({ title: 'Profile saved', description: 'Your profile has been updated.' });
  };

  const handleSendToFriend = async () => {
    const topic = topics.find((t) => t.id === selectedTopicId);
    const recipient = friendIdOrEmail.trim();
    if (!topic || !user || !recipient) return;

    // Fetch all notes/folders inside the selected topic so the full content is shared
    let bundledNotes: SharedNotePayload[] = [];
    if (firestore) {
      try {
        const notesSnap = await getDocs(
          collection(firestore, 'users', user.uid, 'topics', topic.id, 'notes')
        );
        bundledNotes = notesSnap.docs.map((d) => {
          const data = d.data();
          return {
            origId: d.id,
            origParentId: data.parentId || null,
            title: data.title || 'Untitled',
            type: data.type || 'text',
            content: data.content || '',
            language: data.language,
            order: data.order ?? 0,
          };
        });
      } catch {}
    }

    const isEmail = recipient.includes('@');
    const newShared: SharedTopicEntry = {
      id: `shared_${Date.now()}`,
      topicName: topic.name,
      sharedBy: profile.displayName || user.email || 'Friend',
      senderUid: user.uid,
      targetUid: isEmail ? undefined : recipient,
      targetEmail: isEmail ? recipient : undefined,
      notes: bundledNotes,
    };

    const next = [newShared, ...sharedTopics];
    setSharedTopics(next);
    try {
      localStorage.setItem('codenote_shared_topics', JSON.stringify(next));
    } catch {}

    if (firestore) {
      addDoc(collection(firestore, 'sharedTopics'), {
        topicName: topic.name,
        sharedBy: newShared.sharedBy,
        senderUid: user.uid,
        targetUid: newShared.targetUid || null,
        targetEmail: newShared.targetEmail || null,
        notes: bundledNotes,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }

    setFriendIdOrEmail('');
    toast({
      title: 'Topic Sent!',
      description: `"${topic.name}" (${bundledNotes.length} items) was sent to ${recipient}.`,
    });
  };

  const handleImportSharedTopic = async (shared: SharedTopicEntry) => {
    if (!user) return;
    if (!firestore) {
      await addTopic(shared.topicName);
      toast({ title: 'Topic Imported', description: `"${shared.topicName}" added.` });
      return;
    }

    try {
      // Create the new topic in recipient's Firestore
      const topicRef = doc(collection(firestore, 'users', user.uid, 'topics'));
      await setDoc(topicRef, {
        name: shared.topicName,
        userId: user.uid,
        createdAt: serverTimestamp(),
      });

      // Recreate all bundled notes/folders preserving parentId hierarchy
      const notesList = shared.notes || [];
      const idMap = new Map<string, string>();
      const notesCol = collection(firestore, 'users', user.uid, 'topics', topicRef.id, 'notes');

      for (const n of notesList) {
        idMap.set(n.origId, doc(notesCol).id);
      }

      for (const n of notesList) {
        const newId = idMap.get(n.origId)!;
        const newParentId = n.origParentId ? idMap.get(n.origParentId) || null : null;
        await setDoc(doc(notesCol, newId), {
          topicId: topicRef.id,
          userId: user.uid,
          title: n.title,
          type: n.type,
          content: n.content,
          language: n.language || null,
          parentId: newParentId,
          order: n.order,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      toast({
        title: 'Topic Imported!',
        description: `"${shared.topicName}" with ${notesList.length} items has been added to your notebook.`,
      });
    } catch {
      toast({ variant: 'destructive', title: 'Import failed', description: 'Could not import shared topic.' });
    }
  };

  const handleAdminLogin = async () => {
    setAdminError(null);
    const res = await verifyAdminCredentials(adminUser, adminPass);
    if (res.success) {
      setIsAdmin(true);
      setAdminPass('');
      try { sessionStorage.setItem('codenote_is_admin', 'true'); } catch {}
      toast({ title: 'Admin Unlocked', description: 'User management and admin settings are now visible.' });
    } else {
      setAdminError(res.error || 'Invalid credentials.');
    }
  };

  const handleRemoveUserFromLeaderboard = async (uid: string) => {
    const next = allUsers.filter((u) => u.uid !== uid);
    setAllUsers(next);
    try {
      localStorage.setItem('codenote_community_progress', JSON.stringify(next));
    } catch {}
    if (firestore) {
      deleteDoc(doc(firestore, 'communityProgress', uid)).catch(() => {});
    }
    toast({ title: 'User removed', description: 'User entry removed from community progress.' });
  };

  const incomingTopics = sharedTopics.filter(
    (st) =>
      (!st.targetUid && !st.targetEmail) ||
      st.targetUid === user?.uid ||
      (st.targetEmail && st.targetEmail === user?.email)
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl w-[95vw] max-h-[88vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-5 pb-3 border-b border-border/70">
          <DialogTitle className="text-base font-bold">Profile &amp; Topic Sharing</DialogTitle>
          <DialogDescription className="text-xs">
            Manage your profile, share topics with friends using their Share ID, or access Admin controls.
          </DialogDescription>

          {/* Tab Switcher */}
          <div className="flex items-center gap-1 pt-2">
            <button
              type="button"
              onClick={() => setTab('profile')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all',
                tab === 'profile' ? 'bg-primary text-primary-foreground' : 'bg-muted/60 text-muted-foreground hover:text-foreground'
              )}
            >
              <User className="h-3.5 w-3.5" />
              <span>My Profile</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('share')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all',
                tab === 'share' ? 'bg-primary text-primary-foreground' : 'bg-muted/60 text-muted-foreground hover:text-foreground'
              )}
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Share with Friends</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setTab('admin')}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all',
                  tab === 'admin' ? 'bg-primary text-primary-foreground' : 'bg-muted/60 text-muted-foreground hover:text-foreground'
                )}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Admin</span>
              </button>
            )}
          </div>
        </DialogHeader>

        <ScrollArea className="flex-1 min-h-0 p-5">
          {tab === 'profile' && (
            <div className="space-y-4">
              {/* Unique Friend Share ID */}
              <div className="p-3 rounded-xl border border-primary/20 bg-primary/5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-primary">Your Friend Share ID</div>
                  <div className="text-xs font-mono text-foreground truncate">{user?.uid}</div>
                </div>
                <Button size="sm" variant="outline" onClick={handleCopyShareId} className="h-8 px-2.5 text-xs gap-1 shrink-0">
                  {copiedId ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedId ? 'Copied' : 'Copy ID'}</span>
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Display Name</Label>
                  <Input
                    value={profile.displayName}
                    onChange={(e) => setProfile({ ...profile, displayName: e.target.value })}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Email</Label>
                  <Input value={user?.email || ''} disabled className="h-9 text-xs bg-muted/40" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Target Role</Label>
                  <Input
                    placeholder="e.g. SDE, Competitive Programmer"
                    value={profile.targetRole}
                    onChange={(e) => setProfile({ ...profile, targetRole: e.target.value })}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Preferred Language</Label>
                  <Input
                    placeholder="e.g. Java, C++, Python"
                    value={profile.preferredLanguage}
                    onChange={(e) => setProfile({ ...profile, preferredLanguage: e.target.value })}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">GitHub URL</Label>
                  <Input
                    placeholder="https://github.com/username"
                    value={profile.githubUrl}
                    onChange={(e) => setProfile({ ...profile, githubUrl: e.target.value })}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">LinkedIn URL</Label>
                  <Input
                    placeholder="https://linkedin.com/in/username"
                    value={profile.linkedinUrl}
                    onChange={(e) => setProfile({ ...profile, linkedinUrl: e.target.value })}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Bio / Study Goal</Label>
                <Textarea
                  rows={3}
                  placeholder="e.g. Solving 3 DSA problems daily..."
                  value={profile.bio}
                  onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                  className="text-xs resize-none"
                />
              </div>

              <Button onClick={handleSaveProfile} className="w-full h-9 text-xs font-semibold gap-1.5">
                {savedToast && <Check className="h-3.5 w-3.5" />}
                <span>{savedToast ? 'Saved!' : 'Save Profile'}</span>
              </Button>
            </div>
          )}

          {tab === 'share' && (
            <div className="space-y-5">
              {/* Send Topic to Friend */}
              <div className="p-3.5 rounded-xl border border-border/80 bg-card/60 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Send className="h-3.5 w-3.5 text-primary" />
                  <span>Send Topic to a Friend</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={selectedTopicId}
                    onChange={(e) => setSelectedTopicId(e.target.value)}
                    className="h-9 rounded-lg border border-border bg-background px-3 text-xs"
                  >
                    <option value="">Select your topic...</option>
                    {topics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <Input
                    placeholder="Friend's Share ID or Email"
                    value={friendIdOrEmail}
                    onChange={(e) => setFriendIdOrEmail(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <Button
                  size="sm"
                  onClick={handleSendToFriend}
                  disabled={!selectedTopicId || !friendIdOrEmail.trim()}
                  className="h-8 text-xs gap-1.5"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Send Topic</span>
                </Button>
              </div>

              {/* Incoming Shared Topics */}
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Topics Shared With You ({incomingTopics.length})
                </div>
                {incomingTopics.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground">
                    No topics shared with you yet.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {incomingTopics.map((st) => (
                      <div
                        key={st.id}
                        className="p-3 rounded-xl border border-border/80 bg-card/60 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-semibold text-foreground">{st.topicName}</div>
                          <div className="text-[11px] text-muted-foreground">
                            Sent by {st.sharedBy}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleImportSharedTopic(st)}
                          className="h-7 px-2.5 text-xs gap-1"
                        >
                          <Download className="h-3 w-3" />
                          <span>Import ({st.notes?.length || 0})</span>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'admin' && (
            <div className="space-y-5">
              {!isAdmin ? (
                <div className="p-4 rounded-xl border border-border/80 bg-card/60 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    <span>Admin Login</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Sign in with your environment-configured admin credentials to manage users and settings.
                  </p>
                  {adminError && (
                    <div className="text-[11px] text-destructive font-medium">{adminError}</div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input
                      placeholder="Admin username"
                      value={adminUser}
                      onChange={(e) => setAdminUser(e.target.value)}
                      className="h-9 text-xs"
                    />
                    <Input
                      type="password"
                      placeholder="Admin password"
                      value={adminPass}
                      onChange={(e) => setAdminPass(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAdminLogin()}
                      className="h-9 text-xs"
                    />
                  </div>
                  <Button size="sm" onClick={handleAdminLogin} className="h-8 text-xs">
                    Unlock Admin
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <ShieldCheck className="h-4 w-4" />
                      <span>Admin Mode Active</span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setIsAdmin(false);
                        try { sessionStorage.removeItem('codenote_is_admin'); } catch {}
                      }}
                      className="h-7 px-2.5 text-xs"
                    >
                      Lock Admin
                    </Button>
                  </div>

                  {/* Admin User Management */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                      <span className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-primary" />
                        <span>User Management ({allUsers.length})</span>
                      </span>
                    </div>
                    {allUsers.length === 0 ? (
                      <div className="p-4 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground">
                        No users found in community registry yet.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {allUsers.map((u) => (
                          <div
                            key={u.uid}
                            className="p-3 rounded-xl border border-border/80 bg-card/60 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-foreground truncate">
                                {u.displayName}
                              </div>
                              <div className="text-[10px] font-mono text-muted-foreground truncate">
                                ID: {u.uid} • {u.totalSolved} solved • {u.streak}d streak
                              </div>
                            </div>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => handleRemoveUserFromLeaderboard(u.uid)}
                              className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
                              title="Remove user from leaderboard"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

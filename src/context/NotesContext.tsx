
'use client';

import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react';
import type { Topic, Note, NoteUpdate, NoteCreate, Todo, TodoCreate, TodoUpdate } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from './AuthContext';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp,
  writeBatch,
  getDocs,
  where,
  Timestamp,
  setDoc,
  getDoc,
  collectionGroup,
} from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import { FirestorePermissionError } from '@/firebase/errors';
import { errorEmitter } from '@/firebase/error-emitter';
import { useStudyStats, StudySessionData } from '@/hooks/useStudyStats';
import { 
    getLocalTopics, 
    setLocalTopic, 
    deleteLocalTopic,
    getLocalNotesForTopic,
    setLocalNote,
    deleteLocalNote,
    getAllLocalNotes,
    addSyncTask,
    getSyncQueue,
    deleteSyncTask,
    type SyncTask
} from '@/lib/indexedDb';

interface DirtyNoteContent {
    title: string;
    content: string;
    language?: string;
}

interface NotesContextType {
  topics: Topic[];
  topicsLoading: boolean;
  notes: Note[];
  notesLoading: boolean;
  activeTopicId: string | null;
  activeTopic: Topic | null;
  setActiveTopicId: (id: string | null) => void;
  activeNoteId: string | null;
  setActiveNoteId: (id: string | null) => void;
  addTopic: (name: string) => Promise<void>;
  updateTopic: (topicId: string, name: string) => Promise<void>;
  deleteTopic: (topicId: string) => Promise<void>;
  addNote: (note: NoteCreate) => Promise<void>;
  deleteNote: (noteId: string) => Promise<void>;
  updateNote: (noteId: string, data: NoteUpdate) => Promise<void>;
  handleNoteDrop: (activeId: string, overId: string | null) => Promise<void>;
  activeNote: Note | null;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  isDirty: boolean;
  setIsDirty: (dirty: boolean) => void;
  isSaving: boolean;
  getAllNotes: () => Promise<Note[]>;
  getSubNotes: (parentId: string | null) => Note[];
  dirtyNoteContent: DirtyNoteContent | null;
  setDirtyNoteContent: React.Dispatch<React.SetStateAction<DirtyNoteContent | null>>;
  saveActiveNote: () => Promise<void>;
  studyStats: ReturnType<typeof useStudyStats>;
  todos: Todo[];
  todosLoading: boolean;
  addTodo: (todo: TodoCreate) => Promise<void>;
  updateTodo: (todoId: string, data: TodoUpdate) => Promise<void>;
  deleteTodo: (todoId: string) => Promise<void>;
  isOnline: boolean;
  pendingSyncCount: number;
  isSyncing: boolean;
}

const NotesContext = createContext<NotesContextType | undefined>(undefined);

/**
 * A utility function to create a new object without any `undefined` properties.
 * Firestore does not allow `undefined` values in documents.
 * @param obj The object to sanitize.
 * @returns A new object with `undefined` properties removed.
 */
function removeUndefined<T extends Record<string, any>>(obj: T): T {
  const newObj: Record<string, any> = {};
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key) && obj[key] !== undefined) {
      newObj[key] = obj[key];
    }
  }
  return newObj as T;
}


/** Basic deep-clean: remove undefined and functions (Firestore rejects undefined) */
function deepClean<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map(item => deepClean(item)) as unknown as T;
  }
  const out: any = {};
  for (const key of Object.keys(obj as any)) {
    const val = (obj as any)[key];
    if (val === undefined) continue;
    if (typeof val === 'function') continue;
    if (val && typeof val === 'object') {
      out[key] = deepClean(val);
    } else {
      out[key] = val;
    }
  }
  return out;
}

/** Validate a sync task for required fields. Returns { ok, reason, payload } */
function validateSyncTask(task: SyncTask & { payload: any }, currentUserId: string) {
  const result = { ok: false, reason: '', payload: null as any };

  if (!task || !task.type || !task.action || !task.payload) {
    result.reason = 'Missing core task fields';
    return result;
  }

  if (task.type === 'topic') {
    const { id, name, userId } = task.payload || {};
    if (!id || !name) {
      result.reason = 'Topic task missing id or name';
      return result;
    }
    // ensure userId set to current user
    const payload = { ...task.payload, userId: userId || currentUserId };
    result.ok = true;
    result.payload = deepClean(payload);
    return result;
  }

  if (task.type === 'note') {
    const { id, topicId, title, type } = task.payload || {};
    if (!id || !topicId || !title || !type) {
      result.reason = 'Note task missing id / topicId / title / type';
      return result;
    }
    const payload = { ...task.payload, userId: task.payload.userId || currentUserId };
    result.ok = true;
    result.payload = deepClean(payload);
    return result;
  }

  // fallback: accept and deepClean unknown types
  result.ok = true;
  result.payload = deepClean(task.payload);
  return result;
}


export function NotesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const firestore = useFirestore();
  
  const [topics, setTopics] = useState<Topic[]>([]);
  const [topicsLoading, setTopicsLoading] = useState(true);
  const [notes, setNotes] = useState<Note[]>([]);
  const [notesLoading, setNotesLoading] = useState(true);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [todosLoading, setTodosLoading] = useState(true);

  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [dirtyNoteContent, setDirtyNoteContent] = useState<DirtyNoteContent | null>(null);
  const { toast } = useToast();
  
  const [isOnline, setIsOnline] = useState(true);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  const refreshPendingSyncCount = useCallback(async () => {
    try {
      const queue = await getSyncQueue();
      setPendingSyncCount(queue.length);
    } catch {
      // ignore
    }
  }, []);

  const studyStats = useStudyStats();

  const { pomodoro } = studyStats;
  
  // --- OFFLINE & SYNC LOGIC ---

  useEffect(() => {
    // Set initial online status
    if (typeof navigator !== 'undefined') {
      setIsOnline(navigator.onLine);
    }
    
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => {
      setIsOnline(false);
      toast({
        title: 'You are offline',
        description: 'Changes are saved locally and will sync automatically when you are back online.',
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    refreshPendingSyncCount();
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshPendingSyncCount, toast]);
  
  const syncOfflineChanges = useCallback(async () => {
  if (!user || !firestore) return;

  const tasks = await getSyncQueue();
  if (!tasks || tasks.length === 0) {
    setPendingSyncCount(0);
    return;
  }

  setIsSyncing(true);
  console.log(`Syncing ${tasks.length} offline changes...`);
  toast({ title: 'Syncing Data...', description: `Syncing ${tasks.length} offline changes.` });

  // Build a batch from only VALID tasks. Invalid tasks will be removed.
  const batch = writeBatch(firestore);
  const tasksToRemove: number[] = [];
  let validCount = 0;

  for (const task of tasks) {
    const validation = validateSyncTask(task as SyncTask & { payload: any }, user.uid);

    if (!validation.ok) {
      console.warn('Dropping invalid sync task:', task, 'reason:', validation.reason);
      // Remove corrupt task so it doesn't break future syncs
      if (task.id) {
        try { await deleteSyncTask(task.id); } catch (e) { console.error('deleteSyncTask failed:', e); }
      }
      continue;
    }

    // safe payload to write
    const payload = validation.payload;

    try {
      if (task.type === 'topic') {
        const topicId = payload.id;
        const topicRef = doc(firestore, 'users', user.uid, 'topics', topicId);
        if (task.action === 'add' || task.action === 'update') {
          // remove id from payload doc fields (we store id in doc id)
          const payloadForDoc = { ...payload };
          delete payloadForDoc.id;
          batch.set(topicRef, removeUndefined(payloadForDoc), { merge: true });
        } else if (task.action === 'delete') {
          batch.delete(topicRef);
        }
      } else if (task.type === 'note') {
        const noteId = payload.id;
        const topicId = payload.topicId;
        if (!topicId) {
          // Should never happen due to validation; just in case
          console.warn('Skipping note sync task with missing topicId:', task);
          if (task.id) await deleteSyncTask(task.id);
          continue;
        }
        const noteRef = doc(firestore, 'users', user.uid, 'topics', topicId, 'notes', noteId);
        if (task.action === 'add' || task.action === 'update') {
          const payloadForDoc = { ...payload };
          delete payloadForDoc.id;
          // ensure no local-only sentinel remains
          batch.set(noteRef, removeUndefined(payloadForDoc), { merge: true });
        } else if (task.action === 'delete') {
          batch.delete(noteRef);
        }
      } else if (task.type === 'todo') {
        const todoId = payload.id;
        const todoRef = doc(firestore, 'users', user.uid, 'todos', todoId);
        if (task.action === 'add' || task.action === 'update') {
          const payloadForDoc = { ...payload };
          delete payloadForDoc.id;
          batch.set(todoRef, removeUndefined(payloadForDoc), { merge: true });
        } else if (task.action === 'delete') {
          batch.delete(todoRef);
        }
      } else {
        // unknown task type: remove it
        console.warn('Unknown sync task type, deleting:', task);
        if (task.id) await deleteSyncTask(task.id);
      }

      validCount++;
      // mark for deletion after commit
      if (task.id) tasksToRemove.push(task.id);
    } catch (err) {
      console.error('Error preparing task for batch:', task, err);
      // if preparing fails, remove the corrupt task to avoid future fail loops
      if (task.id) {
        try { await deleteSyncTask(task.id); } catch (e) { console.error('deleteSyncTask failed:', e); }
      }
    }
  }

  if (validCount === 0) {
    toast({ title: 'Sync Skipped', description: 'No valid offline changes to sync.' });
    return;
  }

  try {
    await batch.commit();
    // remove synced tasks from queue
    for (const id of tasksToRemove) {
      try { await deleteSyncTask(id); } catch (e) { console.error('deleteSyncTask after commit failed for', id, e); }
    }
    await refreshPendingSyncCount();
    toast({ title: 'Sync Complete!', description: 'Your local changes have been saved to the database.' });
    console.log('Offline changes synced successfully.');
  } catch (error) {
    console.error('Error syncing offline changes: ', error);
    toast({ variant: 'destructive', title: 'Sync Failed', description: 'Could not sync all offline changes.' });
    // don't delete tasks here: we want to retry later for transient permission/network errors
  } finally {
    setIsSyncing(false);
  }
}, [user, firestore, toast, refreshPendingSyncCount]);

  useEffect(() => {
    if (isOnline) {
      syncOfflineChanges();
    }
  }, [isOnline, syncOfflineChanges]);
  
  // This effect runs once on startup to load initial data
  useEffect(() => {
    const loadInitialData = async () => {
      setTopicsLoading(true);
      setNotesLoading(true);
      const localTopics = await getLocalTopics();
      if (localTopics.length > 0) {
        setTopics(localTopics);
      }
      const localNotes = await getAllLocalNotes();
      if (localNotes.length > 0) {
        setNotes(localNotes);
      }
      setTopicsLoading(false);
      setNotesLoading(false);
    };
    loadInitialData();
  }, []);

  // --- REGULAR CONTEXT LOGIC ---

  // This is the core timer logic, now living in the provider that never unmounts.
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (pomodoro.isActive && pomodoro.timeLeft > 0) {
      interval = setInterval(() => {
        pomodoro.setTimeLeft(time => time - 1);
        if (pomodoro.mode === 'focus') {
          pomodoro.setSessionMinutes(s => s + 1 / 60);
        }
      }, 1000);
    } else if (pomodoro.isActive && pomodoro.timeLeft <= 0) {
      if (pomodoro.mode === 'focus') {
        pomodoro.onPomodoroComplete();
        const newCycleCount = pomodoro.pomodoroCycleCount + 1;
        pomodoro.setPomodoroCycleCount(newCycleCount);

        if (newCycleCount % pomodoro.pomodorosPerCycle === 0) {
          pomodoro.setMode('longBreak');
          pomodoro.setTimeLeft(pomodoro.longBreakDuration * 60);
        } else {
          pomodoro.setMode('break');
          pomodoro.setTimeLeft(pomodoro.breakDuration * 60);
        }
      } else {
        pomodoro.setMode('focus');
        pomodoro.setTimeLeft(pomodoro.focusDuration * 60);
        pomodoro.setSessionMinutes(0);
      }
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [pomodoro]);

  const topicsRef = useMemo(() => user ? collection(firestore, 'users', user.uid, 'topics') : null, [user, firestore]);
  const todosRef = useMemo(() => user ? collection(firestore, 'users', user.uid, 'todos') : null, [user, firestore]);
  
  const notesCollectionRef = useMemo(() => {
    if (user && activeTopicId) {
      return collection(firestore, 'users', user.uid, 'topics', activeTopicId, 'notes');
    }
    return null;
  }, [user, firestore, activeTopicId]);

  // Topic listener
  useEffect(() => {
    if (!user || !isOnline || !topicsRef) {
      setTopics([]);
      setTopicsLoading(false);
      return;
    }
    
    setTopicsLoading(true);
    const q = query(topicsRef, orderBy('name', 'asc'));
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const fetchedTopics: Topic[] = [];
      for (const doc of snapshot.docs) {
          const topic = { ...doc.data(), id: doc.id } as Topic;
          fetchedTopics.push(topic);
          await setLocalTopic(topic); // Update IndexedDB
      }
      setTopics(fetchedTopics);
      setTopicsLoading(false);
    }, (error) => {
        if (user) {
          errorEmitter.emit('permission-error', new FirestorePermissionError({ path: topicsRef.path, operation: 'list' }));
        }
        setTopicsLoading(false);
    });
    return () => unsubscribe();
  }, [user, topicsRef, isOnline]);

  // Note listener
  useEffect(() => {
    if (!user || !activeTopicId) {
        setNotes([]);
        setNotesLoading(false);
        return;
    }

    const loadNotes = async () => {
        setNotesLoading(true);
        const localNotes = await getLocalNotesForTopic(activeTopicId);
        setNotes(localNotes);
        setNotesLoading(false);
        
        if (user && isOnline && notesCollectionRef) {
            const q = query(notesCollectionRef, orderBy('createdAt', 'desc'));
            const unsubscribe = onSnapshot(q, async (snapshot) => {
                const fetchedNotes: Note[] = [];
                const deletePromises: Promise<void>[] = [];
                
                const remoteNoteIds = new Set(snapshot.docs.map(d => d.id));
                const localNotesForTopic = await getLocalNotesForTopic(activeTopicId);

                // Delete local notes that are no longer on the server
                for (const localNote of localNotesForTopic) {
                    if (!remoteNoteIds.has(localNote.id)) {
                        deletePromises.push(deleteLocalNote(localNote.id));
                    }
                }
                
                for (const doc of snapshot.docs) {
                    const data = doc.data();
                    const note = {
                        ...data,
                        id: doc.id,
                        order: data.order ?? 0,
                        parentId: data.parentId ?? null,
                    } as Note;
                    fetchedNotes.push(note);
                    await setLocalNote(note); // Update IndexedDB
                }
                
                await Promise.all(deletePromises);
                
                setNotes(fetchedNotes);
                setNotesLoading(false);
            }, (error) => {
                if (user) {
                  errorEmitter.emit('permission-error', new FirestorePermissionError({ path: notesCollectionRef.path, operation: 'list' }));
                }
                setNotesLoading(false);
            });
            return () => unsubscribe();
        }
    };
    
    loadNotes();

  }, [user, activeTopicId, notesCollectionRef, isOnline]);

  // Background pre-cache: when logged in & online, slowly cache all topics' notes in IndexedDB for offline use
  useEffect(() => {
    if (!user || !isOnline || !firestore || topics.length === 0) return;
    let cancelled = false;

    const prefetchAllTopics = async () => {
      for (const topic of topics) {
        if (cancelled) return;
        try {
          const notesCol = collection(firestore, 'users', user.uid, 'topics', topic.id, 'notes');
          const snap = await getDocs(notesCol);
          if (cancelled) return;
          for (const d of snap.docs) {
            await setLocalNote({ ...d.data(), id: d.id, topicId: topic.id } as Note);
          }
        } catch {
          // Ignore background prefetch errors
        }
        await new Promise((r) => setTimeout(r, 150));
      }
    };

    const timer = setTimeout(prefetchAllTopics, 1200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [user, isOnline, firestore, topics]);

  // Todo listener with localStorage cache
  useEffect(() => {
    if (!user) {
      setTodos([]);
      setTodosLoading(false);
      return;
    }

    const cacheKey = `codenote_todos_${user.uid}`;

    if (!isOnline || !todosRef) {
      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          setTodos(JSON.parse(cached));
        }
      } catch {
        // ignore
      }
      setTodosLoading(false);
      return;
    }
    
    setTodosLoading(true);
    const q = query(todosRef, orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
        const fetchedTodos = snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                ...data,
                id: doc.id,
                dueDate: data.dueDate,
                createdAt: data.createdAt,
                completedAt: data.completedAt,
            } as Todo;
        });
        setTodos(fetchedTodos);
        try {
          localStorage.setItem(cacheKey, JSON.stringify(fetchedTodos));
        } catch {
          // ignore quota errors
        }
        setTodosLoading(false);
    }, (error) => {
        if (user) {
          errorEmitter.emit('permission-error', new FirestorePermissionError({ path: todosRef.path, operation: 'list'}));
        }
        setTodosLoading(false);
    });
    return () => unsubscribe();
  }, [user, todosRef, isOnline]);

  const addTopic = async (name: string) => {
    if (!user) return;
    
    // Generate actual document reference with ID upfront
    const newDocRef = topicsRef ? doc(topicsRef) : null;
    const topicId = newDocRef ? newDocRef.id : `local_${Date.now()}`;
    const newTopic: Topic = { 
        id: topicId, 
        name, 
        userId: user.uid,
        createdAt: Timestamp.now()
    };
    
    setTopics(prev => [...prev, newTopic].sort((a,b) => a.name.localeCompare(b.name)));
    setActiveTopicId(topicId);
    await setLocalTopic(newTopic);
    
    const { id, ...payload } = newTopic;
    const finalPayload = { ...payload, createdAt: isOnline ? serverTimestamp() : Timestamp.now() };

    if (isOnline && newDocRef) {
        setDoc(newDocRef, removeUndefined(finalPayload))
          .catch(() => { errorEmitter.emit('permission-error', new FirestorePermissionError({ path: newDocRef.path, operation: 'create', requestResourceData: finalPayload }));
        });
    } else {
        await addSyncTask({ type: 'topic', action: 'add', payload: {id: topicId, ...finalPayload} });
        await refreshPendingSyncCount();
        toast({ title: 'Saved locally (Offline)', description: 'Topic stored locally and will sync when online.' });
    }
  };

  const updateTopic = async (topicId: string, name: string) => {
    if (!user) return;

    const updatedTopic = topics.find(t => t.id === topicId);
    if (!updatedTopic) return;
    const finalTopic = { ...updatedTopic, name, updatedAt: Timestamp.now() };
    
    setTopics(prev => prev.map(t => t.id === topicId ? finalTopic : t));
    await setLocalTopic(finalTopic);
    
    const payload = { name, updatedAt: isOnline ? serverTimestamp() : Timestamp.now() };

    if (isOnline) {
        const topicDocRef = doc(firestore, 'users', user.uid, 'topics', topicId);
        updateDoc(topicDocRef, payload)
            .catch(() => { errorEmitter.emit('permission-error', new FirestorePermissionError({ path: topicDocRef.path, operation: 'update', requestResourceData: { name } }));
        });
    } else {
        await addSyncTask({ type: 'topic', action: 'update', payload: { id: topicId, userId: user.uid, ...payload }});
    }
  };

  const deleteTopic = async (topicId: string) => {
    if (!user) return;
    
    setTopics(prev => prev.filter(t => t.id !== topicId));
    await deleteLocalTopic(topicId);
    // Also delete notes locally
    const localNotes = await getLocalNotesForTopic(topicId);
    for (const note of localNotes) {
        await deleteLocalNote(note.id);
    }

    if (isOnline && activeTopicId) {
        const topicDocRef = doc(firestore, 'users', user.uid, 'topics', topicId);
        const notesInTopicRef = collection(firestore, 'users', user.uid, 'topics', topicId, 'notes');

        getDocs(notesInTopicRef).then(notesSnapshot => {
            const batch = writeBatch(firestore);
            batch.delete(topicDocRef);
            notesSnapshot.forEach(noteDoc => { batch.delete(noteDoc.ref); });
            return batch.commit();
        })
        .catch((error) => { errorEmitter.emit('permission-error', new FirestorePermissionError({ path: topicDocRef.path, operation: 'delete' }));
        });
    } else {
        await addSyncTask({type: 'topic', action: 'delete', payload: { id: topicId, userId: user.uid }});
    }
  };

  const addNote = async (note: NoteCreate) => {
    if (!user || !activeTopicId) return;

    // Generate actual document reference with ID upfront
    const newDocRef = notesCollectionRef ? doc(notesCollectionRef) : null;
    const noteId = newDocRef ? newDocRef.id : `local_${Date.now()}`;
    const content = note.type === 'folder' 
        ? ''
        : note.type === 'code'
            ? `// Start writing your ${note.title} note here...`
            : `<p>Start writing your ${note.title} note here...</p>`;

    const siblings = notes.filter(n => n.parentId === (note.parentId || null));
    const maxOrder = siblings.reduce((max, n) => Math.max(max, n.order || 0), -1);

    const newNoteData: Partial<Note> = {
        id: noteId,
        topicId: activeTopicId,
        userId: user.uid,
        title: note.title,
        type: note.type,
        content,
        parentId: note.parentId || null,
        order: maxOrder + 1,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
    };

    if (note.type === 'code') {
        newNoteData.language = note.language || 'plaintext';
    }
    
    const newNote = newNoteData as Note;

    setNotes(prev => [...prev, newNote]);
    await setLocalNote(newNote);
    if (newNote.type !== 'folder') {
        setActiveNoteId(noteId);
    }

    const { id, ...payload } = newNote;
    const finalPayload = { ...payload, createdAt: isOnline ? serverTimestamp() : Timestamp.now(), updatedAt: isOnline ? serverTimestamp() : Timestamp.now() };

    if (isOnline && newDocRef) {
        setDoc(newDocRef, removeUndefined(finalPayload))
            .catch(() => {
                errorEmitter.emit('permission-error', new FirestorePermissionError({ path: newDocRef.path, operation: 'create', requestResourceData: finalPayload }));
            });
    } else {
        await addSyncTask({ type: 'note', action: 'add', payload: {id: noteId, ...finalPayload} });
        await refreshPendingSyncCount();
        toast({ title: 'Saved locally (Offline)', description: 'Item stored locally and will sync when online.' });
    }
  };
  
  const updateNote = useCallback(async (noteId: string, data: NoteUpdate) => {
    if (!user || !activeTopicId) return;
    setIsSaving(true);
    
    const existingNote = notes.find(n => n.id === noteId);
    if (!existingNote) { setIsSaving(false); return; }

    const updatedNote = { ...existingNote, ...data, updatedAt: Timestamp.now() } as Note;
    setNotes(prev => prev.map(n => n.id === noteId ? updatedNote : n));
    await setLocalNote(updatedNote);
    
    const finalData = removeUndefined({ ...data, updatedAt: isOnline ? serverTimestamp() : Timestamp.now() });

    if (isOnline) {
        const noteDocRef = doc(firestore, 'users', user.uid, 'topics', activeTopicId, 'notes', noteId);
        await updateDoc(noteDocRef, finalData)
            .catch(() => {
                errorEmitter.emit('permission-error', new FirestorePermissionError({ path: noteDocRef.path, operation: 'update', requestResourceData: finalData }));
                throw new Error("Update failed due to permissions");
            });
    } else {
        await addSyncTask({type: 'note', action: 'update', payload: { id: noteId, topicId: activeTopicId, userId: user.uid, ...finalData }})
    }
    
    setIsDirty(false);
    setIsSaving(false);

  }, [user, firestore, activeTopicId, isOnline, notes]);
  
  const deleteNote = async (noteId: string) => {
    if (!user || !activeTopicId) return;

    setNotes(prev => prev.filter(n => n.id !== noteId));
    await deleteLocalNote(noteId);
    if (activeNoteId === noteId) setActiveNoteId(null);
    
    if (isOnline) {
        const noteDocRef = doc(firestore, 'users', user.uid, 'topics', activeTopicId, 'notes', noteId);
        await deleteDoc(noteDocRef).catch(() => {
            errorEmitter.emit('permission-error', new FirestorePermissionError({ path: noteDocRef.path, operation: 'delete' }));
        });
    } else {
        await addSyncTask({type: 'note', action: 'delete', payload: {id: noteId, topicId: activeTopicId, userId: user.uid }});
    }
  };

  const handleNoteDrop = useCallback(async (activeId: string, overId: string | null) => {
    // This function will now primarily work on local state and queue sync tasks.
    if(!user || !activeTopicId) return;

    const activeNote = notes.find(n => n.id === activeId);
    const overNote = overId ? notes.find(n => n.id === overId) : null;
    if (!activeNote || activeNote.id === overId) return;

    const newParentId = overNote
      ? (overNote.type === 'folder' && (activeNote.parentId || null) !== (overNote.parentId || null)
          ? overId
          : (overNote.parentId || null))
      : null;
    const siblings = notes
      .filter(n => (n.parentId || null) === newParentId && n.id !== activeId)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    let newOrder = siblings.length;

    if (overNote && (overNote.parentId || null) === newParentId) {
        const overIndex = siblings.findIndex(n => n.id === overId);
        newOrder = overIndex !== -1 ? overIndex : siblings.length;
    }
    
    const reorderedSiblings = [...siblings];
    reorderedSiblings.splice(newOrder, 0, { ...activeNote, parentId: newParentId } as Note);

    const updates: { id: string; changes: Partial<Note> }[] = [];
    if (activeNote.parentId !== newParentId) {
        updates.push({ id: activeId, changes: { parentId: newParentId || null } });
    }
    
    reorderedSiblings.forEach((note, index) => {
        if (note.order !== index || note.id === activeId) {
            updates.push({ id: note.id, changes: { order: index } });
        }
    });

    if (activeNote.parentId !== newParentId) {
        const oldSiblings = notes.filter(n => (n.parentId || null) === (activeNote.parentId || null) && n.id !== activeId).sort((a, b) => (a.order || 0) - (b.order || 0));
        oldSiblings.forEach((note, index) => {
            if (note.order !== index) {
                updates.push({ id: note.id, changes: { order: index } });
            }
        });
    }

    // Apply updates locally
    setNotes(currentNotes => {
        const updatedNotes = [...currentNotes];
        updates.forEach(({ id, changes }) => {
            const noteIndex = updatedNotes.findIndex(n => n.id === id);
            if (noteIndex !== -1) {
                updatedNotes[noteIndex] = { ...updatedNotes[noteIndex], ...changes };
            }
        });
        return updatedNotes;
    });

    // Save to IndexedDB and queue sync tasks
    for (const { id, changes } of updates) {
        const noteToUpdate = notes.find(n => n.id === id);
        if (noteToUpdate) {
            const updatedLocalNote = { ...noteToUpdate, ...changes, updatedAt: Timestamp.now() };
            await setLocalNote(updatedLocalNote);
            const finalChanges = removeUndefined({ ...changes, updatedAt: isOnline ? serverTimestamp() : Timestamp.now() });

            if (isOnline) {
                 const noteRef = doc(firestore, 'users', user.uid, 'topics', activeTopicId, 'notes', id);
                 updateDoc(noteRef, finalChanges).catch(e => console.error("DnD sync error:", e));
            } else {
                await addSyncTask({ type: 'note', action: 'update', payload: { id, topicId: activeTopicId, userId: user.uid, ...finalChanges } });
            }
        }
    }
  }, [notes, isOnline, user, firestore, activeTopicId]);

  const activeNote = useMemo(() => {
    if (!activeNoteId) return null;
    return notes.find(note => note.id === activeNoteId) || null;
  }, [activeNoteId, notes]);

  const activeTopic = useMemo(() => {
    return topics.find(topic => topic.id === activeTopicId) || null;
  }, [activeTopicId, topics]);
  
  const getSubNotes = useCallback((parentId: string | null) => {
    return notes.filter(note => (note.parentId || null) === (parentId || null)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [notes]);

  const getAllNotes = async (): Promise<Note[]> => {
    // Offline mode: get all notes from indexedDB
    if (!isOnline) {
        const allNotes = await getAllLocalNotes();
        const allTopics = await getLocalTopics();
        const topicMap = new Map(allTopics.map(t => [t.id, t.name]));
        return allNotes.map(n => ({...n, topicName: topicMap.get(n.topicId) || 'Unknown Topic'}));
    }
    
    // Online mode: fetch from firebase
    if (!user) return [];
    const allNotes: Note[] = [];
    const notesCollectionGroup = collectionGroup(firestore, 'notes');
    const q = query(notesCollectionGroup, where('userId', '==', user.uid));
    
    const notesSnapshot = await getDocs(q);
    notesSnapshot.forEach(doc => {
      // This is a simplified version, it doesn't include topicName.
      // A more robust implementation would fetch topics and map them.
      allNotes.push({ ...doc.data(), id: doc.id } as Note);
    });
    return allNotes;
  };

  const saveActiveNote = useCallback(async () => {
    if (!activeNote || !isDirty || !dirtyNoteContent) return;
    const originalContent = activeNote.content;
    const newContent = dirtyNoteContent.content;
    const charsChanged = Math.abs(newContent.length - originalContent.length);
    try {
      await updateNote(activeNote.id, { 
          title: dirtyNoteContent.title, 
          content: dirtyNoteContent.content,
          language: dirtyNoteContent.language || undefined
      });
      const sessionData: StudySessionData = { sessionMinutes: studyStats.pomodoro.sessionMinutes, linesTyped: charsChanged, topicId: activeNote.topicId };
      studyStats.updateStudyStatsOnNoteSave(sessionData);
      toast({ title: 'Note Saved!', description: `"${dirtyNoteContent.title}" has been saved successfully.` });
    } catch (error) {
       toast({ variant: 'destructive', title: 'Error Saving Note', description: 'Could not save the note.' });
    }
  }, [activeNote, isDirty, dirtyNoteContent, updateNote, studyStats, toast]);

  // To-Do Methods with offline localStorage + sync queue support
  const addTodo = async (todo: TodoCreate) => {
    if (!user) return;
    const newDocRef = todosRef ? doc(todosRef) : null;
    const todoId = newDocRef ? newDocRef.id : `local_todo_${Date.now()}`;
    const newTodoData: any = {
        content: todo.content,
        userId: user.uid,
        isCompleted: false,
        createdAt: isOnline ? serverTimestamp() : Timestamp.now(),
        completedAt: null
    };

    if (todo.dueDate) {
        newTodoData.dueDate = todo.dueDate;
    }

    if (isOnline && newDocRef) {
      setDoc(newDocRef, newTodoData).catch(() => {
          errorEmitter.emit('permission-error', new FirestorePermissionError({
              path: newDocRef.path,
              operation: 'create',
              requestResourceData: newTodoData,
          }));
      });
    } else {
      const localTodo = { ...newTodoData, id: todoId } as Todo;
      const updated = [localTodo, ...todos];
      setTodos(updated);
      try { localStorage.setItem(`codenote_todos_${user.uid}`, JSON.stringify(updated)); } catch {}
      await addSyncTask({ type: 'todo', action: 'add', payload: { id: todoId, ...newTodoData } });
      await refreshPendingSyncCount();
      toast({ title: 'Saved locally (Offline)', description: 'Task stored locally and will sync when online.' });
    }
  };

  const updateTodo = async (todoId: string, data: TodoUpdate) => {
      if (!user) return;
      const finalData: any = { ...data };
      if (data.isCompleted !== undefined) {
          finalData.completedAt = data.isCompleted ? (isOnline ? serverTimestamp() : Timestamp.now()) : null;
      }
      if (isOnline && todosRef) {
        const todoDocRef = doc(todosRef, todoId);
        updateDoc(todoDocRef, finalData).catch(() => {
            errorEmitter.emit('permission-error', new FirestorePermissionError({
                path: todoDocRef.path,
                operation: 'update',
                requestResourceData: finalData,
            }));
        });
      } else {
        const updated = todos.map((t) => (t.id === todoId ? { ...t, ...finalData } : t));
        setTodos(updated);
        try { localStorage.setItem(`codenote_todos_${user.uid}`, JSON.stringify(updated)); } catch {}
        await addSyncTask({ type: 'todo', action: 'update', payload: { id: todoId, userId: user.uid, ...finalData } });
        await refreshPendingSyncCount();
      }
  };

  const deleteTodo = async (todoId: string) => {
      if (!user) return;
      if (isOnline && todosRef) {
        const todoDocRef = doc(todosRef, todoId);
        deleteDoc(todoDocRef).catch(() => {
            errorEmitter.emit('permission-error', new FirestorePermissionError({
                path: todoDocRef.path,
                operation: 'delete',
            }));
        });
      } else {
        const updated = todos.filter((t) => t.id !== todoId);
        setTodos(updated);
        try { localStorage.setItem(`codenote_todos_${user.uid}`, JSON.stringify(updated)); } catch {}
        await addSyncTask({ type: 'todo', action: 'delete', payload: { id: todoId, userId: user.uid } });
        await refreshPendingSyncCount();
      }
  };

  const value: NotesContextType = {
    topics,
    topicsLoading,
    notes,
    notesLoading,
    activeTopicId,
    activeTopic,
    setActiveTopicId,
    activeNoteId,
    setActiveNoteId,
    addTopic,
    updateTopic,
    deleteTopic,
    addNote,
    deleteNote,
    updateNote,
    handleNoteDrop,
    activeNote,
    searchTerm,
    setSearchTerm,
    isDirty,
    setIsDirty,
    isSaving,
    getAllNotes,
    getSubNotes,
    dirtyNoteContent,
    setDirtyNoteContent,
    saveActiveNote,
    studyStats,
    todos,
    todosLoading,
    addTodo,
    updateTodo,
    deleteTodo,
    isOnline,
    pendingSyncCount,
    isSyncing,
  };

  return <NotesContext.Provider value={value}>{children}</NotesContext.Provider>;
}

export function useNotes() {
  const context = useContext(NotesContext);
  if (context === undefined) {
    throw new Error('useNotes must be used within a NotesProvider');
  }
  return context;
}

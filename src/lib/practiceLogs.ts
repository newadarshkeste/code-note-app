import { doc, getDoc, setDoc, type Firestore } from 'firebase/firestore';

export interface CompletedNoteMeta {
  completedAt: string; // YYYY-MM-DD
  time?: string; // e.g. "5:48 PM"
  timestamp?: number; // epoch ms
  title: string;
  topicName?: string;
}

export interface PracticeLogEntry {
  id: string;
  noteId: string;
  title: string;
  topicName: string;
  date: string; // YYYY-MM-DD
  time: string; // e.g. "5:48 PM"
  timestamp: number;
}

export interface PracticeStateDoc {
  completedMap: Record<string, CompletedNoteMeta>;
  history: PracticeLogEntry[];
  updatedAt?: number;
}

export function formatDateYMD(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatTimeShort(d: Date = new Date()): string {
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function formatCheckboxTooltip(meta?: CompletedNoteMeta): string {
  if (!meta) return 'Mark as practiced';
  if (meta.time) return `Checked on ${meta.completedAt} at ${meta.time}`;
  return `Checked on ${meta.completedAt}`;
}

function getCacheKey(uid: string): string {
  return `codenote_practice_state_${uid}`;
}

function readLocalCache(uid: string): PracticeStateDoc {
  if (typeof window === 'undefined') return { completedMap: {}, history: [], updatedAt: 0 };
  try {
    const raw = localStorage.getItem(getCacheKey(uid));
    if (!raw) return { completedMap: {}, history: [], updatedAt: 0 };
    const parsed = JSON.parse(raw) as Partial<PracticeStateDoc>;
    return {
      completedMap: parsed.completedMap && typeof parsed.completedMap === 'object' ? parsed.completedMap : {},
      history: Array.isArray(parsed.history) ? parsed.history : [],
      updatedAt: parsed.updatedAt || 0,
    };
  } catch {
    return { completedMap: {}, history: [], updatedAt: 0 };
  }
}

function writeLocalCache(uid: string, state: PracticeStateDoc): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getCacheKey(uid), JSON.stringify(state));
  } catch {}
}

export async function loadPracticeStateFromDb(
  firestore: Firestore | null | undefined,
  uid: string
): Promise<PracticeStateDoc> {
  const local = readLocalCache(uid);
  if (!firestore) return local;

  try {
    const ref = doc(firestore, 'users', uid, 'practiceLogs', 'state');
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return local;
    }
    const data = snap.data() as Partial<PracticeStateDoc>;
    const remote: PracticeStateDoc = {
      completedMap: data.completedMap && typeof data.completedMap === 'object' ? data.completedMap : {},
      history: Array.isArray(data.history) ? data.history : [],
      updatedAt: data.updatedAt || 0,
    };

    // Keep whichever copy is newer so ticks never vanish on refresh
    if ((remote.updatedAt || 0) >= (local.updatedAt || 0)) {
      writeLocalCache(uid, remote);
      return remote;
    }
    return local;
  } catch (err) {
    console.warn('Could not load practice state from Firestore (using local cache):', err);
    return local;
  }
}

export async function savePracticeStateToDb(
  firestore: Firestore | null | undefined,
  uid: string,
  state: PracticeStateDoc
): Promise<void> {
  const payload: PracticeStateDoc = {
    completedMap: state.completedMap,
    history: state.history.slice(0, 500),
    updatedAt: Date.now(),
  };

  // Always persist locally immediately so refresh never loses ticks
  writeLocalCache(uid, payload);

  if (!firestore) return;
  try {
    const ref = doc(firestore, 'users', uid, 'practiceLogs', 'state');
    await setDoc(ref, payload, { merge: true });
  } catch (err) {
    console.warn('Could not save practice state to Firestore (saved locally):', err);
  }
}

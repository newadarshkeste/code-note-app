export const PREFS_UPDATED_EVENT = 'codenote:workspace-prefs-updated';

export const PRESET_CATEGORIES = [
  'Data Structures',
  'Frontend',
  'Backend',
  'Languages',
  'Aptitude',
  'Database',
] as const;

export interface RecentTopicEntry {
  topicId: string;
  visitedAt: number;
}

function notifyPrefsUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(PREFS_UPDATED_EVENT));
  }
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    notifyPrefsUpdated();
  } catch {
    // ignore storage quota errors
  }
}

export function loadFavoriteTopics(uid?: string | null): string[] {
  if (!uid) return [];
  const data = readJson<string[]>(`codenote_favorites_${uid}`, []);
  return Array.isArray(data) ? data : [];
}

export function toggleFavoriteTopic(uid: string, topicId: string): string[] {
  const current = loadFavoriteTopics(uid);
  const next = current.includes(topicId)
    ? current.filter((id) => id !== topicId)
    : [topicId, ...current];
  writeJson(`codenote_favorites_${uid}`, next);
  return next;
}

export function loadRecentTopics(uid?: string | null): RecentTopicEntry[] {
  if (!uid) return [];
  const data = readJson<RecentTopicEntry[]>(`codenote_recent_topics_${uid}`, []);
  return Array.isArray(data) ? data : [];
}

export function recordTopicVisit(uid: string, topicId: string): RecentTopicEntry[] {
  const current = loadRecentTopics(uid);
  const next: RecentTopicEntry[] = [
    { topicId, visitedAt: Date.now() },
    ...current.filter((e) => e.topicId !== topicId),
  ].slice(0, 20);
  writeJson(`codenote_recent_topics_${uid}`, next);
  return next;
}

export function loadTopicCategories(uid?: string | null): Record<string, string> {
  if (!uid) return {};
  const data = readJson<Record<string, string>>(`codenote_topic_categories_${uid}`, {});
  return data && typeof data === 'object' ? data : {};
}

export function saveTopicCategory(uid: string, topicId: string, category: string | null): Record<string, string> {
  const current = loadTopicCategories(uid);
  const next = { ...current };
  const cleaned = category?.trim();
  if (!cleaned) {
    delete next[topicId];
  } else {
    next[topicId] = cleaned;
  }
  writeJson(`codenote_topic_categories_${uid}`, next);
  return next;
}

import {
  Folder,
  Code2,
  BookOpen,
  Database,
  Lightbulb,
  Bookmark,
  Cpu,
  Layers,
  Terminal,
  Sparkles,
  Flame,
  Globe,
  Calculator,
  Braces,
  Brain,
  Coffee,
  Repeat,
  Atom,
  Type,
  GitFork,
  type LucideIcon,
} from 'lucide-react';

export interface FolderIconOption {
  key: string;
  label: string;
  icon: LucideIcon;
  colorClass: string;
}

export const FOLDER_ICON_OPTIONS: FolderIconOption[] = [
  { key: 'folder', label: 'Folder (Default)', icon: Folder, colorClass: 'text-amber-500 bg-amber-500/10 border-amber-500/20' },
  { key: 'code', label: 'Code', icon: Code2, colorClass: 'text-blue-500 bg-blue-500/10 border-blue-500/20' },
  { key: 'braces', label: 'Data Structures', icon: Braces, colorClass: 'text-cyan-500 bg-cyan-500/10 border-cyan-500/20' },
  { key: 'database', label: 'Database', icon: Database, colorClass: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20' },
  { key: 'book', label: 'Notes & Docs', icon: BookOpen, colorClass: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20' },
  { key: 'cpu', label: 'Algorithms', icon: Cpu, colorClass: 'text-purple-500 bg-purple-500/10 border-purple-500/20' },
  { key: 'layers', label: 'Architecture', icon: Layers, colorClass: 'text-pink-500 bg-pink-500/10 border-pink-500/20' },
  { key: 'terminal', label: 'Terminal / CLI', icon: Terminal, colorClass: 'text-slate-400 bg-slate-500/10 border-slate-500/20' },
  { key: 'lightbulb', label: 'Ideas', icon: Lightbulb, colorClass: 'text-yellow-500 bg-yellow-500/10 border-yellow-500/20' },
  { key: 'bookmark', label: 'Bookmarked', icon: Bookmark, colorClass: 'text-rose-500 bg-rose-500/10 border-rose-500/20' },
  { key: 'globe', label: 'Web / API', icon: Globe, colorClass: 'text-sky-500 bg-sky-500/10 border-sky-500/20' },
  { key: 'calculator', label: 'Math / Aptitude', icon: Calculator, colorClass: 'text-orange-500 bg-orange-500/10 border-orange-500/20' },
  { key: 'flame', label: 'Important', icon: Flame, colorClass: 'text-red-500 bg-red-500/10 border-red-500/20' },
  { key: 'sparkles', label: 'Featured', icon: Sparkles, colorClass: 'text-violet-500 bg-violet-500/10 border-violet-500/20' },
  { key: 'brain', label: 'Aptitude / Brain', icon: Brain, colorClass: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
  { key: 'coffee', label: 'Java', icon: Coffee, colorClass: 'text-orange-400 bg-orange-500/10 border-orange-500/20' },
  { key: 'repeat', label: 'Recursion', icon: Repeat, colorClass: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
  { key: 'atom', label: 'React', icon: Atom, colorClass: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20' },
  { key: 'type', label: 'Strings / Text', icon: Type, colorClass: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20' },
  { key: 'gitfork', label: 'DSA / Trees', icon: GitFork, colorClass: 'text-rose-400 bg-rose-500/10 border-rose-500/20' },
];

export function getDefaultTopicIconKey(topicName: string): string {
  const n = topicName.toLowerCase();
  if (n.includes('api')) return 'globe';
  if (n.includes('aptitude') || n.includes('logic') || n.includes('reason')) return 'brain';
  if (n.includes('array')) return 'braces';
  if (n.includes('collection')) return 'layers';
  if (n.includes('java')) return 'coffee';
  if (n.includes('css')) return 'code';
  if (n.includes('dsa') || n.includes('tree') || n.includes('graph')) return 'gitfork';
  if (n.includes('html')) return 'code';
  if (n.includes('react')) return 'atom';
  if (n.includes('recursion')) return 'repeat';
  if (n.includes('sql') || n.includes('db') || n.includes('database')) return 'database';
  if (n.includes('string')) return 'type';
  return 'folder';
}

export function getFolderIconOption(key?: string | null): FolderIconOption {
  if (!key) return FOLDER_ICON_OPTIONS[0];
  return FOLDER_ICON_OPTIONS.find((opt) => opt.key === key) || FOLDER_ICON_OPTIONS[0];
}

export function loadSavedFolderIcons(uid?: string | null): Record<string, string> {
  if (!uid || typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(`codenote_folder_icons_${uid}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveFolderIconKey(uid: string, itemId: string, iconKey: string | null): Record<string, string> {
  const current = loadSavedFolderIcons(uid);
  const next = { ...current };
  if (!iconKey || iconKey === 'folder') {
    delete next[itemId];
  } else {
    next[itemId] = iconKey;
  }
  try {
    localStorage.setItem(`codenote_folder_icons_${uid}`, JSON.stringify(next));
    window.dispatchEvent(new Event('codenote:workspace-prefs-updated'));
  } catch {}
  return next;
}

export interface FolderColorOption {
  key: string;
  label: string;
  hex: string;
  cardClass: string;
  tileClass: string;
  barClass: string;
}

export const FOLDER_COLOR_OPTIONS: FolderColorOption[] = [
  {
    key: 'red',
    label: 'Red',
    hex: '#EF5267',
    cardClass: 'bg-[#EF5267]/[0.07] border-[#EF5267]/30 hover:border-[#EF5267]/55',
    tileClass: 'bg-[#EF5267]/15 border-[#EF5267]/30 text-[#EF5267]',
    barClass: 'bg-[#EF5267]',
  },
  {
    key: 'amber',
    label: 'Amber',
    hex: '#F3A83B',
    cardClass: 'bg-[#F3A83B]/[0.07] border-[#F3A83B]/30 hover:border-[#F3A83B]/55',
    tileClass: 'bg-[#F3A83B]/15 border-[#F3A83B]/30 text-[#F3A83B]',
    barClass: 'bg-[#F3A83B]',
  },
  {
    key: 'green',
    label: 'Green',
    hex: '#24B47E',
    cardClass: 'bg-[#24B47E]/[0.07] border-[#24B47E]/30 hover:border-[#24B47E]/55',
    tileClass: 'bg-[#24B47E]/15 border-[#24B47E]/30 text-[#24B47E]',
    barClass: 'bg-[#24B47E]',
  },
  {
    key: 'blue',
    label: 'Blue',
    hex: '#3B82F6',
    cardClass: 'bg-[#3B82F6]/[0.07] border-[#3B82F6]/30 hover:border-[#3B82F6]/55',
    tileClass: 'bg-[#3B82F6]/15 border-[#3B82F6]/30 text-[#3B82F6]',
    barClass: 'bg-[#3B82F6]',
  },
  {
    key: 'purple',
    label: 'Purple',
    hex: '#A855F7',
    cardClass: 'bg-[#A855F7]/[0.07] border-[#A855F7]/30 hover:border-[#A855F7]/55',
    tileClass: 'bg-[#A855F7]/15 border-[#A855F7]/30 text-[#A855F7]',
    barClass: 'bg-[#A855F7]',
  },
  {
    key: 'cyan',
    label: 'Cyan',
    hex: '#24B8D2',
    cardClass: 'bg-[#24B8D2]/[0.07] border-[#24B8D2]/30 hover:border-[#24B8D2]/55',
    tileClass: 'bg-[#24B8D2]/15 border-[#24B8D2]/30 text-[#24B8D2]',
    barClass: 'bg-[#24B8D2]',
  },
  {
    key: 'indigo',
    label: 'Indigo',
    hex: '#818CF8',
    cardClass: 'bg-[#818CF8]/[0.07] border-[#818CF8]/30 hover:border-[#818CF8]/55',
    tileClass: 'bg-[#818CF8]/15 border-[#818CF8]/30 text-[#818CF8]',
    barClass: 'bg-[#818CF8]',
  },
];

export function getDefaultFolderColorKey(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return FOLDER_COLOR_OPTIONS[Math.abs(hash) % FOLDER_COLOR_OPTIONS.length].key;
}

export function getFolderColorOption(key?: string | null, fallbackSeed = 'default'): FolderColorOption {
  if (key) {
    const found = FOLDER_COLOR_OPTIONS.find((opt) => opt.key === key);
    if (found) return found;
  }
  const defKey = getDefaultFolderColorKey(fallbackSeed);
  return FOLDER_COLOR_OPTIONS.find((opt) => opt.key === defKey) || FOLDER_COLOR_OPTIONS[3];
}

export function loadSavedFolderColors(uid?: string | null): Record<string, string> {
  if (!uid || typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(`codenote_folder_colors_${uid}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveFolderColorKey(uid: string, itemId: string, colorKey: string | null): Record<string, string> {
  const current = loadSavedFolderColors(uid);
  const next = { ...current };
  if (!colorKey) {
    delete next[itemId];
  } else {
    next[itemId] = colorKey;
  }
  try {
    localStorage.setItem(`codenote_folder_colors_${uid}`, JSON.stringify(next));
    window.dispatchEvent(new Event('codenote:workspace-prefs-updated'));
  } catch {}
  return next;
}

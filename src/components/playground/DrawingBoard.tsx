'use client';

import React, { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Save,
  Plus,
  Trash2,
  PenTool,
  Check,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useFirestore } from '@/firebase';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';

const Excalidraw = dynamic(
  async () => (await import('@excalidraw/excalidraw')).Excalidraw,
  {
    ssr: false,
    loading: () => <Skeleton className="h-full w-full" />,
  }
);

export interface SavedDrawing {
  id: string;
  name: string;
  elements: any[];
  updatedAt: number;
}

export function DrawingBoard() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const firestore = useFirestore();
  const { toast } = useToast();

  const [drawings, setDrawings] = useState<SavedDrawing[]>([]);
  const [activeDrawingId, setActiveDrawingId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [justSaved, setJustSaved] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const excalidrawApiRef = useRef<any>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('codenote_saved_drawings');
      if (raw) {
        const parsed = JSON.parse(raw);
        setDrawings(parsed);
        if (parsed.length > 0 && !activeDrawingId) {
          setActiveDrawingId(parsed[0].id);
        }
      }
    } catch {}

    if (!user || !firestore) return;
    const statsRef = doc(firestore, 'users', user.uid, 'studyStats', user.uid);
    const unsub = onSnapshot(statsRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data.savedDrawings)) {
          setDrawings(data.savedDrawings);
          try {
            localStorage.setItem('codenote_saved_drawings', JSON.stringify(data.savedDrawings));
          } catch {}
          if (data.savedDrawings.length > 0 && !activeDrawingId) {
            setActiveDrawingId(data.savedDrawings[0].id);
          }
        }
      }
    });
    return () => unsub();
  }, [user, firestore]);

  const persistDrawings = (next: SavedDrawing[]) => {
    setDrawings(next);
    try {
      localStorage.setItem('codenote_saved_drawings', JSON.stringify(next));
    } catch {}
    if (user && firestore) {
      const statsRef = doc(firestore, 'users', user.uid, 'studyStats', user.uid);
      setDoc(statsRef, { savedDrawings: next }, { merge: true }).catch(() => {});
    }
  };

  const handleSaveCurrent = () => {
    const api = excalidrawApiRef.current;
    if (!api) return;
    const elements = api.getSceneElements ? api.getSceneElements() : [];
    const cleanElements = JSON.parse(JSON.stringify(elements));

    if (activeDrawingId) {
      const next = drawings.map((d) =>
        d.id === activeDrawingId ? { ...d, elements: cleanElements, updatedAt: Date.now() } : d
      );
      persistDrawings(next);
    } else {
      const newId = `draw_${Date.now()}`;
      const newDrawing: SavedDrawing = {
        id: newId,
        name: `Sketch ${drawings.length + 1}`,
        elements: cleanElements,
        updatedAt: Date.now(),
      };
      persistDrawings([newDrawing, ...drawings]);
      setActiveDrawingId(newId);
    }

    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 1500);
    toast({ title: 'Drawing saved', description: 'Your sketch is saved to your account.' });
  };

  const handleCreateDrawing = () => {
    const name = newName.trim() || `Sketch ${drawings.length + 1}`;
    const newId = `draw_${Date.now()}`;
    const newDrawing: SavedDrawing = {
      id: newId,
      name,
      elements: [],
      updatedAt: Date.now(),
    };
    persistDrawings([newDrawing, ...drawings]);
    setActiveDrawingId(newId);
    setNewName('');
    if (excalidrawApiRef.current?.updateScene) {
      excalidrawApiRef.current.updateScene({ elements: [] });
    }
  };

  const handleSelectDrawing = (d: SavedDrawing) => {
    setActiveDrawingId(d.id);
    if (excalidrawApiRef.current?.updateScene) {
      excalidrawApiRef.current.updateScene({ elements: d.elements || [] });
    }
  };

  const handleDeleteDrawing = (id: string) => {
    const next = drawings.filter((d) => d.id !== id);
    persistDrawings(next);
    if (activeDrawingId === id) {
      const fallback = next[0] || null;
      setActiveDrawingId(fallback ? fallback.id : null);
      if (excalidrawApiRef.current?.updateScene) {
        excalidrawApiRef.current.updateScene({ elements: fallback ? fallback.elements : [] });
      }
    }
  };

  const activeDrawing = drawings.find((d) => d.id === activeDrawingId);

  return (
    <div
      className={cn(
        'flex flex-col bg-background overflow-hidden',
        isFullscreen ? 'fixed inset-0 z-50 h-dvh w-screen' : 'h-full w-full'
      )}
    >
      {/* Top Toolbar for Saved Sketches */}
      <div className="flex-shrink-0 px-4 py-2 border-b border-border/70 bg-card/60 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center flex-wrap gap-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mr-2">
            <PenTool className="h-3.5 w-3.5 text-primary" />
            <span>Sketches:</span>
          </div>

          {drawings.map((d) => (
            <div
              key={d.id}
              className={cn(
                'inline-flex items-center rounded-lg border text-xs transition-all',
                activeDrawingId === d.id
                  ? 'bg-primary/10 border-primary/40 text-primary font-semibold'
                  : 'bg-background border-border text-muted-foreground hover:text-foreground'
              )}
            >
              <button
                type="button"
                onClick={() => handleSelectDrawing(d)}
                className="h-7 px-2.5 text-xs truncate max-w-[140px]"
              >
                {d.name}
              </button>
              <button
                type="button"
                onClick={() => handleDeleteDrawing(d.id)}
                className="h-7 px-1.5 text-muted-foreground hover:text-destructive"
                title="Delete sketch"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}

          <div className="flex items-center gap-1 ml-1">
            <Input
              placeholder="New sketch name..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateDrawing()}
              className="h-7 w-32 text-xs bg-background"
            />
            <Button size="sm" variant="outline" onClick={handleCreateDrawing} className="h-7 px-2 text-xs gap-1">
              <Plus className="h-3 w-3" />
              <span>New</span>
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            size="sm"
            onClick={handleSaveCurrent}
            className="h-7 px-3 text-xs gap-1.5 font-semibold"
          >
            {justSaved ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
            <span>{justSaved ? 'Saved' : 'Save Drawing'}</span>
          </Button>
          <Button
            size="icon"
            variant="outline"
            onClick={() => setIsFullscreen((v) => !v)}
            className="h-7 w-7"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>

      {/* Excalidraw Canvas */}
      <div className="flex-1 min-h-0 relative">
        <Excalidraw
          excalidrawAPI={(api: any) => {
            excalidrawApiRef.current = api;
          }}
          initialData={{
            elements: activeDrawing?.elements || [],
          }}
          theme={theme === 'dark' ? 'dark' : 'light'}
        />
      </div>
    </div>
  );
}

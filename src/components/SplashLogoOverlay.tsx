'use client';

import React, { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export function SplashLogoOverlay() {
  const [phase, setPhase] = useState<'enter' | 'exit' | 'done'>('enter');

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('exit'), 900);
    const t2 = setTimeout(() => setPhase('done'), 1350);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div
      className={cn(
        'fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background/95 backdrop-blur-md transition-opacity duration-400 pointer-events-none',
        phase === 'exit' ? 'opacity-0' : 'opacity-100'
      )}
    >
      <div className="relative flex flex-col items-center gap-4 animate-in zoom-in-75 fade-in duration-500">
        {/* Glow ring */}
        <div className="absolute -inset-4 rounded-3xl bg-primary/25 blur-2xl animate-pulse" />

        {/* Animated Logo */}
        <div className="relative h-24 w-24 rounded-2xl overflow-hidden shadow-2xl shadow-primary/30 border border-border/60 bg-black flex items-center justify-center">
          <img
            src="/codenote-logo.jpg"
            alt="CodeNote Logo"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="relative text-center space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Code<span className="text-primary">Note</span>
          </h1>
          <p className="text-xs text-muted-foreground tracking-wide">
            Code • Visualize • Master
          </p>
        </div>
      </div>
    </div>
  );
}

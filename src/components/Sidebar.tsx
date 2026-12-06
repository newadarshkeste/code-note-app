'use client';

import React from 'react';
import { TopicSidebar } from '@/components/TopicSidebar';

interface SidebarProps {
  onTopicSelected?: () => void;
}

export function Sidebar({ onTopicSelected }: SidebarProps) {
  return (
    <aside className="w-[240px] shrink-0 h-full border-r border-border bg-card/40 z-20 overflow-hidden">
      <TopicSidebar onTopicSelected={onTopicSelected} />
    </aside>
  );
}

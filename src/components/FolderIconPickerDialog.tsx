'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  FOLDER_ICON_OPTIONS,
  FOLDER_COLOR_OPTIONS,
  getFolderIconOption,
  getFolderColorOption,
} from '@/lib/folderIcons';
import { cn } from '@/lib/utils';

interface FolderIconPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  itemName: string;
  currentIconKey?: string | null;
  currentColorKey?: string | null;
  onSave: (iconKey: string | null, colorKey?: string | null) => void;
}

export function FolderIconPickerDialog({
  open,
  onOpenChange,
  itemName,
  currentIconKey,
  currentColorKey,
  onSave,
}: FolderIconPickerDialogProps) {
  const [selectedKey, setSelectedKey] = useState<string>(currentIconKey || 'folder');
  const [selectedColor, setSelectedColor] = useState<string | null>(currentColorKey || null);

  useEffect(() => {
    if (open) {
      setSelectedKey(currentIconKey || 'folder');
      setSelectedColor(currentColorKey || null);
    }
  }, [open, currentIconKey, currentColorKey]);

  const previewOption = getFolderIconOption(selectedKey);
  const colorOption = getFolderColorOption(selectedColor, itemName);
  const PreviewIcon = previewOption.icon;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px] rounded-2xl border-border bg-card">
        <DialogHeader className="text-left space-y-1">
          <DialogTitle className="text-base font-semibold">Customize Icon &amp; Color</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Choose a built-in icon and accent color for <span className="font-medium text-foreground">{itemName}</span>.
          </DialogDescription>
        </DialogHeader>

        {/* Live Preview */}
        <div
          className="flex items-center gap-3 p-3 rounded-xl border transition-colors"
          style={{
            backgroundColor: `${colorOption.hex}14`,
            borderColor: `${colorOption.hex}55`,
          }}
        >
          <div
            className="h-10 w-10 rounded-xl border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: `${colorOption.hex}26`,
              borderColor: `${colorOption.hex}55`,
              color: colorOption.hex,
            }}
          >
            <PreviewIcon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-foreground truncate">{itemName}</div>
            <div className="text-[11px] text-muted-foreground">
              {previewOption.label} · {selectedColor ? colorOption.label : `${colorOption.label} (default)`}
            </div>
          </div>
        </div>

        {/* Accent Color Palette */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-muted-foreground">Accent Color</div>
          <div className="flex flex-wrap items-center gap-2">
            {FOLDER_COLOR_OPTIONS.map((c) => {
              const isColorActive = selectedColor === c.key;
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setSelectedColor(c.key)}
                  title={c.label}
                  aria-label={`${c.label} accent color`}
                  aria-pressed={isColorActive}
                  className={cn(
                    'h-7 w-7 rounded-full border-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    isColorActive ? 'scale-110 border-foreground ring-2 ring-primary/40' : 'border-transparent hover:scale-105'
                  )}
                  style={{ backgroundColor: c.hex }}
                />
              );
            })}
          </div>
        </div>

        {/* Icon Gallery */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-muted-foreground">Icon</div>
          <div className="grid grid-cols-5 sm:grid-cols-7 gap-2 py-0.5">
            {FOLDER_ICON_OPTIONS.map((opt) => {
              const IconComp = opt.icon;
              const isSelected = selectedKey === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSelectedKey(opt.key)}
                  title={opt.label}
                  aria-label={opt.label}
                  aria-pressed={isSelected}
                  className={cn(
                    'h-10 rounded-xl border flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    isSelected
                      ? 'border-primary bg-primary/15 ring-2 ring-primary/30 scale-105'
                      : 'border-border/60 bg-background/60 hover:bg-muted/60 hover:border-border'
                  )}
                >
                  <IconComp className={cn('h-4 w-4', opt.colorClass.split(' ')[0])} />
                </button>
              );
            })}
          </div>
        </div>

        <DialogFooter className="flex items-center justify-between sm:justify-between gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onSave(null, null);
              onOpenChange(false);
            }}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Reset to default
          </Button>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onSave(selectedKey, selectedColor);
                onOpenChange(false);
              }}
              className="text-xs"
            >
              Save
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

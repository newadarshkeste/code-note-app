'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import {
  Sparkles,
  Loader2,
  User,
  Bot,
  Send,
  Play,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { getVisualizerAiResponse } from '@/app/actions';
import { runJavaVisualizer } from '@/lib/javaAstInterpreter';
import { cn } from '@/lib/utils';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  javaCode?: string;
  applied?: boolean;
  validationError?: string;
}

interface VisualizerAiSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentCode: string;
  onApplyCode: (code: string) => void;
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
}

const QUICK_PROMPTS = [
  'Write insertion sort',
  'Write bubble sort',
  'Write binary search',
  'Explain current code',
];

export function VisualizerAiSheet({
  open,
  onOpenChange,
  currentCode,
  onApplyCode,
  initialPrompt,
  onClearInitialPrompt,
}: VisualizerAiSheetProps) {
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollAreaRef.current) {
      const viewport = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (viewport) {
        viewport.scrollTo({
          top: viewport.scrollHeight,
          behavior: 'smooth',
        });
      }
    }
  }, [messages, isLoading]);

  const handleSend = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? prompt).trim();
    if (!text || isLoading) return;

    if (!overridePrompt) setPrompt('');
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setIsLoading(true);

    try {
      const res = await getVisualizerAiResponse(currentCode, text);
      if (!res.success) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: res.error || 'Could not reach AI helper. Please try again.',
          },
        ]);
        return;
      }

      let applied = false;
      let validationError: string | undefined;

      if (res.javaCode) {
        const check = runJavaVisualizer(res.javaCode);
        if (check.success) {
          onApplyCode(res.javaCode);
          applied = true;
        } else if (check.error) {
          validationError = `Line ${check.error.line}: ${check.error.message}`;
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.answer || 'Here is the result:',
          javaCode: res.javaCode,
          applied,
          validationError,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'An unexpected error occurred while contacting the AI helper.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (open && initialPrompt) {
      const p = initialPrompt;
      onClearInitialPrompt?.();
      handleSend(p);
    }
  }, [open, initialPrompt]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[400px] sm:w-[480px] sm:max-w-none p-0 flex flex-col border-l border-border bg-card">
        <SheetHeader className="p-4 border-b border-border/80 flex-shrink-0 text-left">
          <SheetTitle className="flex items-center gap-2 text-base font-semibold">
            <Sparkles className="h-4 w-4 text-primary" />
            <span>Visualizer AI Helper</span>
          </SheetTitle>
          <SheetDescription className="text-xs text-muted-foreground">
            Ask me to write Java algorithms (like Insertion Sort) or explain the current code.
          </SheetDescription>
        </SheetHeader>

        {/* Chat Messages */}
        <ScrollArea ref={scrollAreaRef} className="flex-1 min-h-0 p-4">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-10 px-4 space-y-4">
              <div className="h-12 w-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                <Sparkles className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-foreground">
                  What would you like to visualize?
                </h3>
                <p className="text-xs text-muted-foreground max-w-xs">
                  I generate Java code compatible with the Array Visualizer and apply it directly so you can run it without errors.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-1.5 pt-2">
                {QUICK_PROMPTS.map((q) => (
                  <Button
                    key={q}
                    variant="outline"
                    size="sm"
                    onClick={() => handleSend(q)}
                    className="h-7 text-xs rounded-full border-border/80 hover:border-primary/40 hover:bg-primary/5"
                  >
                    {q}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={cn(
                    'flex gap-2.5 text-xs',
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  )}
                >
                  {msg.role === 'assistant' && (
                    <div className="h-7 w-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 text-primary mt-0.5">
                      <Bot className="h-3.5 w-3.5" />
                    </div>
                  )}

                  <div
                    className={cn(
                      'max-w-[85%] rounded-xl px-3.5 py-2.5 space-y-2',
                      msg.role === 'user'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted/60 border border-border/70 text-foreground'
                    )}
                  >
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>

                    {msg.javaCode && (
                      <div className="space-y-2 pt-1">
                        <pre className="p-2.5 rounded-lg bg-background/90 border border-border/80 font-mono text-[11px] overflow-x-auto max-h-48 text-foreground">
                          <code>{msg.javaCode}</code>
                        </pre>

                        {msg.applied ? (
                          <div className="flex items-center justify-between gap-2">
                            <Badge
                              variant="outline"
                              className="text-[10px] border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 gap-1"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Applied &amp; Ready to Play
                            </Badge>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => onApplyCode(msg.javaCode!)}
                              className="h-6 px-2 text-[11px] gap-1"
                            >
                              <Play className="h-3 w-3" />
                              Re-apply
                            </Button>
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {msg.validationError && (
                              <div className="flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400">
                                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                <span>{msg.validationError}</span>
                              </div>
                            )}
                            <Button
                              size="sm"
                              onClick={() => onApplyCode(msg.javaCode!)}
                              className="h-7 text-xs gap-1.5 w-full"
                            >
                              <Play className="h-3 w-3" />
                              Apply to Visualizer
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {msg.role === 'user' && (
                    <div className="h-7 w-7 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-muted-foreground mt-0.5">
                      <User className="h-3.5 w-3.5" />
                    </div>
                  )}
                </div>
              ))}

              {isLoading && (
                <div className="flex gap-2.5 text-xs items-center text-muted-foreground">
                  <div className="h-7 w-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 text-primary">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  </div>
                  <span>Generating Java code...</span>
                </div>
              )}
            </div>
          )}
        </ScrollArea>

        {/* Input Footer */}
        <div className="p-3 border-t border-border/80 bg-background/60 flex-shrink-0">
          <div className="flex items-end gap-2">
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="e.g., Write insertion sort..."
              rows={2}
              className="resize-none text-xs bg-background border-border rounded-lg min-h-[56px]"
            />
            <Button
              size="icon"
              onClick={() => handleSend()}
              disabled={!prompt.trim() || isLoading}
              className="h-10 w-10 rounded-lg shrink-0"
              title="Send message"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

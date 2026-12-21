'use client';

import React, { useCallback, useState } from 'react';
import { useEditor, EditorContent, Editor, BubbleMenu, Extension } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Underline from '@tiptap/extension-underline';
import CodeBlock from '@tiptap/extension-code-block';
import TiptapImage from '@tiptap/extension-image';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { ResizableImageNodeView } from './ResizableImage';
import TextStyle from '@tiptap/extension-text-style';
import { FontSize } from '@/lib/tiptap-font-size';
import { LineHeight } from '@/lib/tiptap-line-height';
import { ExcalidrawModal } from './ExcalidrawModal';
import Table from '@tiptap/extension-table';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import TableRow from '@tiptap/extension-table-row';

import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Code as CodeIcon,
  Link as LinkIcon,
  ImageIcon,
  ChevronDown,
  Baseline,
  Brush,
  Table as TableIcon,
  Undo2,
  Redo2,
  Minus,
  RemoveFormatting,
} from 'lucide-react';
import { Toggle } from './ui/toggle';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';

const ResizableImageExtension = TiptapImage.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element) => element.getAttribute('width'),
        renderHTML: (attributes) => {
          if (!attributes.width) return {};
          return { width: attributes.width };
        },
      },
      style: {
        default: 'cursor: pointer;',
      },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageNodeView);
  },
});

const TextAlignExtension = Extension.create({
  name: 'textAlign',
  addOptions() {
    return { types: ['heading', 'paragraph'] };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          textAlign: {
            default: 'left',
            parseHTML: (element) => element.style.textAlign || 'left',
            renderHTML: (attributes) => {
              if (!attributes.textAlign || attributes.textAlign === 'left') return {};
              return { style: `text-align: ${attributes.textAlign}` };
            },
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setTextAlign:
        (alignment: string) =>
        ({ commands }: any) => {
          return this.options.types.every((type: string) =>
            commands.updateAttributes(type, { textAlign: alignment })
          );
        },
    } as any;
  },
});

const TablePopover = ({ onInsert }: { onInsert: (rows: number, cols: number) => void }) => {
  const [hovered, setHovered] = useState({ rows: 0, cols: 0 });

  return (
    <div className="flex flex-col p-2">
      <div className="grid grid-cols-10 gap-1">
        {Array.from({ length: 100 }).map((_, i) => {
          const row = Math.floor(i / 10) + 1;
          const col = (i % 10) + 1;
          return (
            <div
              key={i}
              onMouseEnter={() => setHovered({ rows: row, cols: col })}
              onClick={() => onInsert(row, col)}
              className={cn(
                'h-4 w-4 border border-border cursor-pointer',
                row <= hovered.rows && col <= hovered.cols ? 'bg-primary' : 'bg-background'
              )}
            />
          );
        })}
      </div>
      <div className="text-center text-sm mt-2">
        {hovered.rows > 0 ? `${hovered.rows} x ${hovered.cols}` : 'Insert Table'}
      </div>
    </div>
  );
};

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
}

const EditorToolbar = ({
  editor,
  isCentered,
  onToggleCentered,
}: {
  editor: Editor | null;
  isCentered: boolean;
  onToggleCentered: () => void;
}) => {
  const [isDrawModalOpen, setIsDrawModalOpen] = useState(false);

  const setLink = useCallback(() => {
    if (!editor) return;
    const previousUrl = editor.getAttributes('link').href;
    const url = window.prompt('URL', previousUrl);
    if (url === null) return;
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  }, [editor]);

  const addImage = useCallback(() => {
    if (!editor) return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (readerEvent) => {
          const url = readerEvent.target?.result;
          if (url) {
            editor.chain().focus().setImage({ src: url as string }).run();
          }
        };
        reader.readAsDataURL(file);
      }
    };
    input.click();
  }, [editor]);

  const handleSaveDrawing = (dataUrl: string) => {
    if (editor) {
      editor.chain().focus().setImage({ src: dataUrl }).run();
    }
  };

  if (!editor) return null;

  const fontSizes = ['12px', '14px', '16px', '18px', '24px', '30px', '36px'];
  const currentFontSize = editor.getAttributes('textStyle').fontSize || '16px';

  const lineHeights = [
    { label: 'Single', value: '1' },
    { label: '1.15', value: '1.15' },
    { label: '1.5', value: '1.5' },
    { label: 'Double', value: '2' },
  ];

  return (
    <>
      {/* 1. Notepad / Word Menu Bar */}
      <div className="flex items-center gap-0.5 px-2.5 sm:px-3 h-8 border-b border-border/70 dark:border-[#23344C] bg-muted/30 dark:bg-[#0D1727] text-xs select-none shrink-0 overflow-x-auto whitespace-nowrap">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="px-2 py-1 rounded hover:bg-muted/70 text-foreground/80 hover:text-foreground">
              File
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-40 text-xs">
            <DropdownMenuItem onClick={() => window.print()}>Print Document</DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                if (window.confirm('Clear all content in this document?')) {
                  editor.chain().focus().clearContent().run();
                }
              }}
              className="text-destructive focus:text-destructive"
            >
              Clear Content
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="px-2 py-1 rounded hover:bg-muted/70 text-foreground/80 hover:text-foreground">
              Edit
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-40 text-xs">
            <DropdownMenuItem disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}>
              Undo (Ctrl+Z)
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}>
              Redo (Ctrl+Y)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => editor.chain().focus().selectAll().run()}>
              Select All
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="px-2 py-1 rounded hover:bg-muted/70 text-foreground/80 hover:text-foreground">
              Format
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-44 text-xs">
            <DropdownMenuItem onClick={() => editor.chain().focus().toggleBold().run()}>Bold</DropdownMenuItem>
            <DropdownMenuItem onClick={() => editor.chain().focus().toggleItalic().run()}>Italic</DropdownMenuItem>
            <DropdownMenuItem onClick={() => editor.chain().focus().toggleUnderline().run()}>Underline</DropdownMenuItem>
            <DropdownMenuItem onClick={() => editor.chain().focus().toggleStrike().run()}>Strikethrough</DropdownMenuItem>
            <DropdownMenuItem onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}>
              Clear Formatting
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="px-2 py-1 rounded hover:bg-muted/70 text-foreground/80 hover:text-foreground">
              Insert
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-44 text-xs">
            <DropdownMenuItem onClick={() => editor.chain().focus().toggleCodeBlock().run()}>Code Block</DropdownMenuItem>
            <DropdownMenuItem onClick={() => editor.chain().focus().toggleBlockquote().run()}>Blockquote</DropdownMenuItem>
            <DropdownMenuItem onClick={() => editor.chain().focus().setHorizontalRule().run()}>Horizontal Divider</DropdownMenuItem>
            <DropdownMenuItem onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>
              Table (3×3)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={setLink}>Link</DropdownMenuItem>
            <DropdownMenuItem onClick={addImage}>Image</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setIsDrawModalOpen(true)}>Drawing</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="px-2 py-1 rounded hover:bg-muted/70 text-foreground/80 hover:text-foreground">
              View
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48 text-xs">
            <DropdownMenuItem onClick={onToggleCentered}>
              {isCentered ? 'Switch to Full Width' : 'Switch to Centered Page'}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* 2. Word-Style Formatting Toolbar */}
      <div className="border-b border-border/70 dark:border-[#23344C] bg-card/80 dark:bg-[#111C2E] px-2.5 sm:px-3 py-1.5 flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-0.5 flex-nowrap sm:flex-wrap min-w-max sm:min-w-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            title="Undo (Ctrl+Z)"
            className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            title="Redo (Ctrl+Y)"
            className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </Button>
          <div className="w-px h-4 bg-border dark:bg-[#23344C] mx-1.5" />

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
            title="Clear Formatting"
            className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
          >
            <RemoveFormatting className="h-3.5 w-3.5" />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-7 px-2 text-xs text-foreground/90">
                {parseInt(currentFontSize)}
                <ChevronDown className="h-3 w-3 ml-1 opacity-70" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {fontSizes.map((size) => (
                <DropdownMenuItem
                  key={size}
                  onClick={() => editor.chain().focus().setFontSize(size).run()}
                  className={editor.isActive('textStyle', { fontSize: size }) ? 'is-active' : ''}
                >
                  {parseInt(size)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground" title="Line spacing">
                <Baseline className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {lineHeights.map(({ label, value }) => (
                <DropdownMenuItem
                  key={value}
                  onClick={() => editor.chain().focus().setLineHeight(value).run()}
                  className={editor.isActive({ lineHeight: value }) ? 'is-active' : ''}
                >
                  {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="w-px h-4 bg-border dark:bg-[#23344C] mx-1.5" />

          <Toggle size="sm" className="h-7 w-7 p-0" pressed={editor.isActive('bold')} onPressedChange={() => editor.chain().focus().toggleBold().run()} title="Bold">
            <Bold className="h-3.5 w-3.5" />
          </Toggle>
          <Toggle size="sm" className="h-7 w-7 p-0" pressed={editor.isActive('italic')} onPressedChange={() => editor.chain().focus().toggleItalic().run()} title="Italic">
            <Italic className="h-3.5 w-3.5" />
          </Toggle>
          <Toggle size="sm" className="h-7 w-7 p-0" pressed={editor.isActive('underline')} onPressedChange={() => editor.chain().focus().toggleUnderline().run()} title="Underline">
            <UnderlineIcon className="h-3.5 w-3.5" />
          </Toggle>
          <Toggle size="sm" className="h-7 w-7 p-0" pressed={editor.isActive('strike')} onPressedChange={() => editor.chain().focus().toggleStrike().run()} title="Strikethrough">
            <Strikethrough className="h-3.5 w-3.5" />
          </Toggle>

          <div className="w-px h-4 bg-border dark:bg-[#23344C] mx-1.5" />

          <Toggle size="sm" className="h-7 w-7 p-0" pressed={editor.isActive('heading', { level: 1 })} onPressedChange={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} title="Heading 1">
            <Heading1 className="h-3.5 w-3.5" />
          </Toggle>
          <Toggle size="sm" className="h-7 w-7 p-0" pressed={editor.isActive('heading', { level: 2 })} onPressedChange={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} title="Heading 2">
            <Heading2 className="h-3.5 w-3.5" />
          </Toggle>
          <Toggle size="sm" className="h-7 w-7 p-0" pressed={editor.isActive('heading', { level: 3 })} onPressedChange={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} title="Heading 3">
            <Heading3 className="h-3.5 w-3.5" />
          </Toggle>

          <div className="w-px h-4 bg-border dark:bg-[#23344C] mx-1.5" />

          <Toggle size="sm" className="h-7 w-7 p-0" pressed={editor.isActive('bulletList')} onPressedChange={() => editor.chain().focus().toggleBulletList().run()} title="Bullet List">
            <List className="h-3.5 w-3.5" />
          </Toggle>
          <Toggle size="sm" className="h-7 w-7 p-0" pressed={editor.isActive('orderedList')} onPressedChange={() => editor.chain().focus().toggleOrderedList().run()} title="Numbered List">
            <ListOrdered className="h-3.5 w-3.5" />
          </Toggle>
          <Toggle size="sm" className="h-7 w-7 p-0" pressed={editor.isActive('blockquote')} onPressedChange={() => editor.chain().focus().toggleBlockquote().run()} title="Quote">
            <Quote className="h-3.5 w-3.5" />
          </Toggle>
          <Toggle
            size="sm"
            className="h-7 w-7 p-0 data-[state=on]:bg-[#1B2A42] data-[state=on]:text-[#60A5FA]"
            pressed={editor.isActive('codeBlock')}
            onPressedChange={() => editor.chain().focus().toggleCodeBlock().run()}
            title="Code Block"
          >
            <CodeIcon className="h-3.5 w-3.5" />
          </Toggle>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
            title="Insert Horizontal Divider"
            className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
          >
            <Minus className="h-3.5 w-3.5" />
          </Button>
          <Toggle size="sm" className="h-7 w-7 p-0" pressed={editor.isActive('link')} onPressedChange={setLink} title="Insert Link">
            <LinkIcon className="h-3.5 w-3.5" />
          </Toggle>
          <Toggle size="sm" className="h-7 w-7 p-0" onPressedChange={addImage} title="Insert Image">
            <ImageIcon className="h-3.5 w-3.5" />
          </Toggle>
          <Toggle size="sm" className="h-7 w-7 p-0" onPressedChange={() => setIsDrawModalOpen(true)} title="Insert Drawing">
            <Brush className="h-3.5 w-3.5" />
          </Toggle>
          <Popover>
            <PopoverTrigger asChild>
              <Toggle size="sm" className="h-7 w-7 p-0" pressed={editor.isActive('table')} title="Insert Table">
                <TableIcon className="h-3.5 w-3.5" />
              </Toggle>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <TablePopover onInsert={(rows, cols) => editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run()} />
            </PopoverContent>
          </Popover>
        </div>

        <span className="hidden lg:inline text-[11px] text-muted-foreground dark:text-[#93A4BA] pr-1">
          Document Type: Rich Text
        </span>
      </div>

      <ExcalidrawModal
        isOpen={isDrawModalOpen}
        onClose={() => setIsDrawModalOpen(false)}
        onSave={handleSaveDrawing}
      />
    </>
  );
};

export function RichTextEditor({ value, onChange }: RichTextEditorProps) {
  const [isCentered, setIsCentered] = useState(true);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        image: false,
        textStyle: false,
        paragraph: {
          HTMLAttributes: {
            style: `line-height: 1.5`,
          },
        },
        history: {
          depth: 100,
        },
      }),
      TextStyle.configure({
        HTMLAttributes: {
          class: null,
        },
      }),
      FontSize.configure({
        types: ['textStyle'],
      }),
      LineHeight.configure({
        types: ['paragraph', 'heading'],
      }),
      TextAlignExtension,
      CodeBlock.configure({
        HTMLAttributes: {
          class: 'font-code rounded-xl border border-border dark:border-[#23344C] bg-muted/40 dark:bg-[#111C2E] p-4 text-sm',
        },
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        autolink: true,
      }),
      ResizableImageExtension.configure({
        inline: true,
        allowBase64: true,
      }),
      Table.configure({
        resizable: true,
      }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: value,
    editorProps: {
      attributes: {
        class: 'ProseMirror outline-none min-h-[55vh]',
      },
      handlePaste: (view, event) => {
        const items = Array.from(event.clipboardData?.items || []);
        for (const item of items) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              const reader = new FileReader();
              reader.onload = (readerEvent) => {
                const url = readerEvent.target?.result;
                if (url) {
                  view.dispatch(
                    view.state.tr.replaceSelectionWith(
                      view.state.schema.nodes.image.create({
                        src: url,
                      })
                    )
                  );
                }
              };
              reader.readAsDataURL(file);
            }
            return true;
          }
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
  });

  React.useEffect(() => {
    if (editor) {
      const isSame = editor.getHTML() === value;
      if (!isSame) {
        editor.commands.setContent(value, false);
      }
    }
  }, [value, editor]);

  if (!editor) return null;

  const plainText = editor.getText();
  const wordCount = plainText.trim() ? plainText.trim().split(/\s+/).length : 0;
  const charCount = plainText.length;

  return (
    <div className="h-full w-full flex flex-col bg-background dark:bg-[#0B1220] text-foreground">
      <EditorToolbar
        editor={editor}
        isCentered={isCentered}
        onToggleCentered={() => setIsCentered((prev) => !prev)}
      />

      {/* Centered Notepad / Document Canvas */}
      <div className="flex-grow overflow-y-auto px-4 sm:px-8 py-6 sm:py-8">
        <div
          className={cn(
            'mx-auto w-full transition-all',
            isCentered ? 'max-w-[820px]' : 'max-w-none'
          )}
        >
          <EditorContent editor={editor} className="w-full" />
        </div>
      </div>

      <BubbleMenu editor={editor} tippyOptions={{ duration: 100 }}>
        <div className="bg-background dark:bg-[#111C2E] border border-border dark:border-[#23344C] rounded-lg shadow-md p-1 flex gap-1">
          <Toggle size="sm" className="h-7 w-7 p-0" pressed={editor.isActive('bold')} onPressedChange={() => editor.chain().focus().toggleBold().run()}>
            <Bold className="h-3.5 w-3.5" />
          </Toggle>
          <Toggle size="sm" className="h-7 w-7 p-0" pressed={editor.isActive('italic')} onPressedChange={() => editor.chain().focus().toggleItalic().run()}>
            <Italic className="h-3.5 w-3.5" />
          </Toggle>
          <Toggle size="sm" className="h-7 w-7 p-0" pressed={editor.isActive('strike')} onPressedChange={() => editor.chain().focus().toggleStrike().run()}>
            <Strikethrough className="h-3.5 w-3.5" />
          </Toggle>
        </div>
      </BubbleMenu>

      {/* Word / Notepad Status Bar */}
      <div className="border-t border-border/70 dark:border-[#23344C] px-3 sm:px-4 py-1.5 text-[11px] text-muted-foreground dark:text-[#93A4BA] flex flex-wrap items-center justify-between gap-x-3 gap-y-1 bg-muted/20 dark:bg-[#0D1727] shrink-0">
        <div className="flex items-center gap-2.5">
          <span>Page 1 of 1</span>
          <span className="opacity-40">|</span>
          <span>{wordCount} words</span>
          <span className="opacity-40">|</span>
          <span>{charCount} characters</span>
        </div>
        <div className="flex items-center gap-2.5">
          <span>Rich Text Document</span>
          <span className="opacity-40">|</span>
          <span>UTF-8</span>
        </div>
      </div>
    </div>
  );
}

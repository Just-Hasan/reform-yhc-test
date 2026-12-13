"use client";

/**
 * Tiptap Editor untuk Follow Up
 * Rich text editor dengan toolbar
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import CharacterCount from "@tiptap/extension-character-count";
import Link from "@tiptap/extension-link";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Underline from "@tiptap/extension-underline";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  List,
  ListOrdered,
  Heading1,
  Heading2,
  Heading3,
  Quote,
  Code,
  CheckSquare,
  Undo,
  Redo,
  Link as LinkIcon,
  Loader2,
  Check,
  AlertCircle,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";

interface TiptapEditorProps {
  isiAwal?: unknown;
  editable?: boolean;
  onChange?: (json: unknown, teks: string) => void;
  className?: string;
}

export function TiptapEditor({
  isiAwal,
  editable = true,
  onChange,
  className,
}: TiptapEditorProps) {
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkOpen, setLinkOpen] = useState(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSaveRef = useRef<{ json: unknown; teks: string } | null>(null);
  const isSavingRef = useRef(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3],
        },
        code: {},
        codeBlock: {},
      }),
      Placeholder.configure({
        placeholder: "Mulai menulis...",
        emptyEditorClass: "is-editor-empty",
      }),
      CharacterCount,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          rel: "noopener noreferrer",
          target: "_blank",
        },
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
      Underline,
    ],
    content: isiAwal || { type: "doc", content: [] },
    editable,
    immediatelyRender: false,
    onUpdate: ({ editor }) => {
      if (!editable || !onChange) return;

      const json = editor.getJSON();
      const teks = editor.getText();

      // Trigger onChange
      onChange(json, teks);

      // Debounced autosave (1.5 detik)
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }

      setStatus("idle");
      pendingSaveRef.current = { json, teks };

      saveTimeoutRef.current = setTimeout(() => {
        if (pendingSaveRef.current) {
          // Simpan pending - status akan diupdate oleh parent
          setStatus("saving");
        }
      }, 1500);
    },
    editorProps: {
      attributes: {
        class: "prose prose-sm max-w-none focus:outline-none min-h-[200px] px-4 py-3",
      },
    },
  });

  // Flush on visibility change
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && pendingSaveRef.current) {
        // Trigger save immediately
        if (onChange) {
          const { json, teks } = pendingSaveRef.current;
          onChange(json, teks);
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [onChange]);

  // Cleanup timeout
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  // Update editable
  useEffect(() => {
    if (editor) {
      editor.setEditable(editable);
    }
  }, [editor, editable]);

  // Update content (tanpa trigger save)
  useEffect(() => {
    if (editor && isiAwal) {
      editor.commands.setContent(isiAwal);
    }
  }, [editor, isiAwal]);

  if (!editor) {
    return null;
  }

  const addLink = () => {
    if (!linkUrl) return;

    // Validasi URL - hanya http, https, mailto
    if (!/^(https?:\/\/|mailto:)/.test(linkUrl)) {
      setLinkUrl("");
      setLinkOpen(false);
      return;
    }

    editor.chain().focus().setLink({ href: linkUrl }).run();
    setLinkUrl("");
    setLinkOpen(false);
  };

  const removeLink = () => {
    editor.chain().focus().unsetLink().run();
  };

  return (
    <div className={cn("border rounded-lg overflow-hidden", className)}>
      {/* Toolbar - hanya tampil jika editable */}
      {editable && (
        <div className="flex flex-wrap items-center gap-1 p-2 border-b bg-muted/50">
          {/* Heading */}
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            active={editor.isActive("heading", { level: 1 })}
            title="Heading 1"
          >
            <Heading1 className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            active={editor.isActive("heading", { level: 2 })}
            title="Heading 2"
          >
            <Heading2 className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            active={editor.isActive("heading", { level: 3 })}
            title="Heading 3"
          >
            <Heading3 className="size-4" />
          </ToolbarButton>

          <div className="w-px h-6 bg-border mx-1" />

          {/* Text format */}
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBold().run()}
            active={editor.isActive("bold")}
            title="Bold"
          >
            <Bold className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleItalic().run()}
            active={editor.isActive("italic")}
            title="Italic"
          >
            <Italic className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            active={editor.isActive("underline")}
            title="Underline"
          >
            <UnderlineIcon className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleCode().run()}
            active={editor.isActive("code")}
            title="Inline Code"
          >
            <Code className="size-4" />
          </ToolbarButton>

          <div className="w-px h-6 bg-border mx-1" />

          {/* Lists */}
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            active={editor.isActive("bulletList")}
            title="Bullet List"
          >
            <List className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            active={editor.isActive("orderedList")}
            title="Numbered List"
          >
            <ListOrdered className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleTaskList().run()}
            active={editor.isActive("taskList")}
            title="Task List"
          >
            <CheckSquare className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            active={editor.isActive("blockquote")}
            title="Quote"
          >
            <Quote className="size-4" />
          </ToolbarButton>

          <div className="w-px h-6 bg-border mx-1" />

          {/* Link */}
          <Popover open={linkOpen} onOpenChange={setLinkOpen}>
            <PopoverTrigger>
              <ToolbarButton
                onClick={() => setLinkOpen(true)}
                active={editor.isActive("link")}
                title="Link"
              >
                <LinkIcon className="size-4" />
              </ToolbarButton>
            </PopoverTrigger>
            <PopoverContent className="w-80">
              <div className="space-y-2">
                <Input
                  placeholder="https://..."
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addLink();
                    }
                  }}
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={addLink}>
                    Add Link
                  </Button>
                  {editor.isActive("link") && (
                    <Button size="sm" variant="destructive" onClick={removeLink}>
                      Remove
                    </Button>
                  )}
                </div>
              </div>
            </PopoverContent>
          </Popover>

          <div className="flex-1" />

          {/* Undo/Redo */}
          <ToolbarButton
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            title="Undo"
          >
            <Undo className="size-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            title="Redo"
          >
            <Redo className="size-4" />
          </ToolbarButton>
        </div>
      )}

      {/* Editor content */}
      <EditorContent editor={editor} className="bg-background" />

      {/* Status bar */}
      <div className="flex items-center justify-between px-3 py-1.5 border-t bg-muted/30 text-xs text-muted-foreground">
        <span>
          {editor.storage.characterCount?.characters() ?? 0} karakter
        </span>
        {editable && (
          <span className="flex items-center gap-1">
            {status === "saving" && (
              <>
                <Loader2 className="size-3 animate-spin" />
                Menyimpan...
              </>
            )}
            {status === "saved" && (
              <>
                <Check className="size-3 text-green-500" />
                Tersimpan
              </>
            )}
            {status === "error" && (
              <>
                <AlertCircle className="size-3 text-destructive" />
                Gagal menyimpan
              </>
            )}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Toolbar button helper
 */
function ToolbarButton({
  children,
  onClick,
  active,
  disabled,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn(
        "h-8 w-8",
        active && "bg-accent text-accent-foreground"
      )}
      disabled={disabled}
      onClick={onClick}
      title={title}
    >
      {children}
    </Button>
  );
}

/**
 * Hook untuk autosave dengan debounce
 */
export function useAutosave({
  onSave,
  delay = 1500,
}: {
  onSave: (json: unknown, teks: string) => Promise<void>;
  delay?: number;
}) {
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<{ json: unknown; teks: string } | null>(null);
  const isSavingRef = useRef(false);

  const save = useCallback(
    async (json: unknown, teks: string) => {
      pendingRef.current = { json, teks };

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      setStatus("idle");

      timeoutRef.current = setTimeout(async () => {
        if (!pendingRef.current || isSavingRef.current) return;

        isSavingRef.current = true;
        setStatus("saving");

        try {
          await onSave(pendingRef.current.json, pendingRef.current.teks);
          setStatus("saved");
          pendingRef.current = null;

          // Reset to idle after 2 detik
          setTimeout(() => setStatus("idle"), 2000);
        } catch {
          setStatus("error");
          // Retry after 3 detik
          setTimeout(() => {
            if (pendingRef.current) {
              setStatus("saving");
              onSave(pendingRef.current.json, pendingRef.current.teks)
                .then(() => setStatus("saved"))
                .catch(() => setStatus("error"));
            }
          }, 3000);
        } finally {
          isSavingRef.current = false;
        }
      }, delay);
    },
    [onSave, delay]
  );

  // Flush on visibility change
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.hidden && pendingRef.current && !isSavingRef.current) {
        isSavingRef.current = true;
        setStatus("saving");
        try {
          await onSave(pendingRef.current.json, pendingRef.current.teks);
          setStatus("saved");
          pendingRef.current = null;
        } catch {
          setStatus("error");
        } finally {
          isSavingRef.current = false;
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [onSave]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return { save, status };
}

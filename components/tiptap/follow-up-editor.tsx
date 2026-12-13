"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { EditorContent, EditorContext, useEditor } from "@tiptap/react"

// --- Tiptap Core Extensions ---
import { StarterKit } from "@tiptap/starter-kit"
import { TaskItem, TaskList } from "@tiptap/extension-list"
import { Selection } from "@tiptap/extensions"
import Placeholder from "@tiptap/extension-placeholder"
import CharacterCount from "@tiptap/extension-character-count"

// --- UI Primitives ---
import { Button } from "@/components/tiptap-ui-primitive/button"
import { Spacer } from "@/components/tiptap-ui-primitive/spacer"
import {
  Toolbar,
  ToolbarGroup,
  ToolbarSeparator,
} from "@/components/tiptap-ui-primitive/toolbar"

// --- Tiptap UI ---
import { HeadingDropdownMenu } from "@/components/tiptap-ui/heading-dropdown-menu"
import { ListDropdownMenu } from "@/components/tiptap-ui/list-dropdown-menu"
import { BlockquoteButton } from "@/components/tiptap-ui/blockquote-button"
import { CodeBlockButton } from "@/components/tiptap-ui/code-block-button"
import {
  LinkPopover,
  LinkContent,
  LinkButton,
} from "@/components/tiptap-ui/link-popover"
import { MarkButton } from "@/components/tiptap-ui/mark-button"
import { UndoRedoButton } from "@/components/tiptap-ui/undo-redo-button"

// --- Icons ---
import { LinkIcon } from "@/components/tiptap-icons/link-icon"
import { Loader2, Check, AlertCircle } from "lucide-react"

// --- Hooks ---
import { useIsBreakpoint } from "@/hooks/use-is-breakpoint"
import { useCursorVisibility } from "@/hooks/use-cursor-visibility"

// --- Styles ---
import "@/components/tiptap/follow-up-editor.scss"

interface FollowUpEditorProps {
  content?: unknown
  editable?: boolean
  onSave?: (json: unknown, text: string) => Promise<void>
  saveDelay?: number
  className?: string
}

type SaveStatus = "idle" | "saving" | "saved" | "error"

export function FollowUpEditor({
  content,
  editable = true,
  onSave,
  saveDelay = 1500,
  className,
}: FollowUpEditorProps) {
  const isMobile = useIsBreakpoint()
  const [mobileView, setMobileView] = useState<"main" | "link">("main")
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle")
  const toolbarRef = useRef<HTMLDivElement>(null)

  // Autosave refs
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingRef = useRef<{ json: unknown; text: string } | null>(null)
  const isSavingRef = useRef(false)
  const lastSavedRef = useRef<string>("")

  const editor = useEditor({
    immediatelyRender: false,
    editorProps: {
      attributes: {
        autocomplete: "off",
        autocorrect: "off",
        autocapitalize: "off",
        "aria-label": "Area konten, mulai mengetik untuk memasukkan teks.",
        class: "simple-editor",
      },
    },
    extensions: [
      StarterKit.configure({
        horizontalRule: false,
        link: {
          openOnClick: false,
          enableClickSelection: true,
        },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Selection,
      Placeholder.configure({
        placeholder: "Mulai menulis...",
      }),
      CharacterCount,
    ],
    content: content || { type: "doc", content: [] },
    editable,
    onUpdate: ({ editor }) => {
      if (!editable || !onSave) return

      const json = editor.getJSON()
      const text = editor.getText()

      // Skip if content is the same as last saved
      const jsonString = JSON.stringify(json)
      if (jsonString === lastSavedRef.current) return

      // Save pending for debounce
      pendingRef.current = { json, text }

      // Clear existing timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }

      setSaveStatus("idle")

      // Set timeout for debounce
      timeoutRef.current = setTimeout(async () => {
        await performSave()
      }, saveDelay)
    },
  })

  // Perform the actual save
  const performSave = useCallback(async () => {
    if (!pendingRef.current || isSavingRef.current || !onSave) return

    isSavingRef.current = true
    setSaveStatus("saving")

    const { json, text } = pendingRef.current

    try {
      await onSave(json, text)
      lastSavedRef.current = JSON.stringify(json)
      setSaveStatus("saved")

      // Reset to idle after 2 seconds
      setTimeout(() => setSaveStatus("idle"), 2000)
    } catch (error) {
      console.error("Save failed:", error)
      setSaveStatus("error")

      // Retry after 3 seconds
      setTimeout(async () => {
        if (pendingRef.current) {
          setSaveStatus("saving")
          try {
            await onSave(pendingRef.current.json, pendingRef.current.text)
            lastSavedRef.current = JSON.stringify(pendingRef.current.json)
            setSaveStatus("saved")
          } catch {
            setSaveStatus("error")
          }
        }
      }, 3000)
    } finally {
      isSavingRef.current = false
    }
  }, [onSave, saveDelay])

  const rect = useCursorVisibility({
    editor,
    overlayHeight: toolbarRef.current?.getBoundingClientRect().height ?? 0,
  })

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  // Flush on visibility change (tab hidden)
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.hidden && pendingRef.current && !isSavingRef.current) {
        await performSave()
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange)
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
  }, [performSave])

  // Flush on beforeunload
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (pendingRef.current) {
        e.preventDefault()
        e.returnValue = ""
      }
    }

    if (editable) {
      window.addEventListener("beforeunload", handleBeforeUnload)
    }

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload)
    }
  }, [editable])

  // Update mobile view
  useEffect(() => {
    if (!isMobile && mobileView !== "main") {
      setMobileView("main")
    }
  }, [isMobile, mobileView])

  // Update editable state
  useEffect(() => {
    if (editor) {
      editor.setEditable(editable)
    }
  }, [editor, editable])

  // Update content (without triggering onChange)
  useEffect(() => {
    if (editor && content) {
      editor.commands.setContent(content)
      lastSavedRef.current = JSON.stringify(content)
    }
  }, [editor, content])

  const MainToolbarContent = ({
    onLinkClick,
    isMobile,
  }: {
    onLinkClick: () => void
    isMobile: boolean
  }) => {
    return (
      <>
        <Spacer />

        <ToolbarGroup>
          <UndoRedoButton action="undo" />
          <UndoRedoButton action="redo" />
        </ToolbarGroup>

        <ToolbarSeparator />

        <ToolbarGroup>
          <HeadingDropdownMenu modal={false} levels={[1, 2, 3]} />
          <ListDropdownMenu
            modal={false}
            types={["bulletList", "orderedList", "taskList"]}
          />
          <BlockquoteButton />
          <CodeBlockButton />
        </ToolbarGroup>

        <ToolbarSeparator />

        <ToolbarGroup>
          <MarkButton type="bold" />
          <MarkButton type="italic" />
          <MarkButton type="strike" />
          <MarkButton type="code" />
          <MarkButton type="underline" />
          {!isMobile ? (
            <LinkPopover />
          ) : (
            <LinkButton onClick={onLinkClick} />
          )}
        </ToolbarGroup>

        <Spacer />

        {isMobile && (
          <ToolbarGroup>
            <LinkButton onClick={onLinkClick} />
          </ToolbarGroup>
        )}
      </>
    )
  }

  const MobileToolbarContent = ({
    onBack,
  }: {
    onBack: () => void
  }) => (
    <>
      <ToolbarGroup>
        <Button variant="ghost" onClick={onBack}>
          <LinkIcon className="tiptap-button-icon" />
        </Button>
      </ToolbarGroup>

      <ToolbarSeparator />

      <LinkContent />
    </>
  )

  if (!editor) {
    return null
  }

  return (
    <div className={`follow-up-editor-wrapper ${className || ""}`}>
      <EditorContext.Provider value={{ editor }}>
        {editable && (
          <Toolbar
            ref={toolbarRef}
            style={{
              ...(isMobile
                ? {
                    bottom: `calc(100% - ${rect.y}px)`,
                  }
                : {}),
            }}
          >
            {mobileView === "main" ? (
              <MainToolbarContent
                onLinkClick={() => setMobileView("link")}
                isMobile={isMobile}
              />
            ) : (
              <MobileToolbarContent
                onBack={() => setMobileView("main")}
              />
            )}
          </Toolbar>
        )}

        <EditorContent
          editor={editor}
          role="presentation"
          className="follow-up-editor-content"
        />

        {editable && (
          <div className="flex items-center justify-between px-3 py-1.5 border-t bg-muted/30 text-xs text-muted-foreground">
            <span>
              {editor.storage.characterCount?.characters() ?? 0} karakter
            </span>
            <span className="flex items-center gap-1">
              {saveStatus === "saving" && (
                <>
                  <Loader2 className="size-3 animate-spin" />
                  Menyimpan...
                </>
              )}
              {saveStatus === "saved" && (
                <>
                  <Check className="size-3 text-green-500" />
                  Tersimpan
                </>
              )}
              {saveStatus === "error" && (
                <>
                  <AlertCircle className="size-3 text-destructive" />
                  Gagal menyimpan
                </>
              )}
            </span>
          </div>
        )}
      </EditorContext.Provider>
    </div>
  )
}

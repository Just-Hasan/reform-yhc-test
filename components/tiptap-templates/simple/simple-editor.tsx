"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { EditorContent, EditorContext, useEditor } from "@tiptap/react"

// --- Tiptap Core Extensions ---
import { StarterKit } from "@tiptap/starter-kit"
import { TaskItem, TaskList } from "@tiptap/extension-list"
import { TextAlign } from "@tiptap/extension-text-align"
import { Typography } from "@tiptap/extension-typography"
import { Highlight } from "@tiptap/extension-highlight"
import { Subscript } from "@tiptap/extension-subscript"
import { Superscript } from "@tiptap/extension-superscript"
import { FindAndReplace } from "@tiptap/extension-find-and-replace"
import { Selection } from "@tiptap/extensions"
import { toast } from "sonner"

// --- UI Primitives ---
import { Button } from "@/components/tiptap-ui-primitive/button"
import { Spacer } from "@/components/tiptap-ui-primitive/spacer"
import {
  Toolbar,
  ToolbarGroup,
  ToolbarSeparator,
} from "@/components/tiptap-ui-primitive/toolbar"

// --- Tiptap Node ---
import { ImageUploadNode } from "@/components/tiptap-node/image-upload-node/image-upload-node-extension"
import { ImageAlignExtension } from "@/components/tiptap-node/image-node/image-align-extension"
import { HorizontalRule } from "@/components/tiptap-node/horizontal-rule-node/horizontal-rule-node-extension"
import "@/components/tiptap-node/blockquote-node/blockquote-node.scss"
import "@/components/tiptap-node/code-block-node/code-block-node.scss"
import "@/components/tiptap-node/horizontal-rule-node/horizontal-rule-node.scss"
import "@/components/tiptap-node/list-node/list-node.scss"
import "@/components/tiptap-node/image-node/image-node.scss"
import "@/components/tiptap-node/heading-node/heading-node.scss"
import "@/components/tiptap-node/paragraph-node/paragraph-node.scss"

// --- Tiptap UI ---
import { HeadingDropdownMenu } from "@/components/tiptap-ui/heading-dropdown-menu"
import { ListDropdownMenu } from "@/components/tiptap-ui/list-dropdown-menu"
import { BlockquoteButton } from "@/components/tiptap-ui/blockquote-button"
import { CodeBlockButton } from "@/components/tiptap-ui/code-block-button"
import {
  ColorHighlightPopover,
  ColorHighlightPopoverContent,
  ColorHighlightPopoverButton,
} from "@/components/tiptap-ui/color-highlight-popover"
import {
  LinkPopover,
  LinkContent,
  LinkButton,
} from "@/components/tiptap-ui/link-popover"
import { MarkButton } from "@/components/tiptap-ui/mark-button"
import { TextAlignButton } from "@/components/tiptap-ui/text-align-button"
import { UndoRedoButton } from "@/components/tiptap-ui/undo-redo-button"
import {
  SearchAndReplace,
  SearchAndReplaceButton,
} from "@/components/tiptap-ui/search-and-replace"

// --- Icons ---
import { ArrowLeftIcon } from "@/components/tiptap-icons/arrow-left-icon"
import { HighlighterIcon } from "@/components/tiptap-icons/highlighter-icon"
import { LinkIcon } from "@/components/tiptap-icons/link-icon"
import { Loader2, Check, AlertCircle, ImagePlus } from "lucide-react"

// --- Hooks ---
import { useIsBreakpoint } from "@/hooks/use-is-breakpoint"
import { useWindowSize } from "@/hooks/use-window-size"
import { useCursorVisibility } from "@/hooks/use-cursor-visibility"

// --- Lib ---
import {
  handleImageUpload,
  handleImageUrlUpload,
  MAX_FILE_SIZE,
} from "@/lib/tiptap-utils"

// --- Styles ---
import "@/components/tiptap-templates/simple/simple-editor.scss"

// Props untuk SimpleEditor dengan autosave
interface SimpleEditorProps {
  content?: unknown
  editable?: boolean
  onSave?: (json: unknown, text: string) => Promise<void>
  onStatusChange?: (status: "idle" | "saving" | "saved" | "error") => void
  saveDelay?: number
}

type SaveStatus = "idle" | "saving" | "saved" | "error"

const SEARCH_AND_REPLACE_SCROLL_OPTIONS: ScrollIntoViewOptions = {
  block: "center",
}

const MainToolbarContent = ({
  onHighlighterClick,
  onLinkClick,
  onSearchAndReplaceClick,
  onPickImageClick,
  isUploadingImage,
  isSearchAndReplaceOpen,
  searchAndReplaceButtonRef,
  isMobile,
}: {
  onHighlighterClick: () => void
  onLinkClick: () => void
  onSearchAndReplaceClick: () => void
  onPickImageClick: () => void
  isUploadingImage: boolean
  isSearchAndReplaceOpen: boolean
  searchAndReplaceButtonRef: React.RefObject<HTMLButtonElement | null>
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
        <HeadingDropdownMenu modal={false} levels={[1, 2, 3, 4]} />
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
          <ColorHighlightPopover />
        ) : (
          <ColorHighlightPopoverButton onClick={onHighlighterClick} />
        )}
        {!isMobile ? <LinkPopover /> : <LinkButton onClick={onLinkClick} />}
      </ToolbarGroup>

      <ToolbarSeparator />

      <ToolbarGroup>
        <MarkButton type="superscript" />
        <MarkButton type="subscript" />
      </ToolbarGroup>

      <ToolbarSeparator />

      <ToolbarGroup>
        <TextAlignButton align="left" />
        <TextAlignButton align="center" />
        <TextAlignButton align="right" />
        <TextAlignButton align="justify" />
      </ToolbarGroup>

      <ToolbarSeparator />

      <ToolbarGroup>
        <Button
          type="button"
          variant="ghost"
          onClick={onPickImageClick}
          disabled={isUploadingImage}
          tooltip="Sisipkan Gambar (atau tempel Ctrl+V)"
        >
          {isUploadingImage ? (
            <Loader2 className="tiptap-button-icon animate-spin" />
          ) : (
            <ImagePlus className="tiptap-button-icon" />
          )}
          <span className="tiptap-button-text">Gambar</span>
        </Button>
      </ToolbarGroup>

      <Spacer />

      {isMobile && <ToolbarSeparator />}

      <ToolbarGroup>
        <SearchAndReplaceButton
          ref={searchAndReplaceButtonRef}
          aria-expanded={isSearchAndReplaceOpen}
          data-active-state={isSearchAndReplaceOpen ? "on" : "off"}
          onClick={onSearchAndReplaceClick}
        />
      </ToolbarGroup>
    </>
  )
}

const MobileToolbarContent = ({
  type,
  onBack,
}: {
  type: "highlighter" | "link"
  onBack: () => void
}) => (
  <>
    <ToolbarGroup>
      <Button variant="ghost" onClick={onBack}>
        <ArrowLeftIcon className="tiptap-button-icon" />
        {type === "highlighter" ? (
          <HighlighterIcon className="tiptap-button-icon" />
        ) : (
          <LinkIcon className="tiptap-button-icon" />
        )}
      </Button>
    </ToolbarGroup>

    <ToolbarSeparator />

    {type === "highlighter" ? (
      <ColorHighlightPopoverContent />
    ) : (
      <LinkContent />
    )}
  </>
)

export function SimpleEditor({
  content,
  editable = true,
  onSave,
  onStatusChange,
  saveDelay = 1500,
}: SimpleEditorProps) {
  const isMobile = useIsBreakpoint()
  const { height } = useWindowSize()
  const [mobileView, setMobileView] = useState<"main" | "highlighter" | "link">(
    "main"
  )
  const [isSearchAndReplaceOpen, setIsSearchAndReplaceOpen] = useState(false)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle")
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const toolbarRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const searchAndReplaceButtonRef = useRef<HTMLButtonElement>(null)
  const editorRef = useRef<ReturnType<typeof useEditor>>(null)

  // Autosave refs (pakai ref agar closure di useEditor tidak pernah basi)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingRef = useRef<{ json: unknown; text: string } | null>(null)
  const isSavingRef = useRef(false)
  const lastSavedRef = useRef<string>("")
  const initializedContentRef = useRef(false)
  const onSaveRef = useRef(onSave)
  const onStatusChangeRef = useRef(onStatusChange)

  useEffect(() => {
    onSaveRef.current = onSave
  }, [onSave])

  useEffect(() => {
    onStatusChangeRef.current = onStatusChange
  }, [onStatusChange])

  // Helper to update status and notify parent
  const updateStatus = useCallback((status: SaveStatus) => {
    setSaveStatus(status)
    onStatusChangeRef.current?.(status)
  }, [])

  // Perform the actual save (loop while pendingRef berubah selama proses simpan)
  const performSave = useCallback(async () => {
    const saveFn = onSaveRef.current
    if (!pendingRef.current || isSavingRef.current || !saveFn) return

    isSavingRef.current = true
    updateStatus("saving")

    try {
      while (pendingRef.current) {
        const snapshot = pendingRef.current
        pendingRef.current = null
        await saveFn(snapshot.json, snapshot.text)
        lastSavedRef.current = JSON.stringify(snapshot.json)
      }
      updateStatus("saved")
      setTimeout(() => updateStatus("idle"), 2000)
    } catch (error) {
      console.error("Save failed:", error)
      updateStatus("error")
    } finally {
      isSavingRef.current = false
    }
  }, [updateStatus])

  const sisipkanNodeGambar = useCallback(
    (url: string, namaAlt: string) => {
      const ed = editorRef.current
      const urlBersih = url.trim()
      if (!ed || !editable || !urlBersih) return

      const nodeBaru = [
        {
          type: "image",
          attrs: {
            src: urlBersih,
            alt: namaAlt,
            title: namaAlt,
            align: "center",
            width: "100%",
          },
        },
        { type: "paragraph" },
      ]

      const berhasil = ed.chain().focus().insertContent(nodeBaru).run()
      if (!berhasil) {
        ed.chain().focus("end").insertContent(nodeBaru).run()
      }

      // Langsung simpan ke database tanpa menunggu delay panjang
      pendingRef.current = { json: ed.getJSON(), text: ed.getText() }
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      void performSave()
    },
    [editable, performSave]
  )

  /**
   * Unggah (kompresi di sisi server) dan sisipkan gambar langsung ke editor.
   */
  const sisipkanFileGambar = useCallback(
    async (files: File[]) => {
      const ed = editorRef.current
      if (!ed || !editable || files.length === 0) return

      setIsUploadingImage(true)
      const daftar = files.slice(0, 3)

      for (const file of daftar) {
        const toastId = toast.loading("Mengompres & mengunggah gambar...")
        try {
          const url = await handleImageUpload(file)
          const namaAlt =
            (file.name || "gambar").replace(/\.[^/.]+$/, "") || "gambar"

          sisipkanNodeGambar(url, namaAlt)
          toast.success("Gambar berhasil ditambahkan!", { id: toastId })
        } catch (err) {
          toast.error(
            err instanceof Error ? err.message : "Gagal mengunggah gambar",
            { id: toastId }
          )
        }
      }

      setIsUploadingImage(false)
    },
    [editable, sisipkanNodeGambar]
  )

  /**
   * Menangani paste HTML `<img src="...">` (mis. dari Google Images: data:image/* atau https://...).
   */
  const sisipkanGambarDariSumberHtml = useCallback(
    async (srcHtml: string, altHtml: string) => {
      if (!editable) return
      const srcBersih = srcHtml.trim()
      if (!srcBersih) return

      setIsUploadingImage(true)
      const toastId = toast.loading("Mengompres & mengunggah gambar...")
      try {
        let urlFinal: string
        if (srcBersih.startsWith("data:image/")) {
          const resp = await fetch(srcBersih)
          const blob = await resp.blob()
          const ext = (blob.type.split("/")[1] || "png").replace(/[^a-z0-9]/gi, "")
          const file = new File([blob], `tempel-${Date.now()}.${ext}`, {
            type: blob.type || "image/png",
          })
          urlFinal = await handleImageUpload(file)
        } else {
          urlFinal = await handleImageUrlUpload(srcBersih)
        }

        sisipkanNodeGambar(urlFinal, altHtml || "gambar")
        toast.success("Gambar berhasil ditambahkan!", { id: toastId })
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Gagal mengunggah gambar tempelan",
          { id: toastId }
        )
      } finally {
        setIsUploadingImage(false)
      }
    },
    [editable, sisipkanNodeGambar]
  )

  const sisipkanFileGambarRef = useRef(sisipkanFileGambar)
  const sisipkanGambarHtmlRef = useRef(sisipkanGambarDariSumberHtml)
  useEffect(() => {
    sisipkanFileGambarRef.current = sisipkanFileGambar
    sisipkanGambarHtmlRef.current = sisipkanGambarDariSumberHtml
  }, [sisipkanFileGambar, sisipkanGambarDariSumberHtml])

  const editor = useEditor({
    immediatelyRender: false,
    editorProps: {
      attributes: {
        autocomplete: "off",
        autocorrect: "off",
        autocapitalize: "off",
        "aria-label": "Area dokumen utama, mulai mengetik atau tempel gambar.",
        class: "simple-editor",
      },
      handlePaste: (_view, event) => {
        if (!editable) return false
        const files = Array.from(event.clipboardData?.files ?? []).filter((f) =>
          f.type.startsWith("image/")
        )
        const items = Array.from(event.clipboardData?.items ?? [])
        const imageItem = items.find((item) => item.type.startsWith("image/"))
        const file = files[0] ?? imageItem?.getAsFile() ?? null
        if (file) {
          event.preventDefault()
          void sisipkanFileGambarRef.current([file])
          return true
        }

        // Fallback untuk copy-image dari web/Google Images yang hanya menyertakan HTML <img>
        const html = event.clipboardData?.getData("text/html") ?? ""
        if (html && /<img\b/i.test(html)) {
          const doc = new DOMParser().parseFromString(html, "text/html")
          const img = doc.querySelector("img")
          const teksLain = (doc.body.textContent ?? "").trim()
          if (img && teksLain.length === 0) {
            const srcHtml = (img.getAttribute("src") ?? "").trim()
            const altHtml = (img.getAttribute("alt") ?? "").trim()
            event.preventDefault()
            if (
              srcHtml.startsWith("data:image/") ||
              srcHtml.startsWith("https://") ||
              srcHtml.startsWith("http://")
            ) {
              void sisipkanGambarHtmlRef.current(srcHtml, altHtml)
            } else {
              toast.error("Sumber gambar tempelan kosong atau tidak didukung.")
            }
            return true
          }
        }

        return false
      },
      handleDrop: (_view, event, _slice, moved) => {
        if (!editable || moved) return false
        const files = Array.from(event.dataTransfer?.files ?? []).filter((f) =>
          f.type.startsWith("image/")
        )
        if (files.length === 0) return false

        event.preventDefault()
        void sisipkanFileGambarRef.current(files)
        return true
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
      HorizontalRule,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Highlight.configure({ multicolor: true }),
      ImageAlignExtension,
      Typography,
      Superscript,
      Subscript,
      Selection,
      FindAndReplace.configure({
        searchDebounceMs: 500,
        injectCSS: false,
      }),
      ImageUploadNode.configure({
        accept: "image/*",
        maxSize: MAX_FILE_SIZE,
        limit: 3,
        upload: handleImageUpload,
        onError: (error) => toast.error(error.message || "Gagal mengunggah gambar"),
      }),
    ],
    content: content || { type: "doc", content: [] },
    editable,
    onUpdate: ({ editor }) => {
      if (!editable || !onSaveRef.current) return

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

      updateStatus("saving")

      // Set timeout for debounce
      timeoutRef.current = setTimeout(() => {
        void performSave()
      }, saveDelay)
    },
  })

  const rect = useCursorVisibility({
    editor,
    overlayHeight: 46,
  })

  // Flush pending changes on unmount (agar gambar/teks yang baru diunggah tidak hilang saat klik Kembali)
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
      if (pendingRef.current && onSaveRef.current) {
        const { json, text } = pendingRef.current
        pendingRef.current = null
        void onSaveRef.current(json, text)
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
      if (pendingRef.current && editable) {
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

  const effectiveMobileView = isMobile ? mobileView : "main"

  const openSearchAndReplace = useCallback(() => {
    setMobileView("main")
    setIsSearchAndReplaceOpen(true)
  }, [])

  const closeSearchAndReplace = useCallback(() => {
    setIsSearchAndReplaceOpen(false)
    searchAndReplaceButtonRef.current?.focus()
  }, [])

  const toggleSearchAndReplace = useCallback(() => {
    if (isSearchAndReplaceOpen) {
      closeSearchAndReplace()
      return
    }

    openSearchAndReplace()
  }, [closeSearchAndReplace, isSearchAndReplaceOpen, openSearchAndReplace])

  // Simpan referensi editor terbaru agar callback async (paste/drop/upload) selalu aman
  useEffect(() => {
    editorRef.current = editor
  }, [editor])

  // Update editable state
  useEffect(() => {
    if (editor) {
      editor.setEditable(editable)
    }
  }, [editor, editable])

  // Inisialisasi konten awal satu kali (tidak menimpa perubahan saat pengguna sedang mengedit)
  useEffect(() => {
    if (editor && content && !initializedContentRef.current) {
      initializedContentRef.current = true
      editor.commands.setContent(content)
      lastSavedRef.current = JSON.stringify(content)
    }
  }, [editor, content])

  return (
    <div className="simple-editor-wrapper">
      <EditorContext.Provider value={{ editor }}>
        {editable && (
          <div className="simple-editor-toolbar-sticky">
            <Toolbar
              ref={toolbarRef}
              style={{
                ...(isMobile
                  ? {
                      bottom: `calc(100% - ${height - rect.y}px)`,
                    }
                  : {}),
              }}
            >
              {effectiveMobileView === "main" ? (
                <MainToolbarContent
                  onHighlighterClick={() => setMobileView("highlighter")}
                  onLinkClick={() => setMobileView("link")}
                  onSearchAndReplaceClick={toggleSearchAndReplace}
                  onPickImageClick={() => fileInputRef.current?.click()}
                  isUploadingImage={isUploadingImage}
                  isSearchAndReplaceOpen={isSearchAndReplaceOpen}
                  searchAndReplaceButtonRef={searchAndReplaceButtonRef}
                  isMobile={isMobile}
                />
              ) : (
                <MobileToolbarContent
                  type={effectiveMobileView}
                  onBack={() => setMobileView("main")}
                />
              )}
            </Toolbar>
          </div>
        )}

        <SearchAndReplace
          className="simple-editor-search-and-replace"
          open={isSearchAndReplaceOpen}
          onOpen={openSearchAndReplace}
          onClose={closeSearchAndReplace}
          scrollIntoViewOptions={SEARCH_AND_REPLACE_SCROLL_OPTIONS}
        />

        <div className="simple-editor-canvas">
          <EditorContent
            editor={editor}
            role="presentation"
            className="simple-editor-content"
          />
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            const list = Array.from(e.target.files ?? [])
            e.target.value = ""
            if (list.length > 0) {
              void sisipkanFileGambar(list)
            }
          }}
        />

        {/* Save status bar */}
        {editable && (
          <div className="flex items-center justify-between border-t bg-card/80 px-4 py-2 text-xs text-muted-foreground rounded-b-xl">
            <span>
              {(editor?.getText() ?? "").trim().length} karakter • Klik kanan
              pada gambar untuk sejajarkan, crop, atau ganti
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

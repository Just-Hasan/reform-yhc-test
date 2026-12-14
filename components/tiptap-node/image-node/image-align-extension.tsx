"use client";

/**
 * Custom Tiptap Image Extension dengan dukungan:
 * - Penjajaran gambar (kiri / tengah / kanan) tersimpan pada dokumen JSON
 * - Pengaturan ukuran (50% / 75% / 100%)
 * - Menu Klik Kanan (Context Menu) + Quick Floating Bar saat gambar dipilih:
 *   Sejajarkan Kiri/Tengah/Kanan, Potong (Crop), Ganti Gambar (Replace), dan Hapus.
 */

import { useEffect, useRef, useState } from "react";
import { Image } from "@tiptap/extension-image";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Crop,
  ImagePlus,
  Loader2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { handleImageUpload } from "@/lib/tiptap-utils";
import { CropGambarDialog } from "./crop-gambar-dialog";

type ImageAlign = "left" | "center" | "right";
type ImageWidth = "50%" | "75%" | "100%";

function InteractiveImageNodeView({
  node,
  updateAttributes,
  deleteNode,
  selected,
  editor,
}: NodeViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [sedangGanti, setSedangGanti] = useState(false);
  const [gagalMuatSrc, setGagalMuatSrc] = useState<string | null>(null);

  const rawSrc = typeof node.attrs.src === "string" ? node.attrs.src.trim() : "";
  const src = rawSrc.length > 0 ? rawSrc : null;
  const gagalMuat = Boolean(src && gagalMuatSrc === src);
  const alt = (node.attrs.alt as string) || "";
  const align = (node.attrs.align as ImageAlign) || "center";
  const width = (node.attrs.width as ImageWidth) || "100%";
  const isEditable = editor.isEditable;

  // Tutup context menu saat klik di luar atau tekan Escape
  useEffect(() => {
    if (!menuPos) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuPos(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuPos(null);
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuPos]);

  const handleContextMenu = (e: React.MouseEvent) => {
    if (!isEditable) return;
    e.preventDefault();
    e.stopPropagation();
    const x = Math.min(e.clientX, window.innerWidth - 220);
    const y = Math.min(e.clientY, window.innerHeight - 280);
    setMenuPos({ x: Math.max(8, x), y: Math.max(8, y) });
  };

  const setAlign = (nextAlign: ImageAlign) => {
    updateAttributes({ align: nextAlign });
    setMenuPos(null);
  };

  const setWidth = (nextWidth: ImageWidth) => {
    updateAttributes({ width: nextWidth });
    setMenuPos(null);
  };

  const handleFileReplace = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setSedangGanti(true);
    try {
      const urlBaru = (await handleImageUpload(file)).trim();
      if (!urlBaru) {
        throw new Error("Server tidak mengembalikan URL gambar.");
      }
      updateAttributes({ src: urlBaru, alt: file.name });
      toast.success("Gambar berhasil diganti.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengganti gambar."
      );
    } finally {
      setSedangGanti(false);
    }
  };

  const justifyClass =
    align === "left"
      ? "justify-start"
      : align === "right"
        ? "justify-end"
        : "justify-center";

  return (
    <NodeViewWrapper
      className={`my-4 flex w-full ${justifyClass}`}
      data-align={align}
    >
      <div
        className="group relative inline-block max-w-full"
        style={{ width }}
        onContextMenu={handleContextMenu}
      >
        {src && !gagalMuat ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={src}
            alt={alt}
            onError={() => setGagalMuatSrc(src)}
            className={`block h-auto w-full max-w-full rounded-lg transition-all ${
              selected && isEditable
                ? "ring-2 ring-primary ring-offset-2 ring-offset-background"
                : "ring-1 ring-border/60"
            } ${sedangGanti ? "opacity-50" : ""}`}
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/40 px-6 py-8 text-center text-xs text-muted-foreground">
            <span>
              {gagalMuat
                ? "Gambar gagal dimuat dari server storage. Pastikan bucket gambar-todo berstatus publik."
                : "Gambar belum memiliki sumber (URL kosong)."}
            </span>
            {isEditable && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  {gagalMuat ? "Ganti Gambar" : "Unggah Gambar"}
                </button>
                <button
                  type="button"
                  onClick={() => deleteNode()}
                  className="rounded-md border px-3 py-1.5 text-xs text-destructive hover:bg-destructive/10"
                >
                  Hapus
                </button>
              </div>
            )}
          </div>
        )}

        {sedangGanti && (
          <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-background/50">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        )}

        {/* Quick Toolbar mengambang saat gambar diklik/dipilih */}
        {selected && isEditable && (
          <div
            contentEditable={false}
            className="absolute -top-10 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md"
          >
            <button
              type="button"
              onClick={() => setAlign("left")}
              className={`rounded p-1.5 hover:bg-muted ${align === "left" ? "bg-primary/15 text-primary" : ""}`}
              title="Sejajarkan Kiri"
            >
              <AlignLeft className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setAlign("center")}
              className={`rounded p-1.5 hover:bg-muted ${align === "center" ? "bg-primary/15 text-primary" : ""}`}
              title="Sejajarkan Tengah"
            >
              <AlignCenter className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setAlign("right")}
              className={`rounded p-1.5 hover:bg-muted ${align === "right" ? "bg-primary/15 text-primary" : ""}`}
              title="Sejajarkan Kanan"
            >
              <AlignRight className="size-3.5" />
            </button>
            <div className="mx-1 h-4 w-px bg-border" />
            <button
              type="button"
              onClick={() => setCropOpen(true)}
              className="rounded p-1.5 hover:bg-muted"
              title="Potong Gambar (Crop)"
            >
              <Crop className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded p-1.5 hover:bg-muted"
              title="Ganti Gambar (Replace)"
            >
              <ImagePlus className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => deleteNode()}
              className="rounded p-1.5 text-destructive hover:bg-destructive/10"
              title="Hapus Gambar"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        )}

        {/* Menu Klik Kanan (Context Menu) */}
        {menuPos && isEditable && (
          <div
            ref={menuRef}
            contentEditable={false}
            style={{ position: "fixed", left: menuPos.x, top: menuPos.y }}
            className="z-50 w-52 rounded-lg border bg-popover p-1.5 text-xs text-popover-foreground shadow-lg"
          >
            <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Perataan Gambar
            </p>
            <button
              type="button"
              onClick={() => setAlign("left")}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted ${align === "left" ? "bg-primary/10 font-medium text-primary" : ""}`}
            >
              <AlignLeft className="size-3.5" />
              Sejajarkan Kiri
            </button>
            <button
              type="button"
              onClick={() => setAlign("center")}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted ${align === "center" ? "bg-primary/10 font-medium text-primary" : ""}`}
            >
              <AlignCenter className="size-3.5" />
              Sejajarkan Tengah
            </button>
            <button
              type="button"
              onClick={() => setAlign("right")}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted ${align === "right" ? "bg-primary/10 font-medium text-primary" : ""}`}
            >
              <AlignRight className="size-3.5" />
              Sejajarkan Kanan
            </button>

            <div className="my-1 h-px bg-border" />
            <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Lebar Gambar
            </p>
            <div className="grid grid-cols-3 gap-1 px-1 pb-1">
              {(["50%", "75%", "100%"] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWidth(w)}
                  className={`rounded border py-1 text-center text-[11px] hover:bg-muted ${width === w ? "border-primary bg-primary/10 font-semibold text-primary" : ""}`}
                >
                  {w}
                </button>
              ))}
            </div>

            <div className="my-1 h-px bg-border" />
            <button
              type="button"
              onClick={() => {
                setMenuPos(null);
                setCropOpen(true);
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted"
            >
              <Crop className="size-3.5" />
              Potong Gambar (Crop)
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuPos(null);
                fileInputRef.current?.click();
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted"
            >
              <ImagePlus className="size-3.5" />
              Ganti Gambar (Replace)
            </button>
            <div className="my-1 h-px bg-border" />
            <button
              type="button"
              onClick={() => {
                setMenuPos(null);
                deleteNode();
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-3.5" />
              Hapus Gambar
            </button>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileReplace}
        />

        {src && (
          <CropGambarDialog
            open={cropOpen}
            onOpenChange={setCropOpen}
            imageSrc={src}
            onCropped={(urlBaru) => updateAttributes({ src: urlBaru })}
          />
        )}
      </div>
    </NodeViewWrapper>
  );
}

export const ImageAlignExtension = Image.extend({
  parseHTML() {
    return [
      {
        tag: 'img[src]:not([src^="data:"])',
        getAttrs: (el) => {
          if (typeof el === "string") return false;
          const src = (el.getAttribute("src") ?? "").trim();
          return src.length > 0 ? {} : false;
        },
      },
    ];
  },
  addAttributes() {
    return {
      ...this.parent?.(),
      align: {
        default: "center",
        parseHTML: (el) => el.getAttribute("data-align") || "center",
        renderHTML: (attrs) => ({ "data-align": attrs.align || "center" }),
      },
      width: {
        default: "100%",
        parseHTML: (el) => el.getAttribute("data-width") || "100%",
        renderHTML: (attrs) => ({ "data-width": attrs.width || "100%" }),
      },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(InteractiveImageNodeView);
  },
});

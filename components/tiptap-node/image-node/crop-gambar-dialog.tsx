"use client";

/**
 * Dialog Crop Gambar interaktif berbasis HTML5 Canvas.
 * Mendukung drag kotak crop langsung pada gambar, preset rasio (Bebas / 16:9 / 4:3 / 1:1),
 * dan langsung mengunggah hasil crop ke bucket `gambar-todo`.
 */

import { useRef, useState } from "react";
import { Crop, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { handleImageUpload } from "@/lib/tiptap-utils";

interface CropBox {
  x: number; // persentase 0..100
  y: number;
  w: number;
  h: number;
}

interface CropGambarDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  imageSrc: string;
  onCropped: (newUrl: string) => void;
}

const DEFAULT_CROP: CropBox = { x: 10, y: 10, w: 80, h: 80 };

export function CropGambarDialog({
  open,
  onOpenChange,
  imageSrc,
  onCropped,
}: CropGambarDialogProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const [crop, setCrop] = useState<CropBox>(DEFAULT_CROP);
  const [sedangUpload, setSedangUpload] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(
    null
  );

  const handleOpenChange = (buka: boolean) => {
    if (buka) {
      setCrop(DEFAULT_CROP);
    }
    onOpenChange(buka);
  };

  const terapkanPreset = (rasio: "bebas" | "16:9" | "4:3" | "1:1") => {
    const img = imgRef.current;
    if (rasio === "bebas" || !img || !img.naturalWidth || !img.naturalHeight) {
      setCrop(DEFAULT_CROP);
      return;
    }

    const imgRatio = img.naturalWidth / img.naturalHeight;
    const targetRatio =
      rasio === "16:9" ? 16 / 9 : rasio === "4:3" ? 4 / 3 : 1;

    let w = 80;
    let h = (w * imgRatio) / targetRatio;
    if (h > 85) {
      h = 85;
      w = (h * targetRatio) / imgRatio;
    }

    setCrop({
      x: Math.max(0, (100 - w) / 2),
      y: Math.max(0, (100 - h) / 2),
      w: Math.min(100, w),
      h: Math.min(100, h),
    });
  };

  const hitungPosisiPersen = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    const pos = hitungPosisiPersen(e.clientX, e.clientY);
    if (!pos) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragStart(pos);
    setCrop({ x: pos.x, y: pos.y, w: 1, h: 1 });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragStart) return;
    const pos = hitungPosisiPersen(e.clientX, e.clientY);
    if (!pos) return;
    const x = Math.min(dragStart.x, pos.x);
    const y = Math.min(dragStart.y, pos.y);
    const w = Math.max(5, Math.abs(pos.x - dragStart.x));
    const h = Math.max(5, Math.abs(pos.y - dragStart.y));
    setCrop({
      x,
      y,
      w: Math.min(100 - x, w),
      h: Math.min(100 - y, h),
    });
  };

  const handlePointerUp = () => {
    setDragStart(null);
  };

  const handleTerapkanCrop = async () => {
    const img = imgRef.current;
    if (!img || !img.naturalWidth || !img.naturalHeight) {
      toast.error("Gambar belum selesai dimuat.");
      return;
    }

    setSedangUpload(true);
    try {
      const sx = Math.round((crop.x / 100) * img.naturalWidth);
      const sy = Math.round((crop.y / 100) * img.naturalHeight);
      const sw = Math.max(10, Math.round((crop.w / 100) * img.naturalWidth));
      const sh = Math.max(10, Math.round((crop.h / 100) * img.naturalHeight));

      const canvas = document.createElement("canvas");
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas tidak didukung browser.");

      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Gagal memproses gambar crop."))),
          "image/webp",
          0.9
        );
      });

      const file = new File([blob], `crop-${Date.now()}.webp`, {
        type: "image/webp",
      });
      const urlBaru = await handleImageUpload(file);
      onCropped(urlBaru);
      onOpenChange(false);
      toast.success("Gambar berhasil dipotong dan disimpan.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal memotong gambar (pastikan gambar mendukung CORS)."
      );
    } finally {
      setSedangUpload(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Crop className="size-4 text-primary" />
            Potong Gambar (Crop)
          </DialogTitle>
          <DialogDescription>
            Tarik kursor langsung di atas gambar untuk memilih area potong, atau
            gunakan preset rasio di bawah.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {/* Preset Rasio */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(["bebas", "16:9", "4:3", "1:1"] as const).map((r) => (
              <Button
                key={r}
                type="button"
                variant="outline"
                size="xs"
                onClick={() => terapkanPreset(r)}
              >
                {r === "bebas" ? "Bebas" : r}
              </Button>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => setCrop(DEFAULT_CROP)}
            >
              <RotateCcw className="mr-1 size-3" />
              Reset
            </Button>
          </div>

          {/* Area Gambar Interaktif */}
          <div className="flex justify-center rounded-lg border bg-muted/40 p-2">
            <div
              ref={containerRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="relative inline-block max-h-[380px] cursor-crosshair select-none overflow-hidden rounded"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={imageSrc}
                alt="Pratinjau crop"
                crossOrigin="anonymous"
                draggable={false}
                className="block max-h-[380px] w-auto object-contain"
              />
              {/* Overlay gelap di luar area crop */}
              <div className="pointer-events-none absolute inset-0 bg-black/45" />
              {/* Kotak area crop terang */}
              <div
                style={{
                  left: `${crop.x}%`,
                  top: `${crop.y}%`,
                  width: `${crop.w}%`,
                  height: `${crop.h}%`,
                }}
                className="pointer-events-none absolute border-2 border-white bg-white/10 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
              />
            </div>
          </div>

          <p className="text-[11px] text-muted-foreground">
            Area terpilih: {Math.round(crop.w)}% × {Math.round(crop.h)}%
          </p>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={sedangUpload}
          >
            Batal
          </Button>
          <Button
            type="button"
            onClick={handleTerapkanCrop}
            disabled={sedangUpload}
          >
            {sedangUpload ? (
              <>
                <Loader2 className="mr-1.5 size-4 animate-spin" />
                Memproses...
              </>
            ) : (
              <>
                <Crop className="mr-1.5 size-4" />
                Terapkan &amp; Simpan
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

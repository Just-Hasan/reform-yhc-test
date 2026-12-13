"use client";

/**
 * Dialog untuk CRUD Kategori
 * Fitur: Tambah, Edit, Hapus kategori
 *
 * Catatan struktur:
 * - FormDialog & DeleteDialog di-export dan dirender OLEH PARENT di luar
 *   DropdownMenuContent (lihat kategori-actions.tsx).
 * - Isi form ada di KategoriForm. Komponen ini ikut ter-unmount saat dialog
 *   tertutup, jadi state awal selalu diambil ulang dari props tanpa useEffect.
 */

import { useState, useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { ColorPicker } from "@/components/shared/forms/color-picker";
import { toast } from "sonner";
import { tambahKategori, updateKategori, hapusKategori } from "@/lib/actions/kategori";
import type { Kategori } from "@/lib/schemas/kategori";
import { Plus, Tag } from "lucide-react";

const WARNA_DEFAULT = "#6366f1";

/** Pilih teks hitam/putih sesuai terang-gelapnya warna latar. */
function warnaTeksKontras(hex: string): string {
  let h = hex.replace("#", "");
  if (h.length === 3) {
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (h.length !== 6) return "#ffffff";

  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return "#ffffff";

  const luminans = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminans > 0.6 ? "#111827" : "#ffffff";
}

// ============================================
// Form (isi dialog Tambah & Edit)
// ============================================

interface KategoriFormProps {
  kategori?: Kategori;
  isEdit: boolean;
  onCancel: () => void;
  onSuccess: () => void;
}

function KategoriForm({ kategori, isEdit, onCancel, onSuccess }: KategoriFormProps) {
  const namaId = useId();
  const descId = useId();
  const warnaLabelId = useId();

  // Nilai awal langsung dari props. Komponen ini di-mount ulang setiap dialog dibuka.
  const [nama, setNama] = useState(kategori?.nama ?? "");
  const [deskripsi, setDeskripsi] = useState(kategori?.deskripsi ?? "");
  const [color, setColor] = useState(kategori?.color ?? WARNA_DEFAULT);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nama.trim()) {
      setError("Nama kategori tidak boleh kosong");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const input = {
        nama: nama.trim(),
        deskripsi: deskripsi.trim() || null,
        color,
      };

      const hasil =
        isEdit && kategori
          ? await updateKategori(kategori.id, input)
          : await tambahKategori(input);

      if (hasil.berhasil) {
        toast.success(hasil.pesan ?? "Berhasil!");
        onSuccess();
      } else {
        // Error tampil inline di dalam form, tidak perlu toast ganda
        setError(hasil.galat);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="p-3 text-sm text-destructive bg-destructive/10 rounded-md"
        >
          {error}
        </div>
      )}

      {/* Nama */}
      <div className="space-y-2">
        <label htmlFor={namaId} className="text-sm font-medium">
          Nama Kategori
        </label>
        <Input
          id={namaId}
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          placeholder="Contoh: Administrasi"
          className="w-full"
          autoComplete="off"
        />
      </div>

      {/* Deskripsi */}
      <div className="space-y-2">
        <label htmlFor={descId} className="text-sm font-medium">
          Deskripsi
        </label>
        <Textarea
          id={descId}
          value={deskripsi}
          onChange={(e) => setDeskripsi(e.target.value)}
          placeholder="Deskripsi singkat kategori..."
          rows={3}
          className="w-full"
        />
      </div>

      {/* Warna */}
      <div className="space-y-2">
        <span id={warnaLabelId} className="text-sm font-medium block">
          Warna
        </span>
        <ColorPicker value={color} onChange={setColor} />
      </div>

      {/* Preview */}
      <div className="space-y-2">
        <span className="text-sm font-medium block">Preview</span>
        <div
          className="h-10 rounded-md px-3 flex items-center text-sm font-medium"
          style={{ backgroundColor: color, color: warnaTeksKontras(color) }}
        >
          {nama || "Nama Kategori"}
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={loading || !nama.trim()}>
          {loading ? "Menyimpan..." : isEdit ? "Simpan" : "Tambah"}
        </Button>
      </DialogFooter>
    </form>
  );
}

// ============================================
// Form Dialog (Tambah & Edit)
// ============================================

interface FormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kategori?: Kategori;
  mode: "tambah" | "edit";
  onSuccess?: () => void;
}

export function FormDialog({
  open,
  onOpenChange,
  kategori,
  mode,
  onSuccess,
}: FormDialogProps) {
  const isEdit = mode === "edit";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Kategori" : "Tambah Kategori Baru"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Ubah detail kategori di bawah ini."
              : "Buat kategori baru untuk mengelompokkan pekerjaan."}
          </DialogDescription>
        </DialogHeader>

        <KategoriForm
          // key memastikan form dibuat ulang bila kategori yang diedit berganti
          key={kategori?.id ?? "baru"}
          kategori={kategori}
          isEdit={isEdit}
          onCancel={() => onOpenChange(false)}
          onSuccess={() => {
            onOpenChange(false);
            onSuccess?.();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

// ============================================
// Delete Dialog
// ============================================

interface DeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kategori?: Kategori;
  onSuccess?: () => void;
}

export function DeleteDialog({
  open,
  onOpenChange,
  kategori,
  onSuccess,
}: DeleteDialogProps) {
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    if (!kategori) return;
    setLoading(true);

    try {
      const hasil = await hapusKategori(kategori.id);

      if (hasil.berhasil) {
        toast.success(hasil.pesan ?? "Berhasil dihapus!");
        onOpenChange(false);
        onSuccess?.();
      } else {
        toast.error(hasil.galat);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      // Jangan bisa ditutup saat proses hapus sedang berjalan
      onOpenChange={(nextOpen) => {
        if (!loading) onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Hapus Kategori</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus kategori &quot;{kategori?.nama}&quot;?
            Tindakan ini tidak dapat dibatalkan.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Batal
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={loading}>
            {loading ? "Menghapus..." : "Hapus"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ============================================
// Trigger: Tambah
// ============================================

interface DialogKategoriTambahProps {
  onSuccess?: () => void;
}

export function DialogKategoriTambah({ onSuccess }: DialogKategoriTambahProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="mr-1 size-4" />
        Tambah Kategori
      </Button>
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        mode="tambah"
        onSuccess={onSuccess}
      />
    </>
  );
}

// Export Icon for use in other components
export { Tag as KategoriIcon };
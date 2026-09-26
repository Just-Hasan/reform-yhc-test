"use client";

/**
 * Dialog untuk CRUD Kategori
 * Fitur: Tambah, Edit, Hapus kategori
 */

import { useState, useEffect, useId } from "react";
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
import { ColorPicker } from "@/components/ui/color-picker";
import { toast } from "sonner";
import { tambahKategori, updateKategori, hapusKategori } from "@/lib/actions/kategori";
import type { Kategori } from "@/lib/schemas/kategori";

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

function FormDialog({
  open,
  onOpenChange,
  kategori,
  mode,
  onSuccess,
}: FormDialogProps) {
  // Generate unique IDs for form fields
  const namaId = useId();
  const descId = useId();

  // Form state
  const [nama, setNama] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [color, setColor] = useState("#6366f1");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEdit = mode === "edit";

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      // Small delay to ensure dialog is mounted
      const timer = setTimeout(() => {
        if (isEdit && kategori) {
          setNama(kategori.nama ?? "");
          setDeskripsi(kategori.deskripsi ?? "");
          setColor(kategori.color ?? "#6366f1");
        } else {
          setNama("");
          setDeskripsi("");
          setColor("#6366f1");
        }
        setError(null);
      }, 0);

      return () => clearTimeout(timer);
    }
  }, [open, isEdit, kategori]);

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

      let hasil;

      if (isEdit && kategori) {
        hasil = await updateKategori(kategori.id, input);
      } else {
        hasil = await tambahKategori(input);
      }

      if (hasil.berhasil) {
        toast.success(hasil.pesan ?? "Berhasil!");
        onOpenChange(false);
        onSuccess?.();
      } else {
        setError(hasil.galat);
        toast.error(hasil.galat);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Terjadi kesalahan";
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleNamaChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNama(e.target.value);
  };

  const handleDeskripsiChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setDeskripsi(e.target.value);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit Kategori" : "Tambah Kategori Baru"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Ubah detail kategori di bawah ini."
              : "Buat kategori baru untuk mengelompokkan pekerjaan."}
          </DialogDescription>
        </DialogHeader>

        <form id="kategori-form" onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-md">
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
              onChange={handleNamaChange}
              placeholder="Contoh: Administrasi"
              className="w-full"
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
              onChange={handleDeskripsiChange}
              placeholder="Deskripsi singkat kategori..."
              rows={3}
              className="w-full"
            />
          </div>

          {/* Color */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Warna</label>
            <ColorPicker value={color} onChange={setColor} />
          </div>

          {/* Preview */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Preview</label>
            <div
              className="h-10 rounded-md px-3 flex items-center text-sm font-medium text-white"
              style={{ backgroundColor: color }}
            >
              {nama || "Nama Kategori"}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={loading || !nama.trim()}>
              {loading ? "Menyimpan..." : isEdit ? "Simpan" : "Tambah"}
            </Button>
          </DialogFooter>
        </form>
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

function DeleteDialog({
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
      const errorMessage = err instanceof Error ? err.message : "Terjadi kesalahan";
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Hapus Kategori</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus kategori &quot;{kategori?.nama}&quot;? Tindakan
            ini tidak dapat dibatalkan.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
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
// Trigger Components
// ============================================

import { Plus, Pencil, Trash2, Tag } from "lucide-react";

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

interface DialogKategoriEditProps {
  kategori: Kategori;
  onSuccess?: () => void;
}

export function DialogKategoriEdit({ kategori, onSuccess }: DialogKategoriEditProps) {
  const [open, setOpen] = useState(false);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setOpen(true);
  };

  return (
    <>
      <div
        onClick={handleClick}
        className="relative flex cursor-pointer select-none items-center rounded-md px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground"
        role="menuitem"
        tabIndex={-1}
      >
        <Pencil className="mr-2 size-4" />
        Edit
      </div>
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        kategori={kategori}
        mode="edit"
        onSuccess={onSuccess}
      />
    </>
  );
}

interface DialogKategoriHapusProps {
  kategori: Kategori;
  onSuccess?: () => void;
}

export function DialogKategoriHapus({ kategori, onSuccess }: DialogKategoriHapusProps) {
  const [open, setOpen] = useState(false);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setOpen(true);
  };

  return (
    <>
      <div
        onClick={handleClick}
        className="relative flex cursor-pointer select-none items-center rounded-md px-2 py-1.5 text-sm outline-none transition-colors text-destructive hover:bg-destructive/10 hover:text-destructive"
        role="menuitem"
        tabIndex={-1}
      >
        <Trash2 className="mr-2 size-4" />
        Hapus
      </div>
      <DeleteDialog
        open={open}
        onOpenChange={setOpen}
        kategori={kategori}
        onSuccess={onSuccess}
      />
    </>
  );
}

// Export Icon for use in other components
export { Tag as KategoriIcon };

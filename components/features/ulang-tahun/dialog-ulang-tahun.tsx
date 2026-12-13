"use client";

/**
 * Dialog untuk CRUD Ulang Tahun Karyawan
 */

import { useState, useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { tambahUlangTahun, updateUlangTahun, hapusUlangTahun } from "@/lib/actions/ulang-tahun";
import type { UlangTahun } from "@/lib/schemas/ulang-tahun";
import { Plus, Cake, Pencil, Trash2 } from "lucide-react";

// ============================================
// Form (isi dialog Tambah & Edit)
// ============================================

interface UlangTahunFormProps {
  ulangTahun?: UlangTahun;
  isEdit: boolean;
  onCancel: () => void;
  onSuccess: () => void;
}

function UlangTahunForm({ ulangTahun, isEdit, onCancel, onSuccess }: UlangTahunFormProps) {
  const namaId = useId();
  const jabatanId = useId();
  const unitId = useId();
  const tanggalId = useId();

  // Nilai awal langsung dari props
  const [nama, setNama] = useState(ulangTahun?.nama_karyawan ?? "");
  const [jabatan, setJabatan] = useState(ulangTahun?.jabatan ?? "");
  const [unit, setUnit] = useState(ulangTahun?.unit ?? "");
  const [tanggal, setTanggal] = useState(
    ulangTahun?.tanggal_lahir
      ? new Date(ulangTahun.tanggal_lahir).toISOString().split("T")[0]
      : ""
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nama.trim()) {
      setError("Nama karyawan tidak boleh kosong");
      return;
    }

    if (!tanggal) {
      setError("Tanggal lahir tidak boleh kosong");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const input = {
        nama_karyawan: nama.trim(),
        jabatan: jabatan.trim() || null,
        unit: unit.trim() || null,
        tanggal_lahir: tanggal,
      };

      const hasil =
        isEdit && ulangTahun
          ? await updateUlangTahun(ulangTahun.id, input)
          : await tambahUlangTahun(input);

      if (hasil.berhasil) {
        toast.success(hasil.pesan ?? "Berhasil!");
        onSuccess();
      } else {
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

      {/* Nama Karyawan */}
      <div className="space-y-2">
        <label htmlFor={namaId} className="text-sm font-medium">
          Nama Karyawan
        </label>
        <Input
          id={namaId}
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          placeholder="Contoh: Ahmad Wijaya"
          className="w-full"
          autoComplete="off"
        />
      </div>

      {/* Jabatan */}
      <div className="space-y-2">
        <label htmlFor={jabatanId} className="text-sm font-medium">
          Jabatan
        </label>
        <Input
          id={jabatanId}
          value={jabatan}
          onChange={(e) => setJabatan(e.target.value)}
          placeholder="Contoh: Staff HRD"
          className="w-full"
          autoComplete="off"
        />
      </div>

      {/* Unit */}
      <div className="space-y-2">
        <label htmlFor={unitId} className="text-sm font-medium">
          Unit
        </label>
        <Input
          id={unitId}
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          placeholder="Contoh: Divisi Keuangan"
          className="w-full"
          autoComplete="off"
        />
      </div>

      {/* Tanggal Lahir */}
      <div className="space-y-2">
        <label htmlFor={tanggalId} className="text-sm font-medium">
          Tanggal Lahir
        </label>
        <Input
          id={tanggalId}
          type="date"
          value={tanggal}
          onChange={(e) => setTanggal(e.target.value)}
          className="w-full"
        />
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={loading || !nama.trim() || !tanggal}>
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
  ulangTahun?: UlangTahun;
  mode: "tambah" | "edit";
  onSuccess?: () => void;
}

export function FormDialog({
  open,
  onOpenChange,
  ulangTahun,
  mode,
  onSuccess,
}: FormDialogProps) {
  const isEdit = mode === "edit";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit Data Ulang Tahun" : "Tambah Data Ulang Tahun Baru"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Ubah data ulang tahun karyawan di bawah ini."
              : "Masukkan data ulang tahun karyawan baru."}
          </DialogDescription>
        </DialogHeader>

        <UlangTahunForm
          key={ulangTahun?.id ?? "baru"}
          ulangTahun={ulangTahun}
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
  ulangTahun?: UlangTahun;
  onSuccess?: () => void;
}

export function DeleteDialog({
  open,
  onOpenChange,
  ulangTahun,
  onSuccess,
}: DeleteDialogProps) {
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    if (!ulangTahun) return;
    setLoading(true);

    try {
      const hasil = await hapusUlangTahun(ulangTahun.id);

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
      onOpenChange={(nextOpen) => {
        if (!loading) onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Hapus Data Ulang Tahun</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus data ulang tahun untuk &quot;{ulangTahun?.nama_karyawan}&quot;?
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

interface DialogTambahProps {
  onSuccess?: () => void;
}

export function DialogTambah({ onSuccess }: DialogTambahProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="mr-1 size-4" />
        Tambah Data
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

// ============================================
// Actions: Edit & Delete (for table rows)
// ============================================

interface UlangTahunActionsProps {
  ulangTahun: UlangTahun;
  onSuccess?: () => void;
}

export function UlangTahunActions({ ulangTahun, onSuccess }: UlangTahunActionsProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [hapusOpen, setHapusOpen] = useState(false);

  return (
    <>
      <div className="flex gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => setEditOpen(true)}
          aria-label={`Edit data ${ulangTahun.nama_karyawan}`}
        >
          <Pencil className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-destructive hover:text-destructive"
          onClick={() => setHapusOpen(true)}
          aria-label={`Hapus data ${ulangTahun.nama_karyawan}`}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>

      <FormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        ulangTahun={ulangTahun}
        mode="edit"
        onSuccess={onSuccess}
      />
      <DeleteDialog
        open={hapusOpen}
        onOpenChange={setHapusOpen}
        ulangTahun={ulangTahun}
        onSuccess={onSuccess}
      />
    </>
  );
}

// Export Icon for use in other components
export { Cake as UlangTahunIcon };

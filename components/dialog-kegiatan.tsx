"use client";

/**
 * Dialog untuk CRUD Kegiatan/Event HC
 */

import { useState, useId, useEffect } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { tambahKegiatan, updateKegiatan, hapusKegiatan } from "@/lib/actions/kegiatan";
import type { Kegiatan, JenisKegiatan } from "@/lib/schemas/kegiatan";
import { Plus, Pencil, Trash2, Calendar, Video, MapPin, ExternalLink } from "lucide-react";

// ============================================
// Form (isi dialog Tambah & Edit)
// ============================================

interface KegiatanFormProps {
  kegiatan?: Kegiatan;
  isEdit: boolean;
  onCancel: () => void;
  onSuccess: () => void;
}

function KegiatanForm({ kegiatan, isEdit, onCancel, onSuccess }: KegiatanFormProps) {
  const namaId = useId();
  const deskripsiId = useId();
  const tanggalId = useId();
  const jamMulaiId = useId();
  const jamSelesaiId = useId();
  const jenisId = useId();
  const lokasiId = useId();
  const linkId = useId();

  const [nama, setNama] = useState(kegiatan?.nama ?? "");
  const [deskripsi, setDeskripsi] = useState(kegiatan?.deskripsi ?? "");
  const [tanggal, setTanggal] = useState(
    kegiatan?.tanggal
      ? new Date(kegiatan.tanggal).toISOString().split("T")[0]
      : ""
  );
  const [jamMulai, setJamMulai] = useState(kegiatan?.jam_mulai ?? "");
  const [jamSelesai, setJamSelesai] = useState(kegiatan?.jam_selesai ?? "");
  const [jenis, setJenis] = useState<JenisKegiatan>(kegiatan?.jenis ?? "offline");
  const [lokasi, setLokasi] = useState(kegiatan?.lokasi ?? "");
  const [linkOnline, setLinkOnline] = useState(kegiatan?.link_online ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Update form when jenis changes
  const handleJenisChange = (value: string | null) => {
    if (!value) return;
    const newJenis = value as JenisKegiatan;
    setJenis(newJenis);
    if (newJenis === "offline") {
      setLinkOnline("");
    } else {
      setLokasi("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nama.trim()) {
      setError("Nama kegiatan tidak boleh kosong");
      return;
    }

    if (!tanggal) {
      setError("Tanggal kegiatan tidak boleh kosong");
      return;
    }

    if (!jamMulai) {
      setError("Jam mulai tidak boleh kosong");
      return;
    }

    if (!jamSelesai) {
      setError("Jam selesai tidak boleh kosong");
      return;
    }

    if (jamMulai >= jamSelesai) {
      setError("Jam selesai harus setelah jam mulai");
      return;
    }

    if (jenis === "offline" && !lokasi.trim()) {
      setError("Lokasi harus diisi untuk kegiatan offline");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const input = {
        nama: nama.trim(),
        deskripsi: deskripsi.trim() || null,
        tanggal,
        jam_mulai: jamMulai,
        jam_selesai: jamSelesai,
        jenis,
        lokasi: jenis === "offline" ? lokasi.trim() : null,
        link_online: jenis === "online" ? (linkOnline.trim() || null) : null,
      };

      const hasil =
        isEdit && kegiatan
          ? await updateKegiatan(kegiatan.id, input)
          : await tambahKegiatan(input);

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

      {/* Nama Kegiatan */}
      <div className="space-y-2">
        <label htmlFor={namaId} className="text-sm font-medium">
          Nama Kegiatan <span className="text-destructive">*</span>
        </label>
        <Input
          id={namaId}
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          placeholder="Contoh: Meeting Tim HC"
          className="w-full"
          autoComplete="off"
        />
      </div>

      {/* Deskripsi */}
      <div className="space-y-2">
        <label htmlFor={deskripsiId} className="text-sm font-medium">
          Deskripsi
        </label>
        <Textarea
          id={deskripsiId}
          value={deskripsi}
          onChange={(e) => setDeskripsi(e.target.value)}
          placeholder="Deskripsi kegiatan..."
          rows={3}
          className="w-full"
        />
      </div>

      {/* Tanggal */}
      <div className="space-y-2">
        <label htmlFor={tanggalId} className="text-sm font-medium">
          Tanggal <span className="text-destructive">*</span>
        </label>
        <Input
          id={tanggalId}
          type="date"
          value={tanggal}
          onChange={(e) => setTanggal(e.target.value)}
          className="w-full"
        />
      </div>

      {/* Jam Mulai & Selesai */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label htmlFor={jamMulaiId} className="text-sm font-medium">
            Jam Mulai <span className="text-destructive">*</span>
          </label>
          <Input
            id={jamMulaiId}
            type="time"
            value={jamMulai}
            onChange={(e) => setJamMulai(e.target.value)}
            className="w-full"
          />
        </div>
        <div className="space-y-2">
          <label htmlFor={jamSelesaiId} className="text-sm font-medium">
            Jam Selesai <span className="text-destructive">*</span>
          </label>
          <Input
            id={jamSelesaiId}
            type="time"
            value={jamSelesai}
            onChange={(e) => setJamSelesai(e.target.value)}
            className="w-full"
          />
        </div>
      </div>

      {/* Jenis */}
      <div className="space-y-2">
        <label htmlFor={jenisId} className="text-sm font-medium">
          Jenis Kegiatan <span className="text-destructive">*</span>
        </label>
        <Select value={jenis} onValueChange={handleJenisChange}>
          <SelectTrigger>
            <SelectValue placeholder="Pilih jenis kegiatan" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="offline">
              <div className="flex items-center gap-2">
                <MapPin className="size-4" />
                <span>Offline (Tatap Muka)</span>
              </div>
            </SelectItem>
            <SelectItem value="online">
              <div className="flex items-center gap-2">
                <Video className="size-4" />
                <span>Online (Daring)</span>
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Lokasi (Offline) */}
      {jenis === "offline" && (
        <div className="space-y-2">
          <label htmlFor={lokasiId} className="text-sm font-medium">
            Lokasi <span className="text-destructive">*</span>
          </label>
          <Input
            id={lokasiId}
            value={lokasi}
            onChange={(e) => setLokasi(e.target.value)}
            placeholder="Contoh: Ruang Meeting Lt. 2"
            className="w-full"
            autoComplete="off"
          />
        </div>
      )}

      {/* Link Online (Online) */}
      {jenis === "online" && (
        <div className="space-y-2">
          <label htmlFor={linkId} className="text-sm font-medium">
            Link Pertemuan
            <span className="text-muted-foreground font-normal ml-1">(opsional)</span>
          </label>
          <Input
            id={linkId}
            type="url"
            value={linkOnline}
            onChange={(e) => setLinkOnline(e.target.value)}
            placeholder="https://zoom.us/j/..."
            className="w-full"
            autoComplete="off"
          />
        </div>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Batal
        </Button>
        <Button
          type="submit"
          disabled={
            loading ||
            !nama.trim() ||
            !tanggal ||
            !jamMulai ||
            !jamSelesai ||
            (jenis === "offline" && !lokasi.trim())
          }
        >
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
  kegiatan?: Kegiatan;
  mode: "tambah" | "edit";
  onSuccess?: () => void;
}

export function FormDialog({
  open,
  onOpenChange,
  kegiatan,
  mode,
  onSuccess,
}: FormDialogProps) {
  const isEdit = mode === "edit";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit Kegiatan" : "Tambah Kegiatan Baru"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Ubah detail kegiatan di bawah ini."
              : "Masukkan detail kegiatan baru."}
          </DialogDescription>
        </DialogHeader>

        <KegiatanForm
          key={kegiatan?.id ?? "baru"}
          kegiatan={kegiatan}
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
  kegiatan?: Kegiatan;
  onSuccess?: () => void;
}

export function DeleteDialog({
  open,
  onOpenChange,
  kegiatan,
  onSuccess,
}: DeleteDialogProps) {
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    if (!kegiatan) return;
    setLoading(true);

    try {
      const hasil = await hapusKegiatan(kegiatan.id);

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
          <DialogTitle>Hapus Kegiatan</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus kegiatan &quot;{kegiatan?.nama}&quot;?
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
        Tambah Kegiatan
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

interface KegiatanActionsProps {
  kegiatan: Kegiatan;
  onSuccess?: () => void;
}

export function KegiatanActions({ kegiatan, onSuccess }: KegiatanActionsProps) {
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
          aria-label={`Edit kegiatan ${kegiatan.nama}`}
        >
          <Pencil className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-destructive hover:text-destructive"
          onClick={() => setHapusOpen(true)}
          aria-label={`Hapus kegiatan ${kegiatan.nama}`}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>

      <FormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        kegiatan={kegiatan}
        mode="edit"
        onSuccess={onSuccess}
      />
      <DeleteDialog
        open={hapusOpen}
        onOpenChange={setHapusOpen}
        kegiatan={kegiatan}
        onSuccess={onSuccess}
      />
    </>
  );
}

// Export Icons
export { Calendar as KegiatanIcon, MapPin, Video, ExternalLink };

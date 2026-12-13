"use client";

/**
 * Komponen dialog untuk mengedit tahap pekerjaan
 * Menggunakan shadcn Dialog
 * Mendukung scoped edits untuk pekerjaan berulang
 */

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Pencil, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { DialogScope, type ScopeOpsi } from "@/components/shared/dialogs/dialog-scope";
import { updateTahap, updateTahapDenganScope } from "@/lib/actions/tahap";

interface TahapItem {
  id: number;
  nama: string;
  status: string;
  tanggal_mulai?: string | null;
  tanggal?: string | null;
  catatan?: string | null;
  alasan?: string | null;
  urutan?: number | null;
}

interface EditTahapDialogProps {
  tahap: TahapItem;
  pekerjaanId: number;
  seriId?: number | null;
  onSuccess?: () => void;
}

/**
 * Field yang dianggap perubahan template (perlu dialog scope)
 */
const TEMPLATE_FIELDS = ["nama", "tanggal", "tanggal_mulai", "urutan"] as const;

export function EditTahapDialog({ tahap, pekerjaanId, seriId, onSuccess }: EditTahapDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [scopeDialogOpen, setScopeDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [nama, setNama] = useState(tahap.nama);
  const [status, setStatus] = useState(tahap.status);
  const [tanggalMulai, setTanggalMulai] = useState(tahap.tanggal_mulai || "");
  const [tanggalSelesai, setTanggalSelesai] = useState(tahap.tanggal || "");
  const [catatan, setCatatan] = useState(tahap.catatan || "");
  const [alasan, setAlasan] = useState(tahap.alasan || "");

  // Pending changes untuk scope
  const [pendingChanges, setPendingChanges] = useState<Partial<TahapItem>>({});

  const statusRequiresAlasan = status === "tertunda" || status === "dibatalkan";
  const isBerulang = !!seriId;

  // Cek apakah ada perubahan template
  function adaPerubahanTemplate(): boolean {
    if (nama !== tahap.nama) return true;
    if (tanggalMulai !== (tahap.tanggal_mulai || "")) return true;
    if (tanggalSelesai !== (tahap.tanggal || "")) return true;
    return false;
  }

  // Cek apakah ada perubahan local-only (status, catatan, alasan)
  function adaPerubahanLocal(): boolean {
    if (status !== tahap.status) return true;
    if (catatan !== (tahap.catatan || "")) return true;
    if (alasan !== (tahap.alasan || "")) return true;
    return false;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    // Validasi
    if (!nama.trim()) {
      setError("Nama tahap tidak boleh kosong");
      return;
    }

    if (statusRequiresAlasan && !alasan.trim()) {
      setError(`Alasan wajib diisi untuk status ${status}`);
      return;
    }

    // Cek apakah ada perubahan template
    const perubahanTemplate = adaPerubahanTemplate();
    const perubahanLocal = adaPerubahanLocal();

    // Jika tidak ada perubahan, skip
    if (!perubahanTemplate && !perubahanLocal) {
      setOpen(false);
      return;
    }

    // Jika pekerjaan berulang dan ada perubahan template, tunjukkan dialog scope
    if (isBerulang && perubahanTemplate) {
      setPendingChanges({
        nama,
        status,
        tanggal_mulai: tanggalMulai || null,
        tanggal: tanggalSelesai || null,
        catatan: catatan || null,
        alasan: alasan || null,
      });
      setScopeDialogOpen(true);
      return;
    }

    // Langsung update jika tidak perlu scope
    await doUpdate("hanya_ini");
  }

  async function doUpdate(scope: ScopeOpsi) {
    setIsLoading(true);
    setScopeDialogOpen(false);

    const updateData = {
      nama,
      status,
      tanggal_mulai: tanggalMulai || null,
      tanggal: tanggalSelesai || null,
      catatan: catatan || null,
      alasan: alasan || null,
    };

    let hasil;
    if (isBerulang && scope !== "semua") {
      // Panggil dengan scope
      hasil = await updateTahapDenganScope(tahap.id, pekerjaanId, updateData, scope, seriId!);
    } else {
      // Update biasa (tanpa scope atau scope "semua")
      hasil = await updateTahap(tahap.id, pekerjaanId, updateData);
    }

    setIsLoading(false);

    if (!hasil.berhasil) {
      setError(hasil.galat);
      return;
    }

    setOpen(false);
    router.refresh();
    onSuccess?.();
  }

  function handleOpenChange(newOpen: boolean) {
    if (newOpen) {
      // Reset form when opening
      setNama(tahap.nama);
      setStatus(tahap.status);
      setTanggalMulai(tahap.tanggal_mulai || "");
      setTanggalSelesai(tahap.tanggal || "");
      setCatatan(tahap.catatan || "");
      setAlasan(tahap.alasan || "");
      setError(null);
      setPendingChanges({});
    }
    setOpen(newOpen);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogTrigger
          render={
            <Button variant="ghost" size="icon" className="size-8">
              <Pencil className="size-4" />
            </Button>
          }
        />
        <DialogContent className="sm:max-w-[500px]">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>Edit Tahap</DialogTitle>
              <DialogDescription>
                Ubah detail tahap pekerjaan. {isBerulang && "Perubahan nama atau tanggal akan affecting kejadian lain."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              {error && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive">
                  {error}
                </div>
              )}

              {/* Nama Tahap */}
              <Field>
                <FieldLabel htmlFor="nama">Nama Tahap</FieldLabel>
                <Input
                  id="nama"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Contoh: Persiapan dokumen"
                />
              </Field>

              {/* Tanggal */}
              <div className="grid grid-cols-2 gap-4">
                <Field>
                  <FieldLabel htmlFor="tanggalMulai">Tanggal Mulai</FieldLabel>
                  <Input
                    id="tanggalMulai"
                    type="date"
                    value={tanggalMulai}
                    onChange={(e) => setTanggalMulai(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="tanggalSelesai">Tanggal Selesai</FieldLabel>
                  <Input
                    id="tanggalSelesai"
                    type="date"
                    value={tanggalSelesai}
                    onChange={(e) => setTanggalSelesai(e.target.value)}
                  />
                </Field>
              </div>

              {/* Status */}
              <Field>
                <FieldLabel htmlFor="status">Status</FieldLabel>
                <Select value={status} onValueChange={(value) => setStatus(value || "belum_mulai")}>
                  <SelectTrigger id="status">
                    <SelectValue placeholder="Pilih status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="belum_mulai">Belum Mulai</SelectItem>
                    <SelectItem value="sedang_jalan">Sedang Jalan</SelectItem>
                    <SelectItem value="tertunda">Tertunda</SelectItem>
                    <SelectItem value="selesai">Selesai</SelectItem>
                    <SelectItem value="dibatalkan">Dibatalkan</SelectItem>
                  </SelectContent>
                </Select>
              </Field>

              {/* Catatan Kendala */}
              <Field>
                <FieldLabel htmlFor="catatan">Catatan / Kendala</FieldLabel>
                <Textarea
                  id="catatan"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Tambahkan catatan atau kendala yang dihadapi..."
                  rows={2}
                />
              </Field>

              {/* Alasan (wajib untuk tertunda/dibatalkan) */}
              {statusRequiresAlasan && (
                <Field data-invalid={!alasan.trim()}>
                  <FieldLabel htmlFor="alasan">
                    <span className="flex items-center gap-1">
                      <AlertTriangle className="size-3" />
                      Alasan {status} *
                    </span>
                  </FieldLabel>
                  <Textarea
                    id="alasan"
                    value={alasan}
                    onChange={(e) => setAlasan(e.target.value)}
                    placeholder={`Jelaskan alasan mengapa tahap ini ${status}...`}
                    rows={2}
                    aria-invalid={!alasan.trim()}
                  />
                  <FieldError>
                    Alasan wajib diisi untuk status {status}
                  </FieldError>
                </Field>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? "Menyimpan..." : "Simpan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Scope untuk Pekerjaan Berulang */}
      {isBerulang && (
        <DialogScope
          open={scopeDialogOpen}
          onOpenChange={setScopeDialogOpen}
          nama={tahap.nama}
          judul="Ubah Tahap Berulang"
          opsi={["hanya_ini", "ini_dan_seterusnya"]}
          peringatan={
            <span className="flex items-start gap-2">
              <AlertTriangle className="size-4 shrink-0 mt-0.5" />
              <span>
                Mengubah nama atau tanggal tahap akan affecting template pengulangan.
                Pilih cakupan perubahan yang diinginkan.
              </span>
            </span>
          }
          onScopeChange={(scope) => doUpdate(scope)}
        />
      )}
    </>
  );
}

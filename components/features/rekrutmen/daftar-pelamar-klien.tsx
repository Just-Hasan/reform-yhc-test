"use client";

/**
 * Daftar pelamar di sisi klien:
 * - Pencarian, filter status & lowongan, pengurutan (semua label Base UI Select rapi)
 * - Bulk actions: Ubah Status Massal (+ opsi kirim email), Unduh CV (.zip), dan Hapus Massal
 */

import { useCallback, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Inbox,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { DialogWhatsappPelamar } from "./dialog-whatsapp-pelamar";
import { KartuPelamar } from "./kartu-pelamar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LABEL_STATUS_LAMARAN } from "@/lib/status";
import {
  hapusBanyakLamaran,
  ubahBanyakStatusLamaran,
} from "@/lib/actions/lamaran-hcm";
import type { BarisLamaran } from "@/lib/supabase/queries/lamaran";

const UKURAN_HALAMAN = 12;

const LABEL_URUT: Record<string, string> = {
  terbaru: "Terbaru",
  terlama: "Terlama",
  nama_asc: "Nama A–Z",
  nama_desc: "Nama Z–A",
};

const STATUS_DEFAULT_EMAIL = new Set([
  "wawancara",
  "ditawarkan",
  "diterima",
  "ditolak",
]);

interface DaftarPelamarKlienProps {
  lamaran: BarisLamaran[];
  daftarLowongan: { id: number; judul: string }[];
}

export function DaftarPelamarKlien({
  lamaran,
  daftarLowongan,
}: DaftarPelamarKlienProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [pencarian, setPencarian] = useState("");
  const [status, setStatus] = useState("semua");
  const [lowonganId, setLowonganId] = useState("semua");
  const [urut, setUrut] = useState("terbaru");
  const [halaman, setHalaman] = useState(1);

  // Selection state
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [sedangUnduhZip, setSedangUnduhZip] = useState(false);

  // Dialog Bulk Status
  const [bulkStatusOpen, setBulkStatusOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState("wawancara");
  const [catatanStatus, setCatatanStatus] = useState("");
  const [kirimEmail, setKirimEmail] = useState(true);

  // Dialog Bulk Hapus
  const [bulkHapusOpen, setBulkHapusOpen] = useState(false);

  // Dialog Bulk WhatsApp
  const [bulkWaOpen, setBulkWaOpen] = useState(false);

  const pelamarTerpilih = useMemo(
    () => lamaran.filter((item) => selectedIds.has(item.id)),
    [lamaran, selectedIds]
  );

  // Peta judul lowongan untuk label SelectValue
  const petaLowongan = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of daftarLowongan) {
      map.set(String(l.id), l.judul);
    }
    return map;
  }, [daftarLowongan]);

  const hasilFilter = useMemo(() => {
    const kata = pencarian.trim().toLowerCase();

    const filtered = lamaran.filter((item) => {
      if (status !== "semua" && item.status !== status) return false;
      if (lowonganId !== "semua" && String(item.lowongan_id) !== lowonganId) {
        return false;
      }
      if (
        kata &&
        !item.nama.toLowerCase().includes(kata) &&
        !item.email.toLowerCase().includes(kata) &&
        !item.judulLowongan.toLowerCase().includes(kata)
      ) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (urut) {
        case "terlama":
          return a.dilamar_di.localeCompare(b.dilamar_di);
        case "nama_asc":
          return a.nama.localeCompare(b.nama, "id");
        case "nama_desc":
          return b.nama.localeCompare(a.nama, "id");
        case "terbaru":
        default:
          return b.dilamar_di.localeCompare(a.dilamar_di);
      }
    });
  }, [lamaran, pencarian, status, lowonganId, urut]);

  const totalHalaman = Math.max(
    1,
    Math.ceil(hasilFilter.length / UKURAN_HALAMAN)
  );
  const halamanAman = Math.min(halaman, totalHalaman);
  const dataHalaman = hasilFilter.slice(
    (halamanAman - 1) * UKURAN_HALAMAN,
    halamanAman * UKURAN_HALAMAN
  );

  const adaFilterAktif =
    pencarian.trim().length > 0 ||
    status !== "semua" ||
    lowonganId !== "semua" ||
    urut !== "terbaru";

  const handleReset = () => {
    setPencarian("");
    setStatus("semua");
    setLowonganId("semua");
    setUrut("terbaru");
    setHalaman(1);
  };

  const toggleSelect = useCallback((id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const semuaHalamanTerpilih =
    dataHalaman.length > 0 &&
    dataHalaman.every((item) => selectedIds.has(item.id));

  const togglePilihHalaman = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (semuaHalamanTerpilih) {
        for (const item of dataHalaman) next.delete(item.id);
      } else {
        for (const item of dataHalaman) next.add(item.id);
      }
      return next;
    });
  };

  const pilihSemuaHasilFilter = () => {
    setSelectedIds(new Set(hasilFilter.map((item) => item.id)));
  };

  // Bulk Unduh CV (.zip)
  const handleUnduhCvMassal = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (ids.length > 50) {
      toast.error("Maksimal 50 CV dapat diunduh sekaligus dalam satu ZIP.");
      return;
    }

    setSedangUnduhZip(true);
    try {
      const res = await fetch("/api/rekrutmen/pelamar/unduh-cv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          galat?: string;
        } | null;
        toast.error(err?.galat ?? "Gagal mengunduh arsip CV.");
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="([^"]+)"/);
      a.href = url;
      a.download = match?.[1] ?? "cv-pelamar.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      toast.success(`${ids.length} CV berhasil dikemas dan diunduh (.zip).`);
    } catch {
      toast.error("Terjadi kesalahan jaringan saat mengunduh CV.");
    } finally {
      setSedangUnduhZip(false);
    }
  };

  // Bulk Ubah Status
  const handleSubmitBulkStatus = () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    startTransition(async () => {
      const res = await ubahBanyakStatusLamaran(ids, targetStatus, {
        kirimEmail,
        catatan: catatanStatus.trim() || null,
      });

      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }

      toast.success(res.pesan ?? "Status pelamar diperbarui.");
      setBulkStatusOpen(false);
      setCatatanStatus("");
      setSelectedIds(new Set());
      router.refresh();
    });
  };

  // Bulk Hapus
  const handleSubmitBulkHapus = () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    startTransition(async () => {
      const res = await hapusBanyakLamaran(ids);

      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }

      toast.success(res.pesan ?? `${ids.length} pelamar dihapus.`);
      setBulkHapusOpen(false);
      setSelectedIds(new Set());
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      {/* Bar Filter & Urutkan */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Cari nama, email, atau posisi..."
            value={pencarian}
            onChange={(event) => {
              setPencarian(event.target.value);
              setHalaman(1);
            }}
            className="px-9"
          />
          {pencarian && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="absolute right-1 top-1/2 size-6 -translate-y-1/2"
              onClick={() => {
                setPencarian("");
                setHalaman(1);
              }}
            >
              <X className="size-3" />
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Filter Status */}
          <Select
            value={status}
            onValueChange={(nilai) => {
              if (!nilai) return;
              setStatus(nilai);
              setHalaman(1);
            }}
          >
            <SelectTrigger className="w-[165px]">
              <SelectValue>
                {(val: string | null) =>
                  !val || val === "semua"
                    ? "Semua Status"
                    : (LABEL_STATUS_LAMARAN[val] ?? val)
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="semua">Semua Status</SelectItem>
              {Object.entries(LABEL_STATUS_LAMARAN).map(([nilai, label]) => (
                <SelectItem key={nilai} value={nilai}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Filter Lowongan */}
          <Select
            value={lowonganId}
            onValueChange={(nilai) => {
              if (!nilai) return;
              setLowonganId(nilai);
              setHalaman(1);
            }}
          >
            <SelectTrigger className="w-[210px]">
              <SelectValue>
                {(val: string | null) =>
                  !val || val === "semua"
                    ? "Semua Lowongan"
                    : (petaLowongan.get(val) ?? `Lowongan #${val}`)
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="semua">Semua Lowongan</SelectItem>
              {daftarLowongan.map((lowongan) => (
                <SelectItem key={lowongan.id} value={String(lowongan.id)}>
                  {lowongan.judul}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Urutkan */}
          <Select
            value={urut}
            onValueChange={(nilai) => {
              if (!nilai) return;
              setUrut(nilai);
              setHalaman(1);
            }}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue>
                {(val: string | null) =>
                  val ? (LABEL_URUT[val] ?? val) : "Terbaru"
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.entries(LABEL_URUT).map(([nilai, label]) => (
                <SelectItem key={nilai} value={nilai}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {adaFilterAktif && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 text-muted-foreground"
              onClick={handleReset}
            >
              <X className="mr-1 size-3.5" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Bulk Action Bar */}
      {hasilFilter.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 select-none">
              <Checkbox
                checked={semuaHalamanTerpilih}
                onCheckedChange={togglePilihHalaman}
                aria-label="Pilih semua pelamar di halaman ini"
              />
              <span className="text-muted-foreground">
                {selectedIds.size > 0
                  ? `${selectedIds.size} pelamar dipilih`
                  : `Pilih halaman ini (${dataHalaman.length})`}
              </span>
            </label>

            {semuaHalamanTerpilih &&
              hasilFilter.length > dataHalaman.length &&
              selectedIds.size < hasilFilter.length && (
                <button
                  type="button"
                  onClick={pilihSemuaHasilFilter}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Pilih semua {hasilFilter.length} hasil filter
                </button>
              )}
          </div>

          {selectedIds.size > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="border-emerald-600/40 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 dark:border-emerald-500/40 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                onClick={() => setBulkWaOpen(true)}
                disabled={isPending}
              >
                <MessageCircle className="mr-1.5 size-3.5" />
                WhatsApp ({selectedIds.size})
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setTargetStatus("wawancara");
                  setKirimEmail(STATUS_DEFAULT_EMAIL.has("wawancara"));
                  setBulkStatusOpen(true);
                }}
                disabled={isPending}
              >
                <RefreshCw className="mr-1.5 size-3.5" />
                Ubah Status
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleUnduhCvMassal}
                disabled={sedangUnduhZip || isPending}
              >
                {sedangUnduhZip ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <Download className="mr-1.5 size-3.5" />
                )}
                Unduh CV (.zip)
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setBulkHapusOpen(true)}
                disabled={isPending}
              >
                <Trash2 className="mr-1.5 size-3.5" />
                Hapus ({selectedIds.size})
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedIds(new Set())}
              >
                Batal
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Daftar Kartu */}
      {dataHalaman.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted">
            <Inbox className="size-6 text-muted-foreground" />
          </div>
          <div className="space-y-1">
            <p className="font-medium">Tidak ada pelamar</p>
            <p className="text-sm text-muted-foreground">
              {lamaran.length === 0
                ? "Lamaran yang masuk akan tampil di sini."
                : "Tidak ada pelamar yang cocok dengan filter."}
            </p>
          </div>
        </div>
      ) : (
        <>
          <KartuPelamar
            pelamar={dataHalaman}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
          />

          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              Menampilkan {dataHalaman.length} dari {hasilFilter.length} pelamar
            </p>
            {totalHalaman > 1 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setHalaman((h) => Math.max(1, h - 1))}
                  disabled={halamanAman <= 1}
                >
                  <ChevronLeft />
                  Sebelumnya
                </Button>
                <span className="text-xs text-muted-foreground">
                  {halamanAman} / {totalHalaman}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setHalaman((h) => Math.min(totalHalaman, h + 1))
                  }
                  disabled={halamanAman >= totalHalaman}
                >
                  Berikutnya
                  <ChevronRight />
                </Button>
              </div>
            )}
          </div>
        </>
      )}

      {/* Dialog Bulk Ubah Status */}
      <Dialog open={bulkStatusOpen} onOpenChange={setBulkStatusOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Ubah Status {selectedIds.size} Pelamar
            </DialogTitle>
            <DialogDescription>
              Perbarui tahap proses rekrutmen untuk semua kandidat terpilih
              secara bersamaan.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Status Tujuan</Label>
              <Select
                value={targetStatus}
                onValueChange={(v) => {
                  if (!v) return;
                  setTargetStatus(v);
                  setKirimEmail(STATUS_DEFAULT_EMAIL.has(v));
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(val: string | null) =>
                      val ? (LABEL_STATUS_LAMARAN[val] ?? val) : "Pilih status"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(LABEL_STATUS_LAMARAN).map(([nilai, label]) => (
                    <SelectItem key={nilai} value={nilai}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="bulk-catatan">Catatan untuk Kandidat (Opsional)</Label>
              <Textarea
                id="bulk-catatan"
                rows={3}
                maxLength={500}
                value={catatanStatus}
                onChange={(e) => setCatatanStatus(e.target.value)}
                placeholder="Contoh: Silakan cek jadwal wawancara yang dikirim melalui WhatsApp/email..."
              />
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border bg-muted/30 p-3 text-sm">
              <Checkbox
                checked={kirimEmail}
                onCheckedChange={(v) => setKirimEmail(Boolean(v))}
                className="mt-0.5"
              />
              <div className="space-y-0.5">
                <p className="flex items-center gap-1.5 font-medium">
                  <Mail className="size-3.5 text-primary" />
                  Kirim notifikasi email ke {selectedIds.size} kandidat
                </p>
                <p className="text-xs text-muted-foreground">
                  Mengirim pembaruan status beserta tautan pelacakan lamaran
                  secara batch lewat Brevo.
                </p>
              </div>
            </label>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setBulkStatusOpen(false)}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button onClick={handleSubmitBulkStatus} disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Memproses...
                </>
              ) : (
                "Simpan Status"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Bulk Hapus */}
      <Dialog open={bulkHapusOpen} onOpenChange={setBulkHapusOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus {selectedIds.size} Data Pelamar?</DialogTitle>
            <DialogDescription>
              Semua lamaran terpilih ({selectedIds.size} kandidat) beserta file
              CV mereka akan dihapus permanen. Tindakan ini tidak dapat
              dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setBulkHapusOpen(false)}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={handleSubmitBulkHapus}
              disabled={isPending}
            >
              {isPending ? "Menghapus..." : `Hapus ${selectedIds.size} Pelamar`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Dialog Bulk WhatsApp */}
      <DialogWhatsappPelamar
        open={bulkWaOpen}
        onOpenChange={setBulkWaOpen}
        pelamar={pelamarTerpilih}
        onSelesaiKirim={() => router.refresh()}
      />
    </div>
  );
}

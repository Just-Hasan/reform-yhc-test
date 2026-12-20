"use client";

/**
 * Daftar pelamar berbasis pencarian & paginasi server-side (Postgres `range` + GIN `pg_trgm`):
 * - Filter: Status, Prioritas Kandidat, Lowongan, Urutkan (termasuk Prioritas Tertinggi), & Search debounced
 * - Quick View CV langsung dari kartu pelamar
 * - Banner "Ada lamaran baru masuk" via bus Realtime agar paginasi tidak meloncat / race-condition
 * - Bulk actions: WhatsApp, Ubah Status (+ email), Ubah Prioritas, Unduh CV (.zip), & Hapus Massal
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import {
  BellRing,
  ChevronLeft,
  ChevronRight,
  Download,
  Inbox,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { DialogPreviewCv } from "./dialog-preview-cv";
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
import {
  LABEL_STATUS_LAMARAN,
  type PrioritasKandidat,
} from "@/lib/status";
import {
  hapusBanyakLamaran,
  ubahBanyakPrioritasLamaran,
  ubahBanyakStatusLamaran,
  ubahPrioritasLamaran,
} from "@/lib/actions/lamaran-hcm";
import { langgananEventNotifikasi } from "@/lib/notifikasi/bus-klien";
import type {
  BarisLamaran,
  UrutanLamaran,
} from "@/lib/supabase/queries/lamaran";

const UKURAN_HALAMAN_DEFAULT = 12;

const LABEL_URUT: Record<UrutanLamaran, string> = {
  terbaru: "Terbaru",
  prioritas_desc: "Prioritas Dulu",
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
  lamaranAwal: BarisLamaran[];
  totalAwal: number;
  totalHalamanAwal: number;
  ukuranHalaman?: number;
  daftarLowongan: { id: number; judul: string }[];
  onTotalBerubah?: (totalBaru: number) => void;
}

interface ResponDaftarPelamar {
  lamaran: BarisLamaran[];
  total: number;
  halaman: number;
  ukuranHalaman: number;
  totalHalaman: number;
  galat?: string;
}

export function DaftarPelamarKlien({
  lamaranAwal,
  totalAwal,
  totalHalamanAwal,
  ukuranHalaman = UKURAN_HALAMAN_DEFAULT,
  daftarLowongan,
  onTotalBerubah,
}: DaftarPelamarKlienProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // State data halaman aktif dari Postgres
  const [dataHalaman, setDataHalaman] = useState<BarisLamaran[]>(lamaranAwal);
  const [totalData, setTotalData] = useState<number>(totalAwal);
  const [totalHalaman, setTotalHalaman] = useState<number>(
    Math.max(1, totalHalamanAwal)
  );
  const [sedangMuat, setSedangMuat] = useState(false);

  // State filter & paginasi
  const [pencarianInput, setPencarianInput] = useState("");
  const [pencarianAktif, setPencarianAktif] = useState("");
  const [status, setStatus] = useState("semua");
  const [prioritas, setPrioritas] = useState("semua");
  const [lowonganId, setLowonganId] = useState("semua");
  const [urut, setUrut] = useState<UrutanLamaran>("terbaru");
  const [halaman, setHalaman] = useState(1);

  // Banner anti race-condition saat lamaran baru masuk via Realtime
  const [jumlahBaruMasuk, setJumlahBaruMasuk] = useState(0);
  const dedupeBaruRef = useRef<Set<string>>(new Set());

  // Quick View CV
  const [previewCvPelamar, setPreviewCvPelamar] = useState<BarisLamaran | null>(
    null
  );

  // Selection state (halaman aktif)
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
    () => dataHalaman.filter((item) => selectedIds.has(item.id)),
    [dataHalaman, selectedIds]
  );

  const petaLowongan = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of daftarLowongan) {
      map.set(String(l.id), l.judul);
    }
    return map;
  }, [daftarLowongan]);

  // Debounce input pencarian (300ms) sebelum query ke Postgres
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = pencarianInput.trim();
      setPencarianAktif((prev) => {
        if (prev !== trimmed) {
          setHalaman(1);
        }
        return trimmed;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [pencarianInput]);

  // Fetch server-side terpaginasi dari Postgres (/api/rekrutmen/pelamar)
  const abortRef = useRef<AbortController | null>(null);
  const sudahMountRef = useRef(false);

  const muatHalaman = useCallback(
    async (opsi?: { halamanOverride?: number }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const halTarget = opsi?.halamanOverride ?? halaman;
      const params = new URLSearchParams();
      params.set("halaman", String(halTarget));
      params.set("ukuran", String(ukuranHalaman));
      params.set("urut", urut);
      if (status !== "semua") params.set("status", status);
      if (prioritas !== "semua") params.set("prioritas", prioritas);
      if (lowonganId !== "semua") params.set("lowonganId", lowonganId);
      if (pencarianAktif) params.set("q", pencarianAktif);

      setSedangMuat(true);
      try {
        const res = await fetch(`/api/rekrutmen/pelamar?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = (await res.json()) as ResponDaftarPelamar;
        if (!res.ok) {
          toast.error(data.galat ?? "Gagal memuat daftar pelamar.");
          return;
        }
        setDataHalaman(data.lamaran);
        setTotalData(data.total);
        setTotalHalaman(Math.max(1, data.totalHalaman));
        setSelectedIds(new Set());
        if (!pencarianAktif && status === "semua" && prioritas === "semua" && lowonganId === "semua") {
          onTotalBerubah?.(data.total);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        toast.error("Gagal menghubungi server saat memuat pelamar.");
      } finally {
        if (abortRef.current === controller) {
          setSedangMuat(false);
        }
      }
    },
    [
      halaman,
      ukuranHalaman,
      urut,
      status,
      prioritas,
      lowonganId,
      pencarianAktif,
      onTotalBerubah,
    ]
  );

  // Trigger query server setiap kali filter/search/halaman/urut berubah (skip render awal karena sudah dari SSR)
  useEffect(() => {
    if (!sudahMountRef.current) {
      sudahMountRef.current = true;
      return;
    }
    void muatHalaman();
  }, [muatHalaman]);

  // Dengarkan sinyal `lamaran_baru` dari Lonceng Realtime -> tampilkan banner tanpa menggeser halaman
  useEffect(() => {
    return langgananEventNotifikasi((ev) => {
      if (ev.tipe !== "lamaran_baru") return;
      if (dedupeBaruRef.current.has(ev.dedupeKey)) return;
      dedupeBaruRef.current.add(ev.dedupeKey);
      setJumlahBaruMasuk((n) => n + 1);
    });
  }, []);

  const adaFilterAktif =
    pencarianInput.trim().length > 0 ||
    status !== "semua" ||
    prioritas !== "semua" ||
    lowonganId !== "semua" ||
    urut !== "terbaru";

  const handleReset = () => {
    setPencarianInput("");
    setPencarianAktif("");
    setStatus("semua");
    setPrioritas("semua");
    setLowonganId("semua");
    setUrut("terbaru");
    setHalaman(1);
  };

  const handleMuatLamaranBaru = () => {
    setJumlahBaruMasuk(0);
    dedupeBaruRef.current.clear();
    if (halaman !== 1) {
      setHalaman(1);
    } else {
      void muatHalaman({ halamanOverride: 1 });
    }
    router.refresh();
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

  // Ubah prioritas 1 kandidat langsung dari kartu (optimistik)
  const handleUbahPrioritasSatu = useCallback(
    (id: number, prioritasBaru: PrioritasKandidat) => {
      let lama: PrioritasKandidat = "normal";
      setDataHalaman((prev) =>
        prev.map((item) => {
          if (item.id === id) {
            lama = item.prioritas;
            return { ...item, prioritas: prioritasBaru };
          }
          return item;
        })
      );

      startTransition(async () => {
        const res = await ubahPrioritasLamaran(id, prioritasBaru);
        if (!res.berhasil) {
          setDataHalaman((prev) =>
            prev.map((item) =>
              item.id === id ? { ...item, prioritas: lama } : item
            )
          );
          toast.error(res.galat);
          return;
        }
        toast.success(
          prioritasBaru === "tinggi"
            ? "Kandidat ditandai sebagai Prioritas."
            : "Tanda prioritas kandidat dihapus."
        );
      });
    },
    []
  );

  // Ubah prioritas massal
  const handleUbahPrioritasMassal = (prioritasBaru: PrioritasKandidat) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    startTransition(async () => {
      const res = await ubahBanyakPrioritasLamaran(ids, prioritasBaru);
      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }
      toast.success(res.pesan ?? "Prioritas kandidat diperbarui.");
      setSelectedIds(new Set());
      void muatHalaman();
    });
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
      void muatHalaman();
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
      void muatHalaman();
      router.refresh();
    });
  };

  const awalTampil = totalData === 0 ? 0 : (halaman - 1) * ukuranHalaman + 1;
  const akhirTampil = Math.min(totalData, (halaman - 1) * ukuranHalaman + dataHalaman.length);

  return (
    <div className="space-y-4">
      {/* Banner Real-Time Anti Race-Condition Paginasi */}
      {jumlahBaruMasuk > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5 text-sm">
          <div className="flex items-center gap-2 font-medium text-primary">
            <BellRing className="size-4 shrink-0" />
            <span>
              Ada {jumlahBaruMasuk} lamaran baru masuk. Daftar saat ini tidak
              digeser agar halaman yang sedang dibaca tetap stabil.
            </span>
          </div>
          <Button size="sm" onClick={handleMuatLamaranBaru}>
            <RefreshCw className="mr-1.5 size-3.5" />
            Muat Ulang Daftar
          </Button>
        </div>
      )}

      {/* Bar Filter & Urutkan */}
      <div className="flex flex-col gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Cari nama, email, atau nomor telepon pelamar..."
            value={pencarianInput}
            onChange={(event) => setPencarianInput(event.target.value)}
            className="px-9"
          />
          {pencarianInput && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="absolute right-1 top-1/2 size-6 -translate-y-1/2"
              onClick={() => {
                setPencarianInput("");
                setPencarianAktif("");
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
            <SelectTrigger className="w-[155px]">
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

          {/* Filter Prioritas (1-klik bintang) */}
          <Button
            type="button"
            variant={prioritas === "tinggi" ? "secondary" : "outline"}
            size="sm"
            aria-pressed={prioritas === "tinggi"}
            onClick={() => {
              setPrioritas((prev) => (prev === "tinggi" ? "semua" : "tinggi"));
              setHalaman(1);
            }}
            className={
              prioritas === "tinggi"
                ? "h-9 border border-amber-400/60 bg-amber-500/15 text-amber-700 hover:bg-amber-500/25 dark:text-amber-300"
                : "h-9"
            }
          >
            <Star
              className={`mr-1.5 size-3.5 ${
                prioritas === "tinggi" ? "fill-amber-400 text-amber-500" : ""
              }`}
            />
            Prioritas
          </Button>

          {/* Filter Lowongan */}
          <Select
            value={lowonganId}
            onValueChange={(nilai) => {
              if (!nilai) return;
              setLowonganId(nilai);
              setHalaman(1);
            }}
          >
            <SelectTrigger className="w-[200px]">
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
              setUrut(nilai as UrutanLamaran);
              setHalaman(1);
            }}
          >
            <SelectTrigger className="w-[165px]">
              <SelectValue>
                {(val: string | null) =>
                  val ? (LABEL_URUT[val as UrutanLamaran] ?? val) : "Terbaru"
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

          {sedangMuat && (
            <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              Memuat...
            </span>
          )}
        </div>
      </div>

      {/* Bulk Action Bar */}
      {dataHalaman.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm">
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

          {selectedIds.size > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {(() => {
                const semuaSudahPrioritas =
                  pelamarTerpilih.length > 0 &&
                  pelamarTerpilih.every((p) => p.prioritas === "tinggi");
                return (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() =>
                      handleUbahPrioritasMassal(
                        semuaSudahPrioritas ? "normal" : "tinggi"
                      )
                    }
                    className={
                      semuaSudahPrioritas
                        ? ""
                        : "border-amber-400/60 text-amber-700 hover:bg-amber-500/10 dark:text-amber-300"
                    }
                  >
                    <Star
                      className={`mr-1.5 size-3.5 ${
                        semuaSudahPrioritas
                          ? ""
                          : "fill-amber-400 text-amber-500"
                      }`}
                    />
                    {semuaSudahPrioritas
                      ? "Hapus Prioritas"
                      : "Tandai Prioritas"}
                  </Button>
                );
              })()}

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
              {!adaFilterAktif
                ? "Lamaran yang masuk akan tampil di sini."
                : "Tidak ada pelamar yang cocok dengan pencarian atau filter."}
            </p>
          </div>
        </div>
      ) : (
        <div className={sedangMuat ? "opacity-60 transition-opacity" : ""}>
          <KartuPelamar
            pelamar={dataHalaman}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onQuickViewCv={(item) => setPreviewCvPelamar(item)}
            onUbahPrioritas={handleUbahPrioritasSatu}
          />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              Menampilkan {awalTampil}–{akhirTampil} dari {totalData} pelamar
            </p>
            {totalHalaman > 1 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setHalaman((h) => Math.max(1, h - 1))}
                  disabled={halaman <= 1 || sedangMuat}
                >
                  <ChevronLeft />
                  Sebelumnya
                </Button>
                <span className="text-xs tabular-nums text-muted-foreground">
                  Hal. {halaman} / {totalHalaman}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setHalaman((h) => Math.min(totalHalaman, h + 1))
                  }
                  disabled={halaman >= totalHalaman || sedangMuat}
                >
                  Berikutnya
                  <ChevronRight />
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dialog Quick View CV */}
      <DialogPreviewCv
        pelamar={previewCvPelamar}
        onOpenChange={(open) => {
          if (!open) setPreviewCvPelamar(null);
        }}
      />

      {/* Dialog Bulk Ubah Status */}
      <Dialog open={bulkStatusOpen} onOpenChange={setBulkStatusOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Ubah Status {selectedIds.size} Pelamar</DialogTitle>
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
              <Label htmlFor="bulk-catatan">
                Catatan untuk Kandidat (Opsional)
              </Label>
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
        onSelesaiKirim={() => {
          void muatHalaman();
          router.refresh();
        }}
      />
    </div>
  );
}

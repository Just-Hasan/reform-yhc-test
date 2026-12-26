"use client";

/**
 * Daftar pelamar berbasis pencarian & paginasi server-side (Postgres `range` + GIN `pg_trgm`):
 * - Pipeline Funnel Strip (10 tahap HRMS berhitung) untuk menyaring 700+ pelamar dalam 1 klik
 * - Mode Tabel (default) & Mode Kartu
 * - Panel Top 5 Kandidat Paling Sesuai (CV Matching ATS + Scan OCR Non-ATS) saat lowongan dipilih
 * - Quick View CV langsung dari baris/kartu + Banner Real-Time anti race-condition paginasi
 * - Bulk actions: Prioritas Bintang, WhatsApp, Ubah Status 10 tahap (+ Tes Online / Email), Unduh Berkas berfolder (.zip), & Hapus Massal
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BellRing,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Inbox,
  Info,
  LayoutGrid,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Table2,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { DialogPreviewCv } from "./dialog-preview-cv";
import { DialogWhatsappPelamar } from "./dialog-whatsapp-pelamar";
import { KartuPelamar } from "./kartu-pelamar";
import { TabelPelamar } from "./tabel-pelamar";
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
  DEFINISI_TAHAP_REKRUTMEN,
  LABEL_SUB_STATUS_TES,
  STATUS_REKRUTMEN,
  SUB_STATUS_TES,
  type ModeTesTertulis,
  type StatusRekrutmen,
  type SubStatusTes,
} from "@/lib/rekrutmen/tahapan";
import {
  hapusBanyakLamaran,
  hitungUlangKecocokanCvLowongan,
  ubahBanyakPrioritasLamaran,
  ubahBanyakStatusLamaran,
  ubahPrioritasLamaran,
} from "@/lib/actions/lamaran-hcm";
import { langgananEventNotifikasi } from "@/lib/notifikasi/bus-klien";
import type {
  BarisLamaran,
  HitunganPerTahap,
  UrutanLamaran,
} from "@/lib/supabase/queries/lamaran";

const UKURAN_HALAMAN_DEFAULT = 12;

const LABEL_URUT: Record<UrutanLamaran, string> = {
  terbaru: "Terbaru",
  skor_desc: "Kecocokan CV Tertinggi",
  prioritas_desc: "Prioritas Dulu",
  terlama: "Terlama",
  nama_asc: "Nama A–Z",
  nama_desc: "Nama Z–A",
};

interface DaftarPelamarKlienProps {
  lamaranAwal: BarisLamaran[];
  totalAwal: number;
  totalHalamanAwal: number;
  hitunganTahapAwal: HitunganPerTahap;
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
  hitunganTahap?: HitunganPerTahap;
  top5?: BarisLamaran[];
  galat?: string;
}

export function DaftarPelamarKlien({
  lamaranAwal,
  totalAwal,
  totalHalamanAwal,
  hitunganTahapAwal,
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
  const [hitunganTahap, setHitunganTahap] =
    useState<HitunganPerTahap>(hitunganTahapAwal);
  const [top5Kandidat, setTop5Kandidat] = useState<BarisLamaran[]>([]);
  const [sedangMuat, setSedangMuat] = useState(false);
  const [sedangAnalisisCv, setSedangAnalisisCv] = useState(false);

  // Mode tampilan: tabel (default) atau kartu
  const [modeTampilan, setModeTampilan] = useState<"tabel" | "kartu">("tabel");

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
  const [targetStatus, setTargetStatus] =
    useState<StatusRekrutmen>("wawancara_1");
  const [targetModeTes, setTargetModeTes] = useState<ModeTesTertulis>("online");
  const [targetSubStatusTes, setTargetSubStatusTes] =
    useState<SubStatusTes>("menunggu_upload");
  const [targetInstruksiTes, setTargetInstruksiTes] = useState("");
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
        if (data.hitunganTahap) {
          setHitunganTahap(data.hitunganTahap);
        }
        setTop5Kandidat(Array.isArray(data.top5) ? data.top5 : []);
        setSelectedIds(new Set());
        if (
          !pencarianAktif &&
          status === "semua" &&
          prioritas === "semua" &&
          lowonganId === "semua"
        ) {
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

  // Trigger query server setiap kali filter/search/halaman/urut berubah
  useEffect(() => {
    if (!sudahMountRef.current) {
      sudahMountRef.current = true;
      return;
    }
    void muatHalaman();
  }, [muatHalaman]);

  // Dengarkan sinyal `lamaran_baru` dari Lonceng Realtime -> tampilkan banner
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

  const handleAnalisisCvLowongan = async () => {
    const idLow = Number(lowonganId);
    if (!Number.isInteger(idLow) || idLow <= 0) return;

    setSedangAnalisisCv(true);
    try {
      const hasil = await hitungUlangKecocokanCvLowongan(idLow);
      if (!hasil.berhasil) {
        toast.error(hasil.galat);
        return;
      }
      toast.success(hasil.pesan ?? "Analisis kecocokan CV selesai.");
      void muatHalaman();
    } finally {
      setSedangAnalisisCv(false);
    }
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

  // Ubah prioritas 1 kandidat langsung dari kartu/tabel (optimistik)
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

  // Bulk Unduh Berkas (.zip berfolder per kandidat)
  const handleUnduhCvMassal = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (ids.length > 50) {
      toast.error("Maksimal 50 kandidat dapat diunduh sekaligus dalam satu ZIP.");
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
        toast.error(err?.galat ?? "Gagal mengunduh arsip berkas.");
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="([^"]+)"/);
      a.href = url;
      a.download = match?.[1] ?? "berkas-pelamar.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      toast.success(
        `Berkas ${ids.length} kandidat berhasil dikemas per folder (.zip).`
      );
    } catch {
      toast.error("Terjadi kesalahan jaringan saat mengunduh arsip.");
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
        modeTesTertulis:
          targetStatus === "tes_tertulis" ? targetModeTes : null,
        subStatusTes:
          targetStatus === "tes_tertulis" ? targetSubStatusTes : null,
        instruksiTes:
          targetStatus === "tes_tertulis"
            ? targetInstruksiTes.trim() || null
            : null,
      });

      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }

      toast.success(res.pesan ?? "Status pelamar diperbarui.");
      setBulkStatusOpen(false);
      setCatatanStatus("");
      setTargetInstruksiTes("");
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
  const akhirTampil = Math.min(
    totalData,
    (halaman - 1) * ukuranHalaman + dataHalaman.length
  );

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

      {/* Pipeline Funnel Strip — 10 Tahap HRMS + Semua (skala 700+ pelamar) */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            setStatus("semua");
            setHalaman(1);
          }}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
            status === "semua"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-muted-foreground hover:bg-muted"
          }`}
        >
          <span>Semua</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
              status === "semua"
                ? "bg-primary-foreground/20 text-primary-foreground"
                : "bg-muted text-foreground"
            }`}
          >
            {hitunganTahap.semua}
          </span>
        </button>

        {STATUS_REKRUTMEN.map((kode) => {
          const def = DEFINISI_TAHAP_REKRUTMEN[kode];
          const jumlah = hitunganTahap.perStatus[kode] ?? 0;
          const aktif = status === kode;
          return (
            <button
              key={kode}
              type="button"
              onClick={() => {
                setStatus(kode);
                setHalaman(1);
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                aktif
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted"
              }`}
            >
              <span>{def.namaSingkat}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                  aktif
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-muted text-foreground"
                }`}
              >
                {jumlah}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bar Filter, Urutkan & Toggle Mode Tabel / Kartu */}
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
          {/* Filter Lowongan */}
          <Select
            value={lowonganId}
            onValueChange={(nilai) => {
              if (!nilai) return;
              setLowonganId(nilai);
              setHalaman(1);
            }}
          >
            <SelectTrigger className="w-[220px]">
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

          {/* Urutkan */}
          <Select
            value={urut}
            onValueChange={(nilai) => {
              if (!nilai) return;
              setUrut(nilai as UrutanLamaran);
              setHalaman(1);
            }}
          >
            <SelectTrigger className="w-[185px]">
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

          {/* Toggle Mode Tabel / Kartu */}
          <div className="ml-auto flex items-center gap-2">
            {sedangMuat && (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" />
                Memuat...
              </span>
            )}
            <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => setModeTampilan("tabel")}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  modeTampilan === "tabel"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Table2 className="size-3.5" />
                Tabel
              </button>
              <button
                type="button"
                onClick={() => setModeTampilan("kartu")}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  modeTampilan === "kartu"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="size-3.5" />
                Kartu
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Panel Top 5 Kandidat Paling Sesuai (ketika filter Lowongan dipilih) */}
      {lowonganId !== "semua" && (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.03] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <Trophy className="size-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">
                  Top 5 Kandidat Paling Sesuai —{" "}
                  {petaLowongan.get(lowonganId) ?? `Lowongan #${lowonganId}`}
                </p>
                <p className="text-xs text-muted-foreground">
                  Pencocokan otomatis isi CV & Cover Letter terhadap deskripsi
                  serta persyaratan lowongan (ATS & hasil OCR Non-ATS).
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleAnalisisCvLowongan}
              disabled={sedangAnalisisCv}
            >
              {sedangAnalisisCv ? (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              ) : (
                <Sparkles className="mr-1.5 size-3.5 text-emerald-600" />
              )}
              {sedangAnalisisCv
                ? "Menganalisis CV..."
                : "Analisis / Hitung Ulang CV"}
            </Button>
          </div>

          {top5Kandidat.length > 0 ? (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {top5Kandidat.map((kandidat, idx) => (
                <div
                  key={kandidat.id}
                  className="flex flex-col justify-between gap-2 rounded-lg border bg-card p-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-semibold text-muted-foreground">
                        #{idx + 1}
                      </span>
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                        <Sparkles className="size-2.5" />
                        {kandidat.skor_kecocokan ?? 0}%
                      </span>
                    </div>
                    <Link
                      href={`/rekrutmen/pelamar/${kandidat.id}`}
                      className="block truncate text-xs font-semibold hover:text-primary hover:underline"
                    >
                      {kandidat.nama}
                    </Link>
                    {kandidat.kata_kunci_cocok.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {kandidat.kata_kunci_cocok.slice(0, 4).map((kata) => (
                          <span
                            key={kata}
                            className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                          >
                            {kata}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between border-t pt-2">
                    <button
                      type="button"
                      onClick={() => setPreviewCvPelamar(kandidat)}
                      className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                    >
                      <Eye className="size-3" />
                      CV
                    </button>
                    <Link
                      href={`/rekrutmen/pelamar/${kandidat.id}`}
                      className="text-[11px] font-medium text-primary hover:underline"
                    >
                      Detail
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Belum ada skor kecocokan CV untuk lowongan ini. Klik{" "}
              <span className="font-medium text-foreground">
                Analisis / Hitung Ulang CV
              </span>{" "}
              untuk memindai CV pelamar yang sudah masuk.
            </p>
          )}
        </div>
      )}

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
                  setTargetStatus("wawancara_1");
                  setKirimEmail(
                    DEFINISI_TAHAP_REKRUTMEN.wawancara_1.emailDefaultAktif
                  );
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
                Unduh Berkas (.zip)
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

      {/* Daftar Pelamar: Mode Tabel atau Mode Kartu */}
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
          {modeTampilan === "tabel" ? (
            <TabelPelamar
              pelamar={dataHalaman}
              selectedIds={selectedIds}
              semuaTerpilih={semuaHalamanTerpilih}
              onTogglePilihSemua={togglePilihHalaman}
              onToggleSelect={toggleSelect}
              onQuickViewCv={(item) => setPreviewCvPelamar(item)}
              onUbahPrioritas={handleUbahPrioritasSatu}
              onOcrSelesai={() => {
                void muatHalaman();
              }}
            />
          ) : (
            <KartuPelamar
              pelamar={dataHalaman}
              selectedIds={selectedIds}
              onToggleSelect={toggleSelect}
              onQuickViewCv={(item) => setPreviewCvPelamar(item)}
              onUbahPrioritas={handleUbahPrioritasSatu}
              onOcrSelesai={() => {
                void muatHalaman();
              }}
            />
          )}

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

      {/* Dialog Bulk Ubah Status (10 Tahap HRMS) */}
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
              <Label>Tahap Tujuan</Label>
              <Select
                value={targetStatus}
                onValueChange={(v) => {
                  if (!v) return;
                  const kode = v as StatusRekrutmen;
                  setTargetStatus(kode);
                  setKirimEmail(
                    DEFINISI_TAHAP_REKRUTMEN[kode]?.emailDefaultAktif ?? true
                  );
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
                  {STATUS_REKRUTMEN.map((kode) => (
                    <SelectItem key={kode} value={kode}>
                      {DEFINISI_TAHAP_REKRUTMEN[kode].namaInternal}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Di portal publik tampil sebagai:{" "}
                <span className="font-medium text-foreground">
                  {DEFINISI_TAHAP_REKRUTMEN[targetStatus].parentLabel}
                </span>
              </p>
            </div>

            {targetStatus === "tes_tertulis" && (
              <div className="space-y-2.5 rounded-lg border border-indigo-500/25 bg-indigo-500/[0.04] p-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Mode Tes</Label>
                    <Select
                      value={targetModeTes}
                      onValueChange={(v) => {
                        if (v === "online" || v === "offline")
                          setTargetModeTes(v);
                      }}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue>
                          {(v: string | null) =>
                            v === "offline" ? "Offline" : "Online"
                          }
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="online">Online</SelectItem>
                        <SelectItem value="offline">Offline</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Sub-Status</Label>
                    <Select
                      value={targetSubStatusTes}
                      onValueChange={(v) => {
                        if (
                          v &&
                          (SUB_STATUS_TES as readonly string[]).includes(v)
                        ) {
                          setTargetSubStatusTes(v as SubStatusTes);
                        }
                      }}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue>
                          {(v: string | null) =>
                            v
                              ? (LABEL_SUB_STATUS_TES[v as SubStatusTes] ?? v)
                              : "Sub-status"
                          }
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {SUB_STATUS_TES.map((kode) => (
                          <SelectItem key={kode} value={kode}>
                            {LABEL_SUB_STATUS_TES[kode]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {targetModeTes === "online" && (
                  <div className="space-y-1">
                    <Label className="text-xs">
                      Instruksi Tes Online (Opsional)
                    </Label>
                    <Textarea
                      rows={2}
                      maxLength={800}
                      value={targetInstruksiTes}
                      onChange={(e) => setTargetInstruksiTes(e.target.value)}
                      placeholder="Instruksi atau tautan soal yang akan muncul di portal lacak kandidat..."
                      className="text-xs"
                    />
                  </div>
                )}
              </div>
            )}

            {targetStatus === "ditolak" && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-500/25 bg-rose-500/[0.04] p-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0 text-rose-600" />
                <span>
                  Ucapan penolakan pada email & halaman lacak akan otomatis
                  disesuaikan secara personal berdasarkan tahap terakhir
                  masing-masing kandidat sebelum ditolak.
                </span>
              </div>
            )}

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
              Semua lamaran terpilih ({selectedIds.size} kandidat) beserta
              seluruh berkas mereka akan dihapus permanen. Tindakan ini tidak
              dapat dibatalkan.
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

"use client";

/**
 * Halaman Daftar Pekerjaan Re:Track
 *
 * Fitur:
 * - Tab jenis persisten (tidak hilang meski hasil filter kosong)
 * - Soft navigation via router.push (tanpa reload penuh)
 * - Pencarian, filter hasil, status persetujuan, pengulangan, dan pengurutan
 * - Bulk delete dengan checkbox & floating bar
 * - Slide-Over Sheet untuk Buat, Edit, dan Lihat detail pekerjaan
 */

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { tanggalHariIniWita } from "@/lib/pengulangan/zona-waktu";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Pagination } from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ClipboardList,
  Lock,
  CircleDot,
  Plus,
  Eye,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Clock,
  XCircle,
  Circle,
  RotateCcw,
  Briefcase,
  CalendarDays,
  Users,
  Repeat,
  Search,
  X,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { formatTanggalSingkat } from "@/lib/tanggal";
import {
  hapusBanyakPekerjaan,
  hapusPekerjaan,
  updateHasilPekerjaan,
} from "@/lib/actions/pekerjaan";
import { SheetBuatPekerjaan } from "./sheet-buat-pekerjaan";
import { SheetEditPekerjaan } from "./sheet-edit-pekerjaan";
import { SheetDetailPekerjaan } from "./sheet-detail-pekerjaan";

interface Tahap {
  id: number;
  nama: string;
  status: string;
  urutan: number;
  tanggal_mulai: string | null;
  tanggal: string | null;
}

interface SeriInfo {
  id: number;
  aktif: boolean;
  tanggal_berikutnya: string | null;
  frekuensi: string;
  interval_ulang: number;
  hari_minggu: string[] | null;
  berakhir_pada: string | null;
  jumlah_kejadian: number | null;
}

interface Pekerjaan {
  id: number;
  nama: string;
  jenis: string;
  keterangan: string | null;
  tanggal: string;
  privat: boolean;
  status_persetujuan: string;
  pembuat_id: string;
  profil?: { id: string; nama: string };
  penanggung_jawab?: { id: string; nama: string };
  persentase: number | null;
  tahap_selesai: number | null;
  total_tahap: number | null;
  tahap?: Tahap[];
  hasil: string | null;
  seri_id: number | null;
  seri: SeriInfo | null;
}

interface FilterState {
  pencarian?: string;
  urut?: string;
  halaman?: number;
  jenis?: string;
  hasil?: string;
  status?: string;
  berulang?: boolean;
}

interface DaftarPekerjaanProps {
  pekerjaanAwal: {
    pekerjaan: Pekerjaan[];
    total: number;
    halaman: number;
    ukuranHalaman: number;
    totalHalaman: number;
  };
  profilId: string;
  kategori: Array<{ id: number; nama: string }>;
  pengguna: Array<{ id: string; nama: string }>;
  filterAwal?: FilterState;
}

const STATUS_TAHAP_CONFIG: Record<
  string,
  {
    icon: React.ComponentType<{ className?: string }>;
    color: string;
    label: string;
  }
> = {
  belum_mulai: {
    icon: Circle,
    color: "text-muted-foreground",
    label: "Belum Mulai",
  },
  sedang_jalan: { icon: Clock, color: "text-blue-500", label: "Sedang Jalan" },
  tertunda: { icon: RotateCcw, color: "text-yellow-500", label: "Tertunda" },
  selesai: { icon: CheckCircle2, color: "text-green-500", label: "Selesai" },
  dibatalkan: { icon: XCircle, color: "text-red-500", label: "Dibatalkan" },
};

const STATUS_HASIL_CONFIG: Record<
  string,
  {
    icon: React.ComponentType<{ className?: string }>;
    color: string;
    label: string;
    backgroundColor: string;
  }
> = {
  belum_mulai: {
    icon: Circle,
    color: "#f8f9fa",
    label: "Belum Mulai",
    backgroundColor: "#343a40",
  },
  selesai: {
    icon: CheckCircle2,
    color: "#ebfbee",
    label: "Selesai",
    backgroundColor: "#2b8a3e",
  },
  tertunda: {
    icon: RotateCcw,
    color: "#fff9db",
    label: "Tertunda",
    backgroundColor: "#e67700",
  },
  dibatalkan: {
    icon: XCircle,
    color: "#fff5f5",
    label: "Dibatalkan",
    backgroundColor: "#c92a2a",
  },
};

const JENIS_PEKERJAAN_CONFIG = {
  semua: { icon: ClipboardList, label: "Semua" },
  harian: { icon: CalendarDays, label: "Harian" },
  proyek: { icon: Briefcase, label: "Proyek" },
  kolaborasi: { icon: Users, label: "Kolaborasi" },
} as const;

const LABEL_FILTER_HASIL: Record<string, string> = {
  semua: "Semua Hasil",
  belum_mulai: "Belum Mulai",
  selesai: "Selesai",
  tertunda: "Tertunda",
  dibatalkan: "Dibatalkan",
};

const LABEL_FILTER_STATUS: Record<string, string> = {
  semua: "Semua Persetujuan",
  disetujui: "Disetujui",
  menunggu_persetujuan: "Menunggu",
  ditolak: "Ditolak",
};

const LABEL_URUT: Record<string, string> = {
  terbaru: "Terbaru",
  terlama: "Terlama",
  berulang: "Berulang Duluan",
  nama_asc: "Nama A–Z",
  nama_desc: "Nama Z–A",
};

type JenisFilter = keyof typeof JENIS_PEKERJAAN_CONFIG;

export function DaftarPekerjaan({
  pekerjaanAwal,
  profilId,
  kategori,
  pengguna,
  filterAwal = {},
}: DaftarPekerjaanProps) {
  const router = useRouter();
  const [pekerjaan, setPekerjaan] = useState<Pekerjaan[]>(
    pekerjaanAwal.pekerjaan
  );
  const [pagination, setPagination] = useState({
    total: pekerjaanAwal.total,
    halaman: pekerjaanAwal.halaman,
    ukuranHalaman: pekerjaanAwal.ukuranHalaman,
    totalHalaman: pekerjaanAwal.totalHalaman,
  });

  const [jenisAktif, setJenisAktif] = useState<JenisFilter>(
    (filterAwal.jenis as JenisFilter) ?? "semua"
  );
  const [searchQuery, setSearchQuery] = useState(filterAwal.pencarian ?? "");
  const [sortOrder, setSortOrder] = useState(filterAwal.urut ?? "terbaru");
  const [hasilFilter, setHasilFilter] = useState(filterAwal.hasil ?? "semua");
  const [statusFilter, setStatusFilter] = useState(filterAwal.status ?? "semua");
  const [berulangSaja, setBerulangSaja] = useState(Boolean(filterAwal.berulang));

  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedPekerjaan, setSelectedPekerjaan] = useState<Pekerjaan | null>(
    null
  );
  const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = useState(false);

  const [updatingHasilId, setUpdatingHasilId] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();

  // Slide-Over Sheet states
  const [buatSheetOpen, setBuatSheetOpen] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [editId, setEditId] = useState<number | null>(null);

  // Dialog alasan untuk tertunda / dibatalkan
  const [alasanDialogOpen, setAlasanDialogOpen] = useState(false);
  const [selectedHasilType, setSelectedHasilType] = useState<
    "tertunda" | "dibatalkan" | null
  >(null);
  const [alasanPekerjaanId, setAlasanPekerjaanId] = useState<number | null>(
    null
  );
  const [alasanInput, setAlasanInput] = useState("");
  const [tanggalHarapanInput, setTanggalHarapanInput] = useState("");

  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sinkronkan state ketika soft-navigation menghasilkan props baru dari Server Component
  useEffect(() => {
    setPekerjaan(pekerjaanAwal.pekerjaan);
    setPagination({
      total: pekerjaanAwal.total,
      halaman: pekerjaanAwal.halaman,
      ukuranHalaman: pekerjaanAwal.ukuranHalaman,
      totalHalaman: pekerjaanAwal.totalHalaman,
    });
    setSelectedIds(new Set());
  }, [pekerjaanAwal]);

  useEffect(() => {
    setJenisAktif((filterAwal.jenis as JenisFilter) ?? "semua");
    setSearchQuery(filterAwal.pencarian ?? "");
    setSortOrder(filterAwal.urut ?? "terbaru");
    setHasilFilter(filterAwal.hasil ?? "semua");
    setStatusFilter(filterAwal.status ?? "semua");
    setBerulangSaja(Boolean(filterAwal.berulang));
  }, [
    filterAwal.jenis,
    filterAwal.pencarian,
    filterAwal.urut,
    filterAwal.hasil,
    filterAwal.status,
    filterAwal.berulang,
  ]);

  // Navigasi lembut ke URL filter baru
  const navigasiFilter = useCallback(
    (overrides: Partial<FilterState & { jenis: JenisFilter }>) => {
      const nextJenis =
        overrides.jenis !== undefined ? overrides.jenis : jenisAktif;
      const nextQ =
        overrides.pencarian !== undefined ? overrides.pencarian : searchQuery;
      const nextSort =
        overrides.urut !== undefined ? overrides.urut : sortOrder;
      const nextHasil =
        overrides.hasil !== undefined
          ? overrides.hasil
          : hasilFilter === "semua"
            ? undefined
            : hasilFilter;
      const nextStatus =
        overrides.status !== undefined
          ? overrides.status
          : statusFilter === "semua"
            ? undefined
            : statusFilter;
      const nextBerulang =
        overrides.berulang !== undefined ? overrides.berulang : berulangSaja;
      const nextPage = overrides.halaman ?? 1;

      const params = new URLSearchParams();
      if (nextJenis && nextJenis !== "semua") params.set("jenis", nextJenis);
      if (nextQ?.trim()) params.set("q", nextQ.trim());
      if (nextSort && nextSort !== "terbaru") params.set("sort", nextSort);
      if (nextHasil && nextHasil !== "semua") params.set("hasil", nextHasil);
      if (nextStatus && nextStatus !== "semua")
        params.set("status", nextStatus);
      if (nextBerulang) params.set("berulang", "true");
      if (nextPage > 1) params.set("page", String(nextPage));

      const url = `/pekerjaan${params.toString() ? `?${params.toString()}` : ""}`;
      startTransition(() => {
        router.push(url, { scroll: false });
      });
    },
    [
      berulangSaja,
      hasilFilter,
      jenisAktif,
      router,
      searchQuery,
      sortOrder,
      statusFilter,
    ]
  );

  const handleSearchChange = useCallback(
    (query: string) => {
      setSearchQuery(query);
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
      searchTimeoutRef.current = setTimeout(() => {
        navigasiFilter({ pencarian: query, halaman: 1 });
      }, 300);
    },
    [navigasiFilter]
  );

  const adaFilterAktif =
    jenisAktif !== "semua" ||
    searchQuery.trim().length > 0 ||
    hasilFilter !== "semua" ||
    statusFilter !== "semua" ||
    berulangSaja ||
    sortOrder !== "terbaru";

  const handleResetFilter = useCallback(() => {
    setJenisAktif("semua");
    setSearchQuery("");
    setSortOrder("terbaru");
    setHasilFilter("semua");
    setStatusFilter("semua");
    setBerulangSaja(false);
    startTransition(() => {
      router.push("/pekerjaan", { scroll: false });
    });
  }, [router]);

  // Item milik sendiri yang boleh dipilih untuk bulk delete
  const selectableIds = pekerjaan
    .filter((p) => p.pembuat_id === profilId)
    .map((p) => p.id);
  const allSelectableChecked =
    selectableIds.length > 0 &&
    selectableIds.every((id) => selectedIds.has(id));

  const toggleSelectItem = useCallback((id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback(() => {
    if (allSelectableChecked) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(selectableIds));
    }
  }, [allSelectableChecked, selectableIds]);

  // Single delete
  const handleDelete = useCallback(async () => {
    if (!selectedPekerjaan) return;
    startTransition(async () => {
      const result = await hapusPekerjaan(selectedPekerjaan.id);
      if (result.berhasil) {
        toast.success("Pekerjaan berhasil dihapus!");
        setDeleteDialogOpen(false);
        setSelectedPekerjaan(null);
        router.refresh();
      } else {
        toast.error(result.galat);
      }
    });
  }, [router, selectedPekerjaan]);

  // Bulk delete
  const handleBulkDelete = useCallback(async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    startTransition(async () => {
      const result = await hapusBanyakPekerjaan(ids);
      if (result.berhasil) {
        toast.success(result.pesan ?? `${ids.length} pekerjaan dihapus`);
        setBulkDeleteDialogOpen(false);
        setSelectedIds(new Set());
        router.refresh();
      } else {
        toast.error(result.galat);
      }
    });
  }, [router, selectedIds]);

  // Update hasil pekerjaan harian langsung
  const handleUpdateHasilLangsung = useCallback(
    async (id: number, hasil: "belum_mulai" | "selesai") => {
      setUpdatingHasilId(id);
      try {
        const result = await updateHasilPekerjaan(id, hasil);
        if (result.berhasil) {
          toast.success(result.pesan ?? "Hasil pekerjaan berhasil diperbarui!");
          setPekerjaan((prev) =>
            prev.map((p) => (p.id === id ? { ...p, hasil } : p))
          );
        } else {
          toast.error(result.galat);
        }
      } finally {
        setUpdatingHasilId(null);
      }
    },
    []
  );

  const handleBukaDialogAlasan = useCallback(
    (id: number, hasil: "tertunda" | "dibatalkan") => {
      setAlasanPekerjaanId(id);
      setSelectedHasilType(hasil);
      setAlasanInput("");
      setTanggalHarapanInput("");
      setAlasanDialogOpen(true);
    },
    []
  );

  const handleSubmitAlasan = useCallback(async () => {
    if (!alasanPekerjaanId || !selectedHasilType) return;

    if (!alasanInput.trim()) {
      toast.error("Alasan wajib diisi");
      return;
    }

    if (selectedHasilType === "tertunda" && !tanggalHarapanInput) {
      toast.error("Tanggal penyelesaian yang diharapkan wajib diisi");
      return;
    }

    setUpdatingHasilId(alasanPekerjaanId);
    try {
      const result = await updateHasilPekerjaan(
        alasanPekerjaanId,
        selectedHasilType,
        alasanInput.trim(),
        selectedHasilType === "tertunda" ? tanggalHarapanInput : null
      );

      if (result.berhasil) {
        toast.success(result.pesan ?? "Hasil pekerjaan berhasil diperbarui!");
        setAlasanDialogOpen(false);
        setPekerjaan((prev) =>
          prev.map((p) =>
            p.id === alasanPekerjaanId ? { ...p, hasil: selectedHasilType } : p
          )
        );
      } else {
        toast.error(result.galat);
      }
    } finally {
      setUpdatingHasilId(null);
    }
  }, [alasanInput, alasanPekerjaanId, selectedHasilType, tanggalHarapanInput]);

  const toggleExpand = useCallback((id: number) => {
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  return (
    <div className="space-y-5">
      {/* Header + Tombol Pekerjaan Baru (langsung buka Slide-Over Sheet) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Re:Track</h1>
          <p className="text-sm text-muted-foreground">
            Kelola pekerjaan harian, proyek, dan kolaborasi Human Capital
          </p>
        </div>
        <Button onClick={() => setBuatSheetOpen(true)}>
          <Plus className="mr-1.5 size-4" />
          Pekerjaan Baru
        </Button>
      </div>

      {/* Tabs Filter Jenis — SELALU TAMPIL meski hasil filter kosong */}
      <Tabs
        value={jenisAktif}
        onValueChange={(v) => {
          const jenisBaru = v as JenisFilter;
          setJenisAktif(jenisBaru);
          navigasiFilter({ jenis: jenisBaru, halaman: 1 });
        }}
      >
        <TabsList variant="line" className="w-fit">
          {(Object.keys(JENIS_PEKERJAAN_CONFIG) as JenisFilter[]).map(
            (jenis) => {
              const config = JENIS_PEKERJAAN_CONFIG[jenis];
              const Icon = config.icon;
              return (
                <TabsTrigger key={jenis} value={jenis} className="gap-2">
                  <Icon className="size-4" />
                  {config.label}
                </TabsTrigger>
              );
            }
          )}
        </TabsList>
      </Tabs>

      {/* Search, Filter Baru, dan Urutkan — SELALU TAMPIL */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Cari pekerjaan..."
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-9 pr-8"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Hapus pencarian"
              onClick={() => handleSearchChange("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        {/* Filter & Urutkan */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Filter Hasil */}
          <Select
            value={hasilFilter}
            onValueChange={(v) => {
              if (!v) return;
              setHasilFilter(v);
              navigasiFilter({
                hasil: v === "semua" ? undefined : v,
                halaman: 1,
              });
            }}
          >
            <SelectTrigger className="w-[145px]">
              <SelectValue>
                {(val: string | null) =>
                  val ? (LABEL_FILTER_HASIL[val] ?? val) : "Semua Hasil"
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.entries(LABEL_FILTER_HASIL).map(([val, label]) => (
                <SelectItem key={val} value={val}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Filter Persetujuan */}
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              if (!v) return;
              setStatusFilter(v);
              navigasiFilter({
                status: v === "semua" ? undefined : v,
                halaman: 1,
              });
            }}
          >
            <SelectTrigger className="w-[165px]">
              <SelectValue>
                {(val: string | null) =>
                  val ? (LABEL_FILTER_STATUS[val] ?? val) : "Semua Persetujuan"
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.entries(LABEL_FILTER_STATUS).map(([val, label]) => (
                <SelectItem key={val} value={val}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Toggle Berulang Saja */}
          <Button
            type="button"
            variant={berulangSaja ? "default" : "outline"}
            size="sm"
            className="h-8 gap-1.5"
            onClick={() => {
              const next = !berulangSaja;
              setBerulangSaja(next);
              navigasiFilter({ berulang: next, halaman: 1 });
            }}
          >
            <Repeat className="size-3.5" />
            Berulang
          </Button>

          {/* Urutkan */}
          <Select
            value={sortOrder}
            onValueChange={(v) => {
              if (!v) return;
              setSortOrder(v);
              navigasiFilter({ urut: v, halaman: 1 });
            }}
          >
            <SelectTrigger className="w-[155px]">
              <SelectValue>
                {(val: string | null) =>
                  val ? (LABEL_URUT[val] ?? val) : "Terbaru"
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.entries(LABEL_URUT).map(([val, label]) => (
                <SelectItem key={val} value={val}>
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
              onClick={handleResetFilter}
            >
              <X className="mr-1 size-3.5" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectableIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm">
          <label className="flex cursor-pointer items-center gap-2 select-none">
            <Checkbox
              checked={allSelectableChecked}
              onCheckedChange={toggleSelectAll}
              aria-label="Pilih semua pekerjaan di halaman ini"
            />
            <span className="text-muted-foreground">
              {selectedIds.size > 0
                ? `${selectedIds.size} pekerjaan dipilih`
                : `Pilih semua (${selectableIds.length})`}
            </span>
          </label>

          {selectedIds.size > 0 && (
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedIds(new Set())}
              >
                Batal Pilih
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setBulkDeleteDialogOpen(true)}
                disabled={isPending}
              >
                <Trash2 className="mr-1.5 size-3.5" />
                Hapus ({selectedIds.size})
              </Button>
            </div>
          )}
        </div>
      )}

      {/* List atau Empty State (di bawah tabs & filter!) */}
      {pekerjaan.length === 0 ? (
        <Card>
          <CardContent className="py-12">
            <div className="flex flex-col items-center gap-3 text-center">
              <ClipboardList className="size-10 text-muted-foreground/70" />
              <div className="space-y-1">
                <p className="font-medium">Tidak ada pekerjaan</p>
                <CardDescription>
                  {adaFilterAktif
                    ? "Tidak ada pekerjaan yang cocok dengan filter yang dipilih."
                    : 'Klik "Pekerjaan Baru" untuk menambahkan pekerjaan pertama Anda.'}
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {adaFilterAktif && (
                  <Button variant="outline" onClick={handleResetFilter}>
                    Reset Filter
                  </Button>
                )}
                <Button onClick={() => setBuatSheetOpen(true)}>
                  <Plus className="mr-1 size-4" />
                  Pekerjaan Baru
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div
          className={`grid gap-4 transition-opacity ${isPending ? "opacity-60" : ""}`}
        >
          {pekerjaan.map((p) => {
            const isProyekOrKolaborasi =
              p.jenis === "proyek" || p.jenis === "kolaborasi";
            const isHarian = p.jenis === "harian";
            const isOwner = p.pembuat_id === profilId;
            const isExpanded = expandedItems.has(p.id);
            const hasTahap =
              isProyekOrKolaborasi && p.tahap && p.tahap.length > 0;
            const hasilConfig = p.hasil ? STATUS_HASIL_CONFIG[p.hasil] : null;
            const isChecked = selectedIds.has(p.id);

            return (
              <Card
                key={p.id}
                className={`overflow-hidden transition-colors ${
                  isChecked ? "border-primary/50 bg-primary/[0.02]" : ""
                }`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    {/* Checkbox untuk Bulk Delete (khusus pemilik) */}
                    {isOwner && (
                      <div className="pt-1">
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={() => toggleSelectItem(p.id)}
                          aria-label={`Pilih ${p.nama}`}
                        />
                      </div>
                    )}

                    {/* Left: Title & Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <button
                          type="button"
                          onClick={() => setDetailId(p.id)}
                          className="text-left font-medium hover:underline truncate cursor-pointer"
                        >
                          {p.nama}
                        </button>
                        {p.privat && (
                          <Lock className="size-3.5 text-muted-foreground shrink-0" />
                        )}
                        {p.status_persetujuan === "menunggu_persetujuan" && (
                          <Badge
                            variant="outline"
                            className="text-xs border-amber-500 text-amber-600"
                          >
                            Menunggu
                          </Badge>
                        )}
                        {p.status_persetujuan === "ditolak" && (
                          <Badge variant="destructive" className="text-xs">
                            Ditolak
                          </Badge>
                        )}
                        {p.seri_id && p.seri && (
                          <Badge
                            variant="outline"
                            className={`text-xs gap-1 ${
                              p.seri.aktif
                                ? "border-blue-500 text-blue-600"
                                : "border-muted text-muted-foreground"
                            }`}
                          >
                            <Repeat className="size-3" />
                            {p.seri.aktif ? "Berulang" : "Dihentikan"}
                          </Badge>
                        )}
                      </div>

                      {p.keterangan && (
                        <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                          {p.keterangan}
                        </p>
                      )}

                      {/* Meta info */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span className="capitalize font-medium">
                          {p.jenis}
                        </span>
                        <span>•</span>
                        <span>{formatTanggalSingkat(p.tanggal)}</span>
                        {p.profil?.nama && (
                          <>
                            <span>•</span>
                            <span>oleh {p.profil.nama}</span>
                          </>
                        )}
                        {p.penanggung_jawab?.nama &&
                          p.penanggung_jawab.id !== p.pembuat_id && (
                            <>
                              <span>•</span>
                              <span>PJ: {p.penanggung_jawab.nama}</span>
                            </>
                          )}
                      </div>

                      {/* Progress Bar for Proyek/Kolaborasi */}
                      {isProyekOrKolaborasi && p.persentase !== null && (
                        <div className="mt-3">
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-muted-foreground">
                              Progress
                            </span>
                            <span className="font-medium">
                              {p.tahap_selesai ?? 0}/{p.total_tahap ?? 0} tahap
                              ({p.persentase}%)
                            </span>
                          </div>
                          <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary transition-all duration-300"
                              style={{ width: `${p.persentase}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Expandable Tahap Accordion */}
                      {hasTahap && (
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() => toggleExpand(p.id)}
                            className="flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                          >
                            {isExpanded ? (
                              <>
                                <ChevronUp className="size-3.5" />
                                Sembunyikan Tahap ({p.tahap!.length})
                              </>
                            ) : (
                              <>
                                <ChevronDown className="size-3.5" />
                                Lihat Tahap ({p.tahap!.length})
                              </>
                            )}
                          </button>

                          {isExpanded && (
                            <div className="mt-2 space-y-2 border-l-2 border-muted pl-3">
                              {p.tahap!.map((tahap) => {
                                const statusConfig =
                                  STATUS_TAHAP_CONFIG[tahap.status] ?? {
                                    icon: CircleDot,
                                    color: "text-muted-foreground",
                                    label: tahap.status,
                                  };
                                const StatusIcon = statusConfig.icon;
                                return (
                                  <div
                                    key={tahap.id}
                                    className="flex items-center justify-between gap-2 text-xs py-1"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <StatusIcon
                                        className={`size-3.5 shrink-0 ${statusConfig.color}`}
                                      />
                                      <span className="truncate">
                                        {tahap.nama}
                                      </span>
                                    </div>
                                    <Badge
                                      variant="outline"
                                      className="text-[10px] shrink-0"
                                    >
                                      {statusConfig.label}
                                    </Badge>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-1 shrink-0">
                      {/* Quick Status Dropdown for Harian */}
                      {isHarian && isOwner && (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant={
                                  p.hasil === "selesai" ? "default" : "outline"
                                }
                                size="sm"
                                className="h-8 gap-1.5 text-xs"
                                style={
                                  hasilConfig
                                    ? {
                                        backgroundColor:
                                          hasilConfig.backgroundColor,
                                        color: hasilConfig.color,
                                      }
                                    : undefined
                                }
                                disabled={updatingHasilId === p.id}
                              >
                                {hasilConfig ? (
                                  <>
                                    <hasilConfig.icon className="size-3.5" />
                                    {hasilConfig.label}
                                  </>
                                ) : (
                                  "Set Hasil"
                                )}
                                <ChevronDown className="size-3" />
                              </Button>
                            }
                          />
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() =>
                                handleUpdateHasilLangsung(p.id, "belum_mulai")
                              }
                            >
                              <Circle className="size-4 mr-2 text-muted-foreground" />
                              Belum Mulai
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                handleUpdateHasilLangsung(p.id, "selesai")
                              }
                            >
                              <CheckCircle2 className="size-4 mr-2 text-green-600" />
                              Selesai
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                handleBukaDialogAlasan(p.id, "tertunda")
                              }
                            >
                              <RotateCcw className="size-4 mr-2 text-amber-600" />
                              Tertunda
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                handleBukaDialogAlasan(p.id, "dibatalkan")
                              }
                            >
                              <XCircle className="size-4 mr-2 text-red-600" />
                              Dibatalkan
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}

                      {/* Status Badge for Harian (Non-owner) */}
                      {isHarian && !isOwner && hasilConfig && (
                        <Badge
                          variant="outline"
                          className="text-xs gap-1"
                          style={{
                            backgroundColor: hasilConfig.backgroundColor,
                            color: hasilConfig.color,
                          }}
                        >
                          <hasilConfig.icon className="size-3" />
                          {hasilConfig.label}
                        </Badge>
                      )}

                      {/* More Menu */}
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                            >
                              <svg
                                className="size-4"
                                fill="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <circle cx="12" cy="6" r="2" />
                                <circle cx="12" cy="12" r="2" />
                                <circle cx="12" cy="18" r="2" />
                              </svg>
                            </Button>
                          }
                        />
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            className="cursor-pointer"
                            onClick={() => setDetailId(p.id)}
                          >
                            <Eye className="size-4 mr-2" />
                            Lihat Detail
                          </DropdownMenuItem>
                          {isOwner && (
                            <>
                              <DropdownMenuItem
                                className="cursor-pointer"
                                onClick={() => setEditId(p.id)}
                              >
                                <Pencil className="size-4 mr-2" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-destructive cursor-pointer"
                                onClick={() => {
                                  setSelectedPekerjaan(p);
                                  setDeleteDialogOpen(true);
                                }}
                              >
                                <Trash2 className="size-4 mr-2" />
                                Hapus
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalHalaman > 1 && (
        <div className="pt-2">
          <Pagination
            halaman={pagination.halaman}
            totalHalaman={pagination.totalHalaman}
            total={pagination.total}
            ukuranHalaman={pagination.ukuranHalaman}
            onHalamanChange={(page) => navigasiFilter({ halaman: page })}
            onUkuranHalamanChange={() => {}}
          />
        </div>
      )}

      {/* Slide-Over Sheets: Buat, Detail, Edit */}
      <SheetBuatPekerjaan
        open={buatSheetOpen}
        onOpenChange={setBuatSheetOpen}
        kategori={kategori}
        pengguna={pengguna}
        currentUserId={profilId}
        onSuccess={() => router.refresh()}
      />

      <SheetDetailPekerjaan
        pekerjaanId={detailId}
        open={detailId !== null}
        onOpenChange={(open) => {
          if (!open) setDetailId(null);
        }}
        profilId={profilId}
        onEdit={(id) => setEditId(id)}
      />

      <SheetEditPekerjaan
        pekerjaanId={editId}
        open={editId !== null}
        onOpenChange={(open) => {
          if (!open) setEditId(null);
        }}
        kategori={kategori}
        pengguna={pengguna}
        currentUserId={profilId}
        onSuccess={() => router.refresh()}
      />

      {/* Delete Single Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus Pekerjaan?</DialogTitle>
            <DialogDescription>
              Anda yakin ingin menghapus pekerjaan &quot;
              {selectedPekerjaan?.nama}&quot;? Tindakan ini tidak dapat
              dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isPending}
            >
              {isPending ? "Menghapus..." : "Hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Delete Confirmation Dialog */}
      <Dialog
        open={bulkDeleteDialogOpen}
        onOpenChange={setBulkDeleteDialogOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus {selectedIds.size} Pekerjaan?</DialogTitle>
            <DialogDescription>
              Semua pekerjaan yang Anda pilih ({selectedIds.size} item) akan
              dihapus dari daftar Re:Track.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setBulkDeleteDialogOpen(false)}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={handleBulkDelete}
              disabled={isPending}
            >
              {isPending ? "Menghapus..." : `Hapus ${selectedIds.size} Item`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Alasan untuk Tertunda/Dibatalkan */}
      <Dialog open={alasanDialogOpen} onOpenChange={setAlasanDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedHasilType === "tertunda"
                ? "Tandai Tertunda"
                : "Tandai Dibatalkan"}
            </DialogTitle>
            <DialogDescription>
              {selectedHasilType === "tertunda"
                ? "Silakan masukkan alasan mengapa pekerjaan ini tertunda dan tanggal penyelesaian yang diharapkan."
                : "Silakan masukkan alasan mengapa pekerjaan ini dibatalkan."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="alasan">
                Alasan <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="alasan"
                placeholder={
                  selectedHasilType === "tertunda"
                    ? "Contoh: Menunggu dokumen dari divisi lain..."
                    : "Contoh: Prioritas berubah..."
                }
                value={alasanInput}
                onChange={(e) => setAlasanInput(e.target.value)}
                rows={3}
              />
            </div>

            {selectedHasilType === "tertunda" && (
              <div className="space-y-2">
                <Label htmlFor="tanggalHarapan">
                  Tanggal Penyelesaian yang Diharapkan{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="tanggalHarapan"
                  type="date"
                  value={tanggalHarapanInput}
                  onChange={(e) => setTanggalHarapanInput(e.target.value)}
                  min={tanggalHariIniWita()}
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setAlasanDialogOpen(false)}
            >
              Batal
            </Button>
            <Button
              onClick={handleSubmitAlasan}
              disabled={updatingHasilId !== null}
            >
              {updatingHasilId !== null ? "Menyimpan..." : "Simpan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

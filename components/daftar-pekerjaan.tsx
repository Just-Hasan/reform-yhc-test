"use client";

/**
 * Halaman Daftar Pekerjaan dengan Search, Sort, Pagination, dan Tabs Filter
 */

import { useState, useCallback, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Pagination } from "@/components/ui/pagination";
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
import { toast } from "sonner";
import { formatTanggalSingkat } from "@/lib/tanggal";
import { hapusPekerjaan } from "@/lib/actions/pekerjaan";

interface Tahap {
  id: number;
  nama: string;
  status: string;
  urutan: number;
  tanggal_mulai: string | null;
  tanggal: string | null;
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
  filterAwal?: {
    pencarian?: string;
    urut?: string;
    halaman?: number;
    jenis?: string;
  };
}

const STATUS_TAHAP_CONFIG: Record<string, { icon: React.ComponentType<{ className?: string }>; color: string; label: string }> = {
  belum_mulai: { icon: Circle, color: "text-muted-foreground", label: "Belum Mulai" },
  sedang_jalan: { icon: Clock, color: "text-blue-500", label: "Sedang Jalan" },
  tertunda: { icon: RotateCcw, color: "text-yellow-500", label: "Tertunda" },
  selesai: { icon: CheckCircle2, color: "text-green-500", label: "Selesai" },
  dibatalkan: { icon: XCircle, color: "text-red-500", label: "Dibatalkan" },
};

// Konfigurasi jenis pekerjaan untuk tabs
const JENIS_PEKERJAAN_CONFIG = {
  semua: { icon: ClipboardList, label: "Semua" },
  harian: { icon: CalendarDays, label: "Harian" },
  proyek: { icon: Briefcase, label: "Proyek" },
  kolaborasi: { icon: Users, label: "Kolaborasi" },
} as const;

type JenisFilter = keyof typeof JENIS_PEKERJAAN_CONFIG;

export function DaftarPekerjaan({
  pekerjaanAwal,
  profilId,
  filterAwal = {},
}: DaftarPekerjaanProps) {
  const [pekerjaan, setPekerjaan] = useState<Pekerjaan[]>(pekerjaanAwal.pekerjaan);
  const [pagination, setPagination] = useState({
    total: pekerjaanAwal.total,
    halaman: pekerjaanAwal.halaman,
    ukuranHalaman: pekerjaanAwal.ukuranHalaman,
    totalHalaman: pekerjaanAwal.totalHalaman,
  });
  const [filters, setFilters] = useState(filterAwal);
  const [jenisAktif, setJenisAktif] = useState<JenisFilter>(
    (filterAwal.jenis as JenisFilter) ?? "semua"
  );

  const [searchQuery, setSearchQuery] = useState(filterAwal.pencarian ?? "");
  const [sortOrder, setSortOrder] = useState(filterAwal.urut ?? "terbaru");
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set());

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedPekerjaan, setSelectedPekerjaan] = useState<Pekerjaan | null>(null);
  const [isPending, startTransition] = useTransition();

  // Filter change handler
  const handleFilterChange = useCallback(
    (newFilters: typeof filters, newJenis?: JenisFilter) => {
      setFilters(newFilters);
      if (newJenis) setJenisAktif(newJenis);
      startTransition(async () => {
        const params = new URLSearchParams();
        if (newFilters.pencarian) params.set("q", newFilters.pencarian);
        if (newFilters.urut && newFilters.urut !== "terbaru") params.set("sort", newFilters.urut);
        if (newFilters.halaman && newFilters.halaman > 1) params.set("page", String(newFilters.halaman));
        const activeJenis = newJenis ?? jenisAktif;
        if (activeJenis && activeJenis !== "semua") params.set("jenis", activeJenis);

        // Refresh the page with new filters
        const url = `/pekerjaan${params.toString() ? `?${params.toString()}` : ""}`;
        window.location.href = url;
      });
    },
    [jenisAktif]
  );

  // Search handler with debounce
  const handleSearch = useCallback(
    (query: string) => {
      setSearchQuery(query);
      const timeoutId = setTimeout(() => {
        handleFilterChange(
          {
            ...filters,
            pencarian: query || undefined,
            halaman: 1, // Reset to first page on search
          },
          jenisAktif
        );
      }, 300);
      return () => clearTimeout(timeoutId);
    },
    [filters, handleFilterChange, jenisAktif]
  );

  // Sort handler
  const handleSort = useCallback(
    (sort: string) => {
      setSortOrder(sort);
      handleFilterChange(
        {
          ...filters,
          urut: sort,
          halaman: 1,
        },
        jenisAktif
      );
    },
    [filters, handleFilterChange, jenisAktif]
  );

  // Jenis filter handler (tabs)
  const handleJenisChange = useCallback(
    (jenis: JenisFilter) => {
      setJenisAktif(jenis);
      handleFilterChange(
        {
          ...filters,
          halaman: 1,
        },
        jenis
      );
    },
    [filters, handleFilterChange]
  );

  // Pagination handler
  const handlePageChange = useCallback(
    (page: number) => {
      handleFilterChange(
        {
          ...filters,
          halaman: page,
        },
        jenisAktif
      );
    },
    [filters, handleFilterChange, jenisAktif]
  );

  // Delete handler
  const handleDelete = useCallback(async () => {
    if (!selectedPekerjaan) return;

    const hasil = await hapusPekerjaan(selectedPekerjaan.id);

    if (hasil.berhasil) {
      toast.success(hasil.pesan ?? "Pekerjaan berhasil dihapus!");
      setDeleteDialogOpen(false);
      // Refresh page
      window.location.reload();
    } else {
      toast.error(hasil.galat);
    }
  }, [selectedPekerjaan]);

  // Toggle expand/collapse for tahap accordion
  const toggleExpand = useCallback((id: number) => {
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  if (pekerjaan.length === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="flex flex-col items-center gap-3 text-center">
            <ClipboardList className="size-10 text-muted-foreground" />
            <div>
              <p className="font-medium">Belum ada pekerjaan</p>
              <CardDescription>
                {searchQuery || jenisAktif !== "semua"
                  ? "Tidak ada pekerjaan yang cocok dengan pencarian Anda"
                  : "Klik \"Pekerjaan Baru\" untuk menambahkan pekerjaan pertama Anda"}
              </CardDescription>
            </div>
            {!searchQuery && jenisAktif === "semua" && (
              <Link href="/pekerjaan/baru">
                <Button>
                  <Plus className="size-4 mr-1" />
                  Pekerjaan Baru
                </Button>
              </Link>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Tabs Filter by Jenis */}
      <Tabs value={jenisAktif} onValueChange={(v) => handleJenisChange(v as JenisFilter)}>
        <TabsList variant="line" className="w-fit">
          {(Object.keys(JENIS_PEKERJAAN_CONFIG) as JenisFilter[]).map((jenis) => {
            const config = JENIS_PEKERJAAN_CONFIG[jenis];
            const Icon = config.icon;
            return (
              <TabsTrigger key={jenis} value={jenis} className="gap-2">
                <Icon className="size-4" />
                {config.label}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>

      {/* Search and Sort Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <input
            type="search"
            placeholder="Cari pekerjaan..."
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            className="h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 pl-9 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-3 focus:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
          />
          <svg
            className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>

        {/* Sort Dropdown */}
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Urutkan:</span>
          <select
            value={sortOrder}
            onChange={(e) => handleSort(e.target.value)}
            className="h-9 rounded-lg border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
          >
            <option value="terbaru">Terbaru</option>
            <option value="terlama">Terlama</option>
            <option value="nama_asc">Nama A-Z</option>
            <option value="nama_desc">Nama Z-A</option>
          </select>
        </div>
      </div>

      {/* List */}
      <div className="grid gap-4">
        {pekerjaan.map((p) => {
          const isProyekOrKolaborasi = p.jenis === "proyek" || p.jenis === "kolaborasi";
          const isOwner = p.pembuat_id === profilId;
          const isExpanded = expandedItems.has(p.id);
          const hasTahap = isProyekOrKolaborasi && p.tahap && p.tahap.length > 0;

          return (
            <Card key={p.id} className="overflow-hidden">
              <CardContent className="p-0">
                {/* Main Row */}
                <div className="flex items-start justify-between gap-4 p-4">
                  <Link href={`/pekerjaan/${p.id}`} className="block flex-1 min-w-0">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        {isProyekOrKolaborasi ? (
                          <CircleDot className="size-4 text-muted-foreground shrink-0" />
                        ) : (
                          <ClipboardList className="size-4 text-muted-foreground shrink-0" />
                        )}
                        <h3 className="font-medium truncate">{p.nama}</h3>
                        {p.privat && (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                            <Lock className="size-3" />
                          </span>
                        )}
                      </div>
                      {p.keterangan && (
                        <p className="text-sm text-muted-foreground line-clamp-1">
                          {p.keterangan}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span>{p.profil?.nama ?? "Unknown"}</span>
                        <span>-</span>
                        <span>{formatTanggalSingkat(p.tanggal)}</span>
                        <span>-</span>
                        <Badge variant="secondary" className="text-xs">{p.jenis}</Badge>
                        <Badge
                          variant={
                            p.status_persetujuan === "disetujui" ? "default" :
                            p.status_persetujuan === "menunggu_persetujuan" ? "outline" :
                            p.status_persetujuan === "ditolak" ? "destructive" :
                            p.status_persetujuan === "dikembalikan" ? "destructive" :
                            "secondary"
                          }
                          className="text-xs"
                        >
                          {p.status_persetujuan}
                        </Badge>
                      </div>

                      {/* Progress Bar for Proyek/Kolaborasi */}
                      {isProyekOrKolaborasi && p.total_tahap !== null && p.total_tahap > 0 && (
                        <div className="mt-2 space-y-1">
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>
                              {p.tahap_selesai ?? 0} dari {p.total_tahap} tahap
                              {p.persentase !== null && ` (${p.persentase}%)`}
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                            <div
                              className="h-full rounded-full bg-primary transition-all"
                              style={{ width: `${p.persentase ?? 0}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </Link>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    {/* Expand/Collapse for proyek with tahap */}
                    {hasTahap && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={(e) => {
                          e.preventDefault();
                          toggleExpand(p.id);
                        }}
                      >
                        {isExpanded ? (
                          <ChevronUp className="size-4" />
                        ) : (
                          <ChevronDown className="size-4" />
                        )}
                      </Button>
                    )}

                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <svg className="size-4" fill="currentColor" viewBox="0 0 24 24">
                              <circle cx="12" cy="6" r="2" />
                              <circle cx="12" cy="12" r="2" />
                              <circle cx="12" cy="18" r="2" />
                            </svg>
                          </Button>
                        }
                      />
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          render={
                            <Link href={`/pekerjaan/${p.id}`} className="flex items-center cursor-pointer">
                              <Eye className="size-4 mr-2" />
                              Lihat
                            </Link>
                          }
                        />
                        {isOwner && (
                          <>
                            <DropdownMenuItem
                              render={
                                <Link href={`/pekerjaan/${p.id}/edit`} className="flex items-center cursor-pointer">
                                  <Pencil className="size-4 mr-2" />
                                  Edit
                                </Link>
                              }
                            />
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

                {/* Tahap Accordion */}
                {hasTahap && isExpanded && (
                  <div className="border-t bg-muted/30">
                    <div className="p-4 space-y-2">
                      <h4 className="text-xs font-medium text-muted-foreground uppercase">
                        Tahap
                      </h4>
                      {p.tahap!.map((tahap) => {
                        const config = STATUS_TAHAP_CONFIG[tahap.status] ?? STATUS_TAHAP_CONFIG.belum_mulai;
                        const StatusIcon = config.icon;

                        return (
                          <div
                            key={tahap.id}
                            className="flex items-center justify-between py-2 px-3 bg-background rounded-md"
                          >
                            <div className="flex items-center gap-2">
                              <StatusIcon className={`size-4 ${config.color}`} />
                              <span className="text-sm">{tahap.nama}</span>
                            </div>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground">
                              {tahap.tanggal_mulai && (
                                <span>{formatTanggalSingkat(tahap.tanggal_mulai)}</span>
                              )}
                              {tahap.tanggal && (
                                <>
                                  <span>-</span>
                                  <span>{formatTanggalSingkat(tahap.tanggal)}</span>
                                </>
                              )}
                              <Badge variant="secondary" className="text-xs">
                                {config.label}
                              </Badge>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Pagination */}
      <Pagination
        halaman={pagination.halaman}
        totalHalaman={pagination.totalHalaman}
        total={pagination.total}
        ukuranHalaman={pagination.ukuranHalaman}
        onHalamanChange={handlePageChange}
        onUkuranHalamanChange={(ukuran) => {
          handleFilterChange(
            {
              ...filters,
              halaman: 1,
            },
            jenisAktif
          );
        }}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus Pekerjaan</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menghapus pekerjaan &quot;{selectedPekerjaan?.nama}&quot;? Tindakan ini tidak dapat dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isPending}>
              {isPending ? "Menghapus..." : "Hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

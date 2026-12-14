"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CalendarPlus,
  ExternalLink,
  Loader2,
  Lock,
  Pencil,
  Repeat,
  Tag,
  User,
  Users,
} from "lucide-react";
import { toast } from "sonner";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { TahapList } from "./tahap-list";
import {
  ambilDetailPekerjaanAction,
  masukkanPekerjaanKeKalender,
} from "@/lib/actions/pekerjaan";
import { formatTanggalSingkat } from "@/lib/tanggal";

const LABEL_JENIS: Record<string, string> = {
  harian: "Harian",
  proyek: "Proyek",
  kolaborasi: "Kolaborasi",
};

const LABEL_PERSETUJUAN: Record<
  string,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  disetujui: { label: "Disetujui", variant: "default" },
  menunggu_persetujuan: { label: "Menunggu Persetujuan", variant: "secondary" },
  ditolak: { label: "Ditolak", variant: "destructive" },
};

const LABEL_HASIL: Record<string, string> = {
  belum_mulai: "Belum Mulai",
  selesai: "Selesai",
  tertunda: "Tertunda",
  dibatalkan: "Dibatalkan",
};

interface SheetDetailPekerjaanProps {
  pekerjaanId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profilId: string;
  onEdit?: (id: number) => void;
}

type DetailData = NonNullable<
  Extract<
    Awaited<ReturnType<typeof ambilDetailPekerjaanAction>>,
    { berhasil: true }
  >["data"]
>;

export function SheetDetailPekerjaan({
  pekerjaanId,
  open,
  onOpenChange,
  profilId,
  onEdit,
}: SheetDetailPekerjaanProps) {
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [detail, setDetail] = useState<DetailData | null>(null);

  // Dialog masukkan ke Kalender Kegiatan
  const [kalenderDialogOpen, setKalenderDialogOpen] = useState(false);
  const [kalTanggal, setKalTanggal] = useState("");
  const [kalJamMulai, setKalJamMulai] = useState("09:00");
  const [kalJamSelesai, setKalJamSelesai] = useState("10:00");
  const [kalJenis, setKalJenis] = useState<"offline" | "online">("offline");
  const [kalLokasi, setKalLokasi] = useState("Kantor Yayasan Hasnur Centre");
  const [kalLink, setKalLink] = useState("");
  const [sedangKirimKalender, setSedangKirimKalender] = useState(false);

  const bukaDialogKalender = () => {
    if (!detail) return;
    setKalTanggal(detail.tanggal);
    setKalJamMulai("09:00");
    setKalJamSelesai("10:00");
    setKalJenis("offline");
    setKalLokasi("Kantor Yayasan Hasnur Centre");
    setKalLink("");
    setKalenderDialogOpen(true);
  };

  const handleMasukkanKalender = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setSedangKirimKalender(true);
    const res = await masukkanPekerjaanKeKalender(detail.id, {
      tanggal: kalTanggal || detail.tanggal,
      jam_mulai: kalJamMulai,
      jam_selesai: kalJamSelesai,
      jenis: kalJenis,
      lokasi: kalJenis === "offline" ? kalLokasi : null,
      link_online: kalJenis === "online" ? kalLink || null : null,
    });
    setSedangKirimKalender(false);
    if (!res.berhasil) {
      toast.error(res.galat);
      return;
    }
    toast.success(res.pesan ?? "Pekerjaan dimasukkan ke Kalender Kegiatan!");
    setKalenderDialogOpen(false);
  };

  const muatDetail = useCallback(async (id: number) => {
    setMemuat(true);
    setGalat(null);
    const res = await ambilDetailPekerjaanAction(id);
    setMemuat(false);
    if (!res.berhasil || !res.data) {
      setGalat(res.berhasil ? "Pekerjaan tidak ditemukan" : res.galat);
      setDetail(null);
      return;
    }
    setDetail(res.data);
  }, []);

  useEffect(() => {
    if (open && pekerjaanId) {
      void muatDetail(pekerjaanId);
    }
  }, [open, pekerjaanId, muatDetail]);

  const isOwner = detail?.pembuat_id === profilId;
  const persetujuan = detail
    ? (LABEL_PERSETUJUAN[detail.status_persetujuan] ?? {
        label: detail.status_persetujuan,
        variant: "outline" as const,
      })
    : null;

  return (
    <>
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full gap-0 p-0 data-[side=right]:sm:max-w-2xl"
      >
        <SheetHeader className="border-b px-6 py-4 pr-12">
          <SheetTitle className="line-clamp-2 text-lg">
            {memuat ? "Memuat detail..." : (detail?.nama ?? "Detail Pekerjaan")}
          </SheetTitle>
          <SheetDescription className="flex flex-wrap items-center gap-2 pt-1">
            {detail && (
              <>
                <Badge variant="outline">
                  {LABEL_JENIS[detail.jenis] ?? detail.jenis}
                </Badge>
                {persetujuan && (
                  <Badge variant={persetujuan.variant}>{persetujuan.label}</Badge>
                )}
                {detail.jenis === "harian" && detail.hasil && (
                  <Badge variant="secondary">
                    {LABEL_HASIL[detail.hasil] ?? detail.hasil}
                  </Badge>
                )}
                {detail.seri_id && (
                  <Badge variant="outline" className="gap-1">
                    <Repeat className="size-3" />
                    Berulang
                  </Badge>
                )}
                {detail.privat && (
                  <Badge variant="outline" className="gap-1">
                    <Lock className="size-3" />
                    Privat
                  </Badge>
                )}
              </>
            )}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {memuat ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Skeleton className="h-16 rounded-lg" />
                <Skeleton className="h-16 rounded-lg" />
              </div>
              <Skeleton className="h-24 rounded-lg" />
              <Skeleton className="h-48 rounded-lg" />
            </div>
          ) : galat ? (
            <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
              {galat}
            </div>
          ) : detail ? (
            <div className="space-y-6">
              {/* Tombol Aksi Cepat */}
              <div className="flex flex-wrap items-center gap-2">
                {isOwner && onEdit && (
                  <Button
                    size="sm"
                    onClick={() => {
                      onOpenChange(false);
                      onEdit(detail.id);
                    }}
                  >
                    <Pencil className="mr-1.5 size-3.5" />
                    Edit Pekerjaan
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={bukaDialogKalender}
                >
                  <CalendarPlus className="mr-1.5 size-3.5" />
                  Masukkan ke Kalender
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  nativeButton={false}
                  render={<Link href={`/pekerjaan/${detail.id}`} />}
                >
                  <ExternalLink className="mr-1.5 size-3.5" />
                  Buka Halaman Penuh
                </Button>
              </div>

              {/* Metadata Grid */}
              <div className="grid gap-3 rounded-xl border bg-muted/30 p-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <User className="size-3.5" /> Pembuat
                  </p>
                  <p className="text-sm font-medium">
                    {detail.profil?.nama ?? "—"}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <User className="size-3.5" /> Penanggung Jawab
                  </p>
                  <p className="text-sm font-medium">
                    {detail.penanggung_jawab?.nama ?? "—"}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Calendar className="size-3.5" />
                    {detail.jenis === "harian" ? "Tanggal" : "Tanggal Mulai"}
                  </p>
                  <p className="text-sm font-medium">
                    {formatTanggalSingkat(detail.tanggal)}
                  </p>
                </div>

                {detail.tanggal_selesai && (
                  <div className="space-y-1">
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Calendar className="size-3.5" /> Target Selesai
                    </p>
                    <p className="text-sm font-medium">
                      {formatTanggalSingkat(detail.tanggal_selesai)}
                    </p>
                  </div>
                )}

                {detail.jenis === "kolaborasi" && detail.pihak_kolaborator && (
                  <div className="space-y-1 sm:col-span-2">
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Users className="size-3.5" /> Pihak Kolaborator
                    </p>
                    <p className="text-sm font-medium">
                      {detail.pihak_kolaborator}
                      {detail.lingkup ? ` (${detail.lingkup})` : ""}
                    </p>
                  </div>
                )}
              </div>

              {/* Keterangan */}
              {detail.keterangan && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Keterangan
                  </h3>
                  <p className="whitespace-pre-line rounded-lg border bg-card p-3.5 text-sm leading-relaxed">
                    {detail.keterangan}
                  </p>
                </div>
              )}

              {/* Alasan & Tanggal Harapan (untuk harian tertunda/dibatalkan) */}
              {(detail.alasan || detail.tanggal_harapan) && (
                <div className="space-y-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3.5 text-sm">
                  {detail.alasan && (
                    <div>
                      <span className="font-medium">Alasan: </span>
                      <span>{detail.alasan}</span>
                    </div>
                  )}
                  {detail.tanggal_harapan && (
                    <div className="text-xs text-muted-foreground">
                      Target penyelesaian diharapkan:{" "}
                      <span className="font-medium text-foreground">
                        {formatTanggalSingkat(detail.tanggal_harapan)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Catatan Persetujuan */}
              {detail.catatan_persetujuan && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Catatan Persetujuan
                  </h3>
                  <p className="rounded-lg bg-muted p-3 text-sm">
                    {detail.catatan_persetujuan}
                  </p>
                </div>
              )}

              {/* Kategori & Kolaborator */}
              {(detail.kategori.length > 0 || detail.kolaborator.length > 0) && (
                <div className="space-y-3">
                  {detail.kategori.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <Tag className="size-3.5" /> Kategori
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {detail.kategori.map((k) => (
                          <Badge key={k.kategori_id} variant="secondary">
                            {k.kategori?.nama ?? `#${k.kategori_id}`}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {detail.kolaborator.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <Users className="size-3.5" /> Kolaborator Internal
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {detail.kolaborator.map((k) => (
                          <Badge key={k.profil_id} variant="outline">
                            {k.profil?.nama ?? "Pengguna"}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tahap untuk proyek/kolaborasi */}
              {detail.jenis !== "harian" && (
                <>
                  <Separator />
                  <div className="space-y-3">
                    {detail.total_tahap !== null && detail.total_tahap > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>Progress Keseluruhan</span>
                          <span className="font-medium text-foreground">
                            {detail.tahap_selesai ?? 0}/{detail.total_tahap} tahap (
                            {detail.persentase ?? 0}%)
                          </span>
                        </div>
                        <Progress value={detail.persentase ?? 0} className="h-2" />
                      </div>
                    )}
                    <TahapList
                      tahap={detail.tahap}
                      pekerjaanId={detail.id}
                      canEdit={isOwner}
                      seriId={detail.seri_id}
                    />
                  </div>
                </>
              )}
            </div>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>

    <Dialog open={kalenderDialogOpen} onOpenChange={setKalenderDialogOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Masukkan ke Kalender Kegiatan</DialogTitle>
          <DialogDescription>
            Jadwalkan pekerjaan <strong>{detail?.nama}</strong> agar tampil di
            Kalender Kegiatan HC.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleMasukkanKalender} className="space-y-3.5">
          <div className="space-y-1">
            <Label htmlFor="sd-kal-tgl">Tanggal</Label>
            <Input
              id="sd-kal-tgl"
              type="date"
              value={kalTanggal}
              onChange={(e) => setKalTanggal(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="sd-kal-mulai">Jam Mulai</Label>
              <Input
                id="sd-kal-mulai"
                type="time"
                value={kalJamMulai}
                onChange={(e) => setKalJamMulai(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sd-kal-selesai">Jam Selesai</Label>
              <Input
                id="sd-kal-selesai"
                type="time"
                value={kalJamSelesai}
                onChange={(e) => setKalJamSelesai(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label>Jenis Kegiatan</Label>
            <Select
              value={kalJenis}
              onValueChange={(v) =>
                v && setKalJenis(v as "offline" | "online")
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {(val: string | null) =>
                    val === "online" ? "Online" : "Offline"
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="offline">Offline</SelectItem>
                <SelectItem value="online">Online</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {kalJenis === "offline" ? (
            <div className="space-y-1">
              <Label htmlFor="sd-kal-lok">Lokasi *</Label>
              <Input
                id="sd-kal-lok"
                value={kalLokasi}
                onChange={(e) => setKalLokasi(e.target.value)}
                placeholder="Contoh: Ruang Rapat / Kantor YHC"
                required
              />
            </div>
          ) : (
            <div className="space-y-1">
              <Label htmlFor="sd-kal-link">Tautan Meeting (Opsional)</Label>
              <Input
                id="sd-kal-link"
                type="url"
                value={kalLink}
                onChange={(e) => setKalLink(e.target.value)}
                placeholder="https://zoom.us/j/..."
              />
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setKalenderDialogOpen(false)}
              disabled={sedangKirimKalender}
            >
              Batal
            </Button>
            <Button type="submit" disabled={sedangKirimKalender}>
              {sedangKirimKalender ? (
                <>
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <CalendarPlus className="mr-1.5 size-4" />
                  Masukkan ke Kalender
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    </>
  );
}

"use client";

/**
 * Daftar Siklus Penilaian 360° dengan progres, status, salin tautan publik, dan aksi cepat.
 */

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Copy,
  ExternalLink,
  Rocket,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  deploySiklus360,
  hapusSiklusRancangan360,
} from "@/lib/actions/kinerja-360-siklus";
import type { RingkasanSiklusItem } from "@/lib/360/queries";
import { LABEL_STATUS_SIKLUS, type StatusSiklus360 } from "@/lib/360/types";

const VARIANT_STATUS: Record<
  StatusSiklus360,
  "default" | "secondary" | "outline" | "destructive"
> = {
  rancangan: "outline",
  berjalan: "default",
  terkunci: "secondary",
  selesai: "secondary",
};

export function DaftarSiklus360({
  daftar,
}: {
  daftar: RingkasanSiklusItem[];
}) {
  const router = useRouter();
  const [sedangProses, startTransition] = useTransition();
  const [hapusTarget, setHapusTarget] = useState<{
    id: string;
    nama: string;
  } | null>(null);
  const [deployTarget, setDeployTarget] = useState<{
    id: string;
    nama: string;
  } | null>(null);

  const handleSalinTautan = async (token: string) => {
    const url = `${window.location.origin}/360/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Tautan publik 360° disalin ke clipboard.");
    } catch {
      toast.error("Gagal menyalin tautan.");
    }
  };

  if (daftar.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
          <Users className="size-10 text-muted-foreground/60" />
          <div className="space-y-1">
            <p className="font-medium">Belum ada siklus Penilaian 360°</p>
            <p className="text-sm text-muted-foreground">
              Buat siklus pertama melalui Wizard 4 Langkah untuk menentukan
              peserta, bobot kelompok, dan matriks penilai.
            </p>
          </div>
          <Button
            nativeButton={false}
            render={<Link href="/kinerja/360/siklus/baru" />}
          >
            Buat Siklus Pertama
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {daftar.map((item) => {
        const { siklus } = item;
        const persen =
          item.penugasan_total > 0
            ? Math.round((item.penugasan_terkirim / item.penugasan_total) * 100)
            : 0;

        return (
          <Card key={siklus.id} className="flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <CardTitle className="text-base leading-snug">
                    <Link
                      href={`/kinerja/360/siklus/${siklus.id}`}
                      className="hover:text-primary hover:underline"
                    >
                      {siklus.nama}
                    </Link>
                  </CardTitle>
                  <CardDescription className="truncate text-xs">
                    {item.instrumen_nama ?? "Instrumen belum dipilih"}
                  </CardDescription>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Badge variant={VARIANT_STATUS[siklus.status]}>
                    {LABEL_STATUS_SIKLUS[siklus.status]}
                  </Badge>
                  {siklus.hasil_dibuka && (
                    <Badge variant="secondary" className="text-[10px]">
                      Hasil Dibuka
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/40 p-2.5 text-center text-xs">
                <div>
                  <p className="text-muted-foreground">Peserta</p>
                  <p className="text-base font-bold tabular-nums">
                    {item.jumlah_peserta}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Penilai Unik</p>
                  <p className="text-base font-bold tabular-nums">
                    {item.jumlah_penilai}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Terkirim</p>
                  <p className="text-base font-bold tabular-nums">
                    {item.penugasan_terkirim}/{item.penugasan_total}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">
                    Progres Pengisian ({item.penugasan_draf} draf)
                  </span>
                  <span className="font-semibold tabular-nums">{persen}%</span>
                </div>
                <Progress value={persen} />
              </div>

              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar className="size-3.5 shrink-0" />
                <span>
                  Tautan aktif: {siklus.tautan_mulai} s.d. {siklus.tautan_akhir}{" "}
                  (WITA)
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {siklus.status === "rancangan" ? (
                    <>
                      <Button
                        type="button"
                        size="xs"
                        disabled={sedangProses}
                        onClick={() =>
                          setDeployTarget({ id: siklus.id, nama: siklus.nama })
                        }
                      >
                        <Rocket className="mr-1 size-3.5" />
                        Deploy
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        className="text-destructive hover:text-destructive"
                        disabled={sedangProses}
                        onClick={() =>
                          setHapusTarget({ id: siklus.id, nama: siklus.nama })
                        }
                      >
                        <Trash2 className="mr-1 size-3.5" />
                        Hapus
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => handleSalinTautan(siklus.token_publik)}
                      >
                        <Copy className="mr-1 size-3.5" />
                        Salin Tautan
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        nativeButton={false}
                        render={
                          <a
                            href={`/360/${siklus.token_publik}`}
                            target="_blank"
                            rel="noreferrer"
                          />
                        }
                      >
                        <ExternalLink className="mr-1 size-3.5" />
                        Portal
                      </Button>
                    </>
                  )}
                </div>

                <Button
                  size="xs"
                  variant="secondary"
                  nativeButton={false}
                  render={<Link href={`/kinerja/360/siklus/${siklus.id}`} />}
                >
                  Detail & Rekap
                  <ArrowRight className="ml-1 size-3.5" />
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}

      {/* Konfirmasi Deploy */}
      <AlertDialog
        open={Boolean(deployTarget)}
        onOpenChange={(b) => !b && setDeployTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deploy Siklus & Kunci Snapshot?</AlertDialogTitle>
            <AlertDialogDescription>
              Siklus <strong>{deployTarget?.nama}</strong> akan mengunci salinan
              instrumen secara permanen (immutable snapshot) dan mengaktifkan
              tautan publik <code>/360/[token]</code>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!deployTarget) return;
                startTransition(async () => {
                  const res = await deploySiklus360(deployTarget.id);
                  if (!res.berhasil) toast.error(res.galat);
                  else toast.success(res.pesan);
                  setDeployTarget(null);
                  router.refresh();
                });
              }}
            >
              Deploy Sekarang
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Konfirmasi Hapus Rancangan */}
      <AlertDialog
        open={Boolean(hapusTarget)}
        onOpenChange={(b) => !b && setHapusTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Rancangan Siklus?</AlertDialogTitle>
            <AlertDialogDescription>
              Rancangan <strong>{hapusTarget?.nama}</strong> beserta seluruh
              daftar peserta dan penugasan di dalamnya akan dihapus permanen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!hapusTarget) return;
                startTransition(async () => {
                  const res = await hapusSiklusRancangan360(hapusTarget.id);
                  if (!res.berhasil) toast.error(res.galat);
                  else toast.success(res.pesan);
                  setHapusTarget(null);
                  router.refresh();
                });
              }}
            >
              Hapus Rancangan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

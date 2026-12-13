/**
 * Halaman Beranda - Ringkasan aktivitas Human Capital.
 *
 * Dioptimalkan dengan granular Suspense streaming & deduplikasi query:
 * - Header tampil instan (0 blocking)
 * - Statistik + Grafik Tren, Aktivitas Terbaru, dan Pelamar stream secara paralel
 */

import { Suspense } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ClipboardList,
  CheckCircle2,
  Plus,
  Target,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import { KartuStatistik } from "@/components/features/beranda/kartu-statistik";
import { GrafikTrenPekerjaan } from "@/components/features/beranda/grafik-tren-pekerjaan";
import { DaftarKegiatanMendatang } from "@/components/features/beranda/daftar-kegiatan-mendatang";
import { KartuPelamar } from "@/components/features/rekrutmen/kartu-pelamar";
import { DaftarPekerjaanTerbaru } from "@/components/features/beranda/daftar-pekerjaan-terbaru";

import {
  ambilDataTrenPekerjaan,
  ambilPekerjaanTerbaru,
  ambilRingkasanPekerjaan,
} from "@/lib/supabase/queries/beranda";
import { ambilDaftarLamaran } from "@/lib/supabase/queries/lamaran";
import { ambilKegiatanMendatang } from "@/lib/supabase/queries/kegiatan";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { LABEL_JENIS_PEKERJAAN } from "@/lib/status";
import { WARNA_CHART } from "@/lib/warna-chart";

/**
 * Tanggal hari ini dalam bahasa Indonesia (WITA).
 */
function tanggalHariIni(): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Makassar",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

async function RingkasanDanGrafikSection() {
  const [ringkasan, dataTren] = await Promise.all([
    ambilRingkasanPekerjaan(),
    ambilDataTrenPekerjaan(),
  ]);

  const komposisiJenis = [
    {
      key: "harian",
      label: LABEL_JENIS_PEKERJAAN.harian,
      jumlah: ringkasan.jenis.harian,
      warna: WARNA_CHART.sky.light,
    },
    {
      key: "proyek",
      label: LABEL_JENIS_PEKERJAAN.proyek,
      jumlah: ringkasan.jenis.proyek,
      warna: WARNA_CHART.indigo.light,
    },
    {
      key: "kolaborasi",
      label: LABEL_JENIS_PEKERJAAN.kolaborasi,
      jumlah: ringkasan.jenis.kolaborasi,
      warna: WARNA_CHART.teal.light,
    },
  ];

  return (
    <>
      {/* Statistik */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KartuStatistik
          label="Total Pekerjaan"
          nilai={ringkasan.total}
          keterangan={`${ringkasan.bulanIni} dibuat bulan ini`}
          ikon={ClipboardList}
          warna={WARNA_CHART.indigo.light}
          tautan="/pekerjaan"
        />
        <KartuStatistik
          label="Pekerjaan Aktif"
          nilai={ringkasan.aktif}
          keterangan="Masih berjalan"
          ikon={Activity}
          warna={WARNA_CHART.teal.light}
          tautan="/pekerjaan"
        />
        <KartuStatistik
          label="Sudah Selesai"
          nilai={ringkasan.selesai}
          keterangan="Pekerjaan beres"
          ikon={CheckCircle2}
          warna={WARNA_CHART.emerald.light}
          tautan="/pekerjaan"
        />
        <KartuStatistik
          label="Rata-rata Penyelesaian"
          nilai={`${ringkasan.rataPersentase}%`}
          keterangan="Dari seluruh pekerjaan"
          ikon={Target}
          warna={WARNA_CHART.amber.light}
        />
      </div>

      {/* Grafik tren + komposisi jenis */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Tren Pekerjaan</CardTitle>
            <CardDescription>
              Pekerjaan baru dan selesai pada periode terpilih
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GrafikTrenPekerjaan pekerjaan={dataTren} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Jenis Pekerjaan</CardTitle>
            <CardDescription>Komposisi pekerjaan yang tercatat</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {komposisiJenis.map((item) => {
              const persen =
                ringkasan.total > 0
                  ? Math.round((item.jumlah / ringkasan.total) * 100)
                  : 0;

              return (
                <div key={item.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{item.label}</span>
                    <span className="font-medium tabular-nums">
                      {item.jumlah}
                      <span className="ml-1 text-xs text-muted-foreground">
                        ({persen}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${persen}%`,
                        backgroundColor: item.warna,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

async function AktivitasTerbaruSection() {
  const [pekerjaanTerbaru, kegiatan] = await Promise.all([
    ambilPekerjaanTerbaru(3),
    ambilKegiatanMendatang(),
  ]);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Pekerjaan Terbaru</CardTitle>
          <CardDescription>3 pekerjaan terakhir</CardDescription>
          <CardAction>
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link href="/pekerjaan" />}
            >
              Semua
              <ArrowRight />
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <DaftarPekerjaanTerbaru pekerjaan={pekerjaanTerbaru} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Kegiatan Mendatang</CardTitle>
          <CardDescription>Agenda HC berikutnya</CardDescription>
          <CardAction>
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link href="/kegiatan" />}
            >
              Semua
              <ArrowRight />
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <DaftarKegiatanMendatang kegiatan={kegiatan} />
        </CardContent>
      </Card>
    </div>
  );
}

async function PelamarTerbaruSection() {
  const profil = await ambilProfilSaya();
  const hakRekrutmen =
    profil?.peran === "super_admin" || profil?.peran === "hcm";

  if (!hakRekrutmen) return null;

  const { lamaran } = await ambilDaftarLamaran({ ukuranHalaman: 6 });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pelamar Terbaru</CardTitle>
        <CardDescription>
          Lamaran yang baru masuk dari halaman Karir
        </CardDescription>
        <CardAction>
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href="/rekrutmen/pelamar" />}
          >
            Semua
            <ArrowRight />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <KartuPelamar pelamar={lamaran} />
      </CardContent>
    </Card>
  );
}

function SkeletonRingkasan() {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-xl lg:col-span-2" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </>
  );
}

function SkeletonAktivitas() {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Skeleton className="h-64 rounded-xl lg:col-span-2" />
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}

export default function HalamanBeranda() {
  return (
    <div className="space-y-6">
      {/* Judul — tampil instan tanpa menunggu query */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Beranda</h1>
          <p className="text-sm text-muted-foreground">{tanggalHariIni()}</p>
        </div>
        <Button nativeButton={false} render={<Link href="/pekerjaan/baru" />}>
          <Plus />
          Pekerjaan Baru
        </Button>
      </div>

      <Suspense fallback={<SkeletonRingkasan />}>
        <RingkasanDanGrafikSection />
      </Suspense>

      <Suspense fallback={<SkeletonAktivitas />}>
        <AktivitasTerbaruSection />
      </Suspense>

      <Suspense fallback={null}>
        <PelamarTerbaruSection />
      </Suspense>
    </div>
  );
}

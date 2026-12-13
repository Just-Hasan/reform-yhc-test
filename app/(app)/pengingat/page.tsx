/**
 * Halaman Pengaturan Pengingat
 * Pengaturan untuk pengingat ulang tahun dan pekerjaan harian
 * Hanya untuk super_admin dan hcm
 */

import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Bell, CalendarCheck } from "lucide-react";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import {
  ambilPengaturan,
  ambilPengaturanPekerjaanHarian,
} from "@/lib/actions/pengingat";
import { FormPengaturan } from "@/components/features/pengingat/form-pengingat";
import { FormPengaturanPekerjaanHarian } from "@/components/features/pengingat/form-pengingat-pekerjaan-harian";

async function KontenPengingat() {
  // Paralel: verifikasi akses + kedua pengaturan sekaligus (hilangkan waterfall 3 tahap)
  const [profil, pengaturan, pengaturanPekerjaanHarian] = await Promise.all([
    ambilProfilSaya(),
    ambilPengaturan(),
    ambilPengaturanPekerjaanHarian(),
  ]);

  if (!profil || !["super_admin", "hcm"].includes(profil.peran)) {
    redirect("/pekerjaan");
  }

  const defaultPengaturan = {
    id: 1,
    aktif: true,
    hari_sebelum: [1, 0],
    jam_kirim: "08:00",
    zona_waktu: "Asia/Makassar" as const,
    diubah_di: "",
    diubah_oleh: null as string | null,
  };

  const defaultPengaturanPekerjaanHarian = {
    id: 1,
    aktif: false,
    menit_sebelum_pulang: [30],
    diubah_di: "",
    diubah_oleh: null as string | null,
  };

  return (
    <>
      {/* Card Pengingat Ulang Tahun */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="size-5" />
            Pengingat Ulang Tahun
          </CardTitle>
          <CardDescription>
            Konfigurasi kapan dan bagaimana notifikasi pengingat dikirim.
            Notifikasi akan dikirim ke semua pengguna yang mengaktifkan push
            notification.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FormPengaturan pengaturan={pengaturan ?? defaultPengaturan} />
        </CardContent>
      </Card>

      {/* Card Pengingat Pekerjaan Harian */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarCheck className="size-5" />
            Pengingat Pekerjaan Harian
          </CardTitle>
          <CardDescription>
            Konfigurasi pengingat untuk pekerjaan harian yang belum
            diselesaikan. Notifikasi akan dikirim beberapa menit sebelum jam
            pulang kantor.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FormPengaturanPekerjaanHarian
            pengaturan={
              pengaturanPekerjaanHarian ?? defaultPengaturanPekerjaanHarian
            }
          />
        </CardContent>
      </Card>
    </>
  );
}

export default function HalamanPengingat() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pengaturan Pengingat</h1>
        <p className="text-sm text-muted-foreground">
          Kelola notifikasi pengingat untuk karyawan
        </p>
      </div>

      <Suspense
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-64 rounded-xl" />
            <Skeleton className="h-52 rounded-xl" />
          </div>
        }
      >
        <KontenPengingat />
      </Suspense>
    </div>
  );
}

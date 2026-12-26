/**
 * Halaman Pengaturan Pengingat
 * Pengaturan untuk pengingat pekerjaan harian & to-do list.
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
import { CalendarCheck } from "lucide-react";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { ambilPengaturanPekerjaanHarian } from "@/lib/actions/pengingat";
import { FormPengaturanPekerjaanHarian } from "@/components/features/pengingat/form-pengingat-pekerjaan-harian";

async function KontenPengingat() {
  const [profil, pengaturanPekerjaanHarian] = await Promise.all([
    ambilProfilSaya(),
    ambilPengaturanPekerjaanHarian(),
  ]);

  if (!profil) {
    redirect("/login");
  }

  const defaultPengaturanPekerjaanHarian = {
    id: 1,
    aktif: false,
    menit_sebelum_pulang: [30],
    diubah_di: "",
    diubah_oleh: null as string | null,
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarCheck className="size-5" />
          Pengingat Pekerjaan Harian
        </CardTitle>
        <CardDescription>
          Konfigurasi pengingat untuk pekerjaan harian yang belum diselesaikan.
          Notifikasi dikirim melalui Web Push kepada pengguna yang
          mengaktifkannya di halaman Profil.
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
  );
}

export default function HalamanPengingat() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pengaturan Pengingat</h1>
        <p className="text-sm text-muted-foreground">
          Kelola notifikasi pengingat untuk tim Human Capital
        </p>
      </div>

      <Suspense
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-52 rounded-xl" />
          </div>
        }
      >
        <KontenPengingat />
      </Suspense>
    </div>
  );
}

/**
 * Halaman Pengaturan Pengingat
 * Pengaturan untuk pengingat ulang tahun dan pekerjaan harian
 * Hanya untuk super_admin dan hcm
 */

import { redirect } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Bell, CalendarCheck } from "lucide-react";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import {
  ambilPengaturan,
  ambilPengaturanPekerjaanHarian,
} from "@/lib/actions/pengingat";
import { FormPengaturan } from "@/components/features/pengingat/form-pengingat";
import {
  FormPengaturanPekerjaanHarian,
} from "@/components/features/pengingat/form-pengingat-pekerjaan-harian";
import AuthenticatedLayout from "@/components/layouts/authenticated-layout";

export default async function HalamanPengingat() {
  const profil = await ambilProfilSaya();

  // Guard: hanya super_admin dan hcm
  if (!profil || !["super_admin", "hcm"].includes(profil.peran)) {
    redirect("/pekerjaan");
  }

  // Ambil pengaturan pengingat ulang tahun
  const pengaturan = await ambilPengaturan();

  const defaultPengaturan = {
    id: 1,
    aktif: true,
    hari_sebelum: [1, 0],
    jam_kirim: "08:00",
    zona_waktu: "Asia/Makassar" as const,
    diubah_di: new Date().toISOString(),
    diubah_oleh: null as string | null,
  };

  // Ambil pengaturan pekerjaan harian
  const pengaturanPekerjaanHarian = await ambilPengaturanPekerjaanHarian();

  const defaultPengaturanPekerjaanHarian = {
    id: 1,
    aktif: false,
    menit_sebelum_pulang: [30],
    diubah_di: new Date().toISOString(),
    diubah_oleh: null as string | null,
  };

  return (
    <AuthenticatedLayout profil={profil}>
      <div className="p-6 space-y-6 mx-auto max-w-4xl">
        <div>
          <h1 className="text-2xl font-bold">Pengaturan Pengingat</h1>
          <p className="text-sm text-muted-foreground">
            Kelola notifikasi pengingat untuk karyawan
          </p>
        </div>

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
            {pengaturan ? (
              <FormPengaturan pengaturan={pengaturan} />
            ) : (
              <FormPengaturan pengaturan={defaultPengaturan} />
            )}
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
            {pengaturanPekerjaanHarian ? (
              <FormPengaturanPekerjaanHarian
                pengaturan={pengaturanPekerjaanHarian}
              />
            ) : (
              <FormPengaturanPekerjaanHarian
                pengaturan={defaultPengaturanPekerjaanHarian}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </AuthenticatedLayout>
  );
}

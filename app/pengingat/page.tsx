/**
 * Halaman Pengaturan Pengingat Ulang Tahun
 * Hanya untuk super_admin dan hcm
 */

import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Bell } from "lucide-react";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { ambilPengaturan } from "@/lib/actions/pengingat";
import { FormPengaturan } from "@/components/form-pengingat";
import AuthenticatedLayout from "@/components/templates/authenticated-layout";

export default async function HalamanPengingat() {
  const profil = await ambilProfilSaya();

  // Guard: hanya super_admin dan hcm
  if (!profil || !["super_admin", "hcm"].includes(profil.peran)) {
    redirect("/pekerjaan");
  }

  const pengaturan = await ambilPengaturan();

  // Default jika tidak ada pengaturan
  const defaultPengaturan = {
    id: 1,
    aktif: true,
    hari_sebelum: [1, 0],
    jam_kirim: "08:00",
    zona_waktu: "Asia/Makassar" as const,
    diubah_di: new Date().toISOString(),
    diubah_oleh: null as string | null,
  };

  return (
    <AuthenticatedLayout profil={profil}>
      <div className="p-6 space-y-6 max-w-2xl">
        <div>
          <h1 className="text-2xl font-bold">Pengaturan Pengingat</h1>
          <p className="text-sm text-muted-foreground">
            Kelola notifikasi pengingat ulang tahun karyawan
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="size-5" />
              Pengingat Ulang Tahun
            </CardTitle>
            <CardDescription>
              Konfigurasi kapan dan bagaimana notifikasi pengingat dikirim.
              Notifikasi akan dikirim ke semua pengguna yang mengaktifkan push notification.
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
      </div>
    </AuthenticatedLayout>
  );
}

/**
 * Halaman Profil
 * Server Component - ambil data langsung tanpa API
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { PushNotificationSettings } from "@/components/shared/pwa/push-notification-settings";

export default async function HalamanProfil() {
  const profil = await ambilProfilSaya();

  if (!profil) {
    return (
        <div className="p-6">
          <p>Profil tidak ditemukan</p>
        </div>
    );
  }

  const initial = profil.nama.charAt(0)?.toUpperCase() ?? "U";

  return (
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Profil Saya</h1>
          <p className="text-muted-foreground">Kelola informasi profil Anda</p>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-4">
              <Avatar className="size-16">
                <AvatarFallback className="text-xl">{initial}</AvatarFallback>
              </Avatar>
              <div>
                <CardTitle>{profil.nama}</CardTitle>
                <CardDescription className="capitalize">
                  {profil.peran?.replace("_", " ") ?? "karyawan"}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
         
        </Card>

        <Separator />

        <Card>
          <CardHeader>
            <CardTitle>Pengaturan Notifikasi</CardTitle>
            <CardDescription>
              Aktifkan notifikasi push untuk menerima informasi penting di HP Anda
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PushNotificationSettings />
          </CardContent>
        </Card>
      </div>
  );
}

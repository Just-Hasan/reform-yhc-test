/**
 * Halaman Profil Saya
 * Menampilkan pengaturan foto profil, tema tampilan (Dark/Light Mode), dan notifikasi push.
 */

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { PushNotificationSettings } from "@/components/shared/pwa/push-notification-settings";
import { PengaturanFotoProfil } from "@/components/features/profil/pengaturan-foto-profil";
import { ThemeToggle } from "@/components/shared/theme/theme-toggle";

export default async function HalamanProfil() {
  const profil = await ambilProfilSaya();

  if (!profil) {
    return (
      <div className="p-6">
        <p>Profil tidak ditemukan</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Profil Saya</h1>
        <p className="text-sm text-muted-foreground">
          Kelola foto profil, tampilan aplikasi, dan preferensi notifikasi Anda
        </p>
      </div>

      {/* Foto & Informasi Profil */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Informasi & Foto Profil</CardTitle>
          <CardDescription>
            Foto profil akan tampil di sidebar dan kartu profil Anda
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PengaturanFotoProfil
            nama={profil.nama}
            peran={profil.peran ?? "karyawan"}
            avatarUrlAwal={profil.avatar_url ?? null}
          />
        </CardContent>
      </Card>

      {/* Preferensi Tema */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="text-base">Tampilan Aplikasi</CardTitle>
            <CardDescription>
              Pilih antara mode terang atau mode gelap sesuai kenyamanan mata
            </CardDescription>
          </div>
          <ThemeToggle showLabel className="border" />
        </CardHeader>
      </Card>

      {/* Pengaturan Notifikasi */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pengaturan Notifikasi</CardTitle>
          <CardDescription>
            Aktifkan notifikasi push untuk menerima informasi penting di
            perangkat Anda
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PushNotificationSettings />
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Halaman Beranda - Ringkasan aktivitas HC
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ambilDaftarPekerjaan } from "@/lib/supabase/queries/pekerjaan";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import AuthenticatedLayout from "@/components/templates/authenticated-layout";
import { formatTanggalSingkat } from "@/lib/tanggal";

export default async function HalamanBeranda() {
  const [{ pekerjaan }, profil] = await Promise.all([
    ambilDaftarPekerjaan({
      urut: "terbaru",
      halaman: 1,
      ukuranHalaman: 100,
    }),
    ambilProfilSaya(),
  ]);

  const totalPekerjaan = pekerjaan.length;

  // Statistik
  const menunggu = pekerjaan.filter((p: { status_persetujuan: string }) => p.status_persetujuan === "menunggu_persetujuan").length;
  const disetujui = pekerjaan.filter((p: { status_persetujuan: string }) => p.status_persetujuan === "disetujui").length;
  const dikembalikan = pekerjaan.filter((p: { status_persetujuan: string }) => p.status_persetujuan === "dikembalikan").length;

  // Pekerjaan terbaru
  const terbaru = pekerjaan.slice(0, 5);

  return (
    <AuthenticatedLayout profil={profil}>
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Beranda</h1>
          <p className="text-muted-foreground">Ringkasan aktivitas Re:Track</p>
        </div>

        {/* Statistik */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Pekerjaan</CardDescription>
              <CardTitle className="text-4xl">{totalPekerjaan}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Semua pekerjaan HC
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Menunggu Persetujuan</CardDescription>
              <CardTitle className="text-4xl">{menunggu}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Perlu approval HCM
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Disetujui</CardDescription>
              <CardTitle className="text-4xl">{disetujui}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Pekerjaan yang sudah disahkan
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Dikembalikan</CardDescription>
              <CardTitle className="text-4xl">{dikembalikan}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Perlu revisi
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Pekerjaan Terbaru */}
        <Card>
          <CardHeader>
            <CardTitle>Pekerjaan Terbaru</CardTitle>
            <CardDescription>Daftar pekerjaan terbaru Anda</CardDescription>
          </CardHeader>
          <CardContent>
            {terbaru.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                Belum ada pekerjaan
              </p>
            ) : (
              <div className="space-y-4">
                {terbaru.map((p: { id: number; nama: string; jenis: string; status_persetujuan: string; tanggal: string; privat: boolean }) => (
                  <div key={p.id} className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-sm font-medium">{p.nama}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{p.jenis}</span>
                        <span>•</span>
                        <span>{formatTanggalSingkat(p.tanggal)}</span>
                        {p.privat && <Badge variant="outline" className="text-xs">Privat</Badge>}
                      </div>
                    </div>
                    <Badge
                      variant={
                        p.status_persetujuan === "disetujui"
                          ? "default"
                          : p.status_persetujuan === "ditulis"
                          ? "secondary"
                          : p.status_persetujuan === "menunggu_persetujuan"
                          ? "outline"
                          : "destructive"
                      }
                    >
                      {p.status_persetujuan}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AuthenticatedLayout>
  );
}

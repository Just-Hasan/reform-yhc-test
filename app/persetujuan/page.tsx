/**
 * Halaman Persetujuan - Untuk HCM menyetujui pekerjaan
 */

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle, Clock } from "lucide-react";
import { ambilAntreanPersetujuan } from "@/lib/supabase/queries/pekerjaan";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { adalahSuperAdminAtauHcm } from "@/lib/supabase/profil";
import { redirect } from "next/navigation";
import AuthenticatedLayout from "@/components/templates/authenticated-layout";

export default async function HalamanPersetujuan() {
  // Cek apakah user adalah HCM atau Super Admin
  const isHcmAtauAdmin = await adalahSuperAdminAtauHcm();

  if (!isHcmAtauAdmin) {
    redirect("/pekerjaan");
  }

  const [antrean, profil] = await Promise.all([
    ambilAntreanPersetujuan(),
    ambilProfilSaya(),
  ]);

  return (
    <AuthenticatedLayout profil={profil}>
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Persetujuan</h1>
          <p className="text-muted-foreground">
            Pekerjaan yang menunggu persetujuan Anda
          </p>
        </div>

        {antrean.length === 0 ? (
          <Card>
            <CardContent className="py-12">
              <div className="text-center space-y-4">
                <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                  <CheckCircle className="size-6 text-muted-foreground" />
                </div>
                <div>
                  <h3 className="font-medium">Tidak ada yang menunggu</h3>
                  <p className="text-sm text-muted-foreground">
                    Semua pekerjaan sudah diproses
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {antrean.map((p: {
              id: number;
              nama: string;
              jenis: string;
              keterangan?: string;
              tanggal: string;
              profil?: { nama: string };
              hasil?: string;
            }) => (
              <Card key={p.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <CardTitle className="text-lg">{p.nama}</CardTitle>
                      <CardDescription>
                        oleh {p.profil?.nama ?? "Unknown"} • {new Date(p.tanggal).toLocaleDateString("id-ID")}
                      </CardDescription>
                    </div>
                    <Badge variant="outline" className="flex items-center gap-1">
                      <Clock className="size-3" />
                      Menunggu
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="secondary">{p.jenis}</Badge>
                      {p.hasil && <Badge variant="secondary">Hasil: {p.hasil}</Badge>}
                    </div>

                    {p.keterangan && (
                      <p className="text-sm text-muted-foreground">{p.keterangan}</p>
                    )}

                    <div className="flex gap-2">
                      <Link href={`/pekerjaan/${p.id}`}>
                        <Button>
                          <CheckCircle className="size-4" />
                          Proses
                        </Button>
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AuthenticatedLayout>
  );
}

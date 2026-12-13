import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ambilDaftarUlangTahun } from "@/lib/supabase/queries/ulang-tahun";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { DialogTambah } from "@/components/features/ulang-tahun/dialog-ulang-tahun";
import { DaftarUlangTahun } from "@/components/features/ulang-tahun/daftar-ulang-tahun";
import AuthenticatedLayout from "@/components/layouts/authenticated-layout";
import type { UlangTahun } from "@/lib/schemas/ulang-tahun";

async function HalamanUlangTahunContent() {
  let ulangTahun: UlangTahun[] = [];

  try {
    ulangTahun = await ambilDaftarUlangTahun();
  } catch (error) {
    console.error("Error mengambil data ulang tahun:", error);
    return (
      <Card className="border-destructive">
        <CardContent className="py-8">
          <p className="text-center text-destructive">
            Gagal memuat data ulang tahun. Silakan coba lagi nanti.
          </p>
        </CardContent>
      </Card>
    );
  }

  return <DaftarUlangTahun ulangTahun={ulangTahun} />;
}

export default async function HalamanUlangTahun() {
  const profil = await ambilProfilSaya();

  return (
    <AuthenticatedLayout profil={profil}>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Ulang Tahun Karyawan</h1>
            <p className="text-sm text-muted-foreground">
              Kelola jadwal ulang tahun karyawan
            </p>
          </div>
          <DialogTambah />
        </div>

        <Card>
          <CardContent className="p-0">
            <Suspense
              fallback={
                <div className="p-6 space-y-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="h-12 bg-muted rounded animate-pulse" />
                  ))}
                </div>
              }
            >
              <HalamanUlangTahunContent />
            </Suspense>
          </CardContent>
        </Card>
      </div>
    </AuthenticatedLayout>
  );
}

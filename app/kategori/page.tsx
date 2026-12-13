import { Suspense } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ambilDaftarKategori } from "@/lib/supabase/queries/kategori";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { DialogKategoriTambah, KategoriIcon } from "@/components/features/kategori/dialog-kategori";
import { KategoriActions } from "@/components/features/kategori/kategori-actions";
import AuthenticatedLayout from "@/components/layouts/authenticated-layout";
import type { Kategori } from "@/lib/schemas/kategori";

async function HalamanKategoriContent() {
  let kategori: Kategori[] = [];

  try {
    kategori = await ambilDaftarKategori();
  } catch (error) {
    console.error("Error mengambil kategori:", error);
    return (
      <Card className="border-destructive">
        <CardContent className="py-8">
          <p className="text-center text-destructive">
            Gagal memuat kategori. Silakan coba lagi nanti.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (kategori.length === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="size-10 rounded-lg bg-muted flex items-center justify-center">
              <KategoriIcon className="size-5 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium">Belum ada kategori</p>
              <CardDescription>
                Tambahkan kategori untuk mengelompokkan pekerjaan Anda
              </CardDescription>
            </div>
            <DialogKategoriTambah />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {kategori.map((kat) => (
        <Card key={kat.id}>
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="size-4 rounded-full"
                  style={{ backgroundColor: kat.color ?? "#6366f1" }}
                />
                <CardTitle className="text-base">{kat.nama}</CardTitle>
              </div>
              <KategoriActions kategori={kat} />
            </div>
          </CardHeader>
          <CardContent>
            {kat.deskripsi ? (
              <p className="text-sm text-muted-foreground">{kat.deskripsi}</p>
            ) : (
              <p className="text-sm text-muted-foreground italic">
                Tidak ada deskripsi
              </p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default async function HalamanKategori() {
  const profil = await ambilProfilSaya();

  return (
    <AuthenticatedLayout profil={profil}>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Kategori</h1>
            <p className="text-sm text-muted-foreground">
              Kelola kategori untuk mengelompokkan pekerjaan
            </p>
          </div>
          <DialogKategoriTambah />
        </div>

        <Suspense
          fallback={
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Card key={i} className="animate-pulse">
                  <CardHeader className="pb-3">
                    <div className="h-4 w-32 bg-muted rounded" />
                  </CardHeader>
                  <CardContent>
                    <div className="h-3 w-full bg-muted rounded" />
                  </CardContent>
                </Card>
              ))}
            </div>
          }
        >
          <HalamanKategoriContent />
        </Suspense>
      </div>
    </AuthenticatedLayout>
  );
}
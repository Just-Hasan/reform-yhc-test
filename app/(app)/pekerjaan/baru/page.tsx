/**
 * Halaman Pekerjaan Baru
 * Server Component - fetch data langsung tanpa API routes
 */

import { Suspense } from "react";
import Link from "next/link";

import { Card, CardContent } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { FormulirPekerjaan } from "@/components/features/pekerjaan/formulir-pekerjaan";
import { ambilDaftarKategori } from "@/lib/supabase/queries/kategori";
import { ambilOpsiKolaborator, ambilProfilSaya } from "@/lib/supabase/queries/pengguna";

async function FormulirPekerjaanContent() {
  const [kategori, pengguna, profil] = await Promise.all([
    ambilDaftarKategori(),
    ambilOpsiKolaborator(),
    ambilProfilSaya(),
  ]);

  return (
    <div className="p-6">
      <div className="mb-6">
        <div className="flex items-center gap-4 mb-4">
          <Link
            href="/pekerjaan"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-input bg-background text-sm font-medium hover:bg-muted hover:text-accent-foreground"
          >
            ←
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Pekerjaan Baru</h1>
            <p className="text-sm text-muted-foreground">
              Tambahkan pekerjaan baru ke daftar Anda
            </p>
          </div>
        </div>
      </div>
      <div className="max-w-3xl mx-auto">
        <FormulirPekerjaan
          kategori={kategori}
          pengguna={pengguna}
          currentUserId={profil?.id}
        />
      </div>
    </div>
  );
}

function LoadingForm() {
  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Pekerjaan Baru</h1>
        <p className="text-sm text-muted-foreground">
          Tambahkan pekerjaan baru ke daftar Anda
        </p>
      </div>
      <Card>
        <CardContent className="py-12">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="size-8 animate-spin text-muted-foreground" />
            <p className="text-muted-foreground">Memuat...</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default async function HalamanPekerjaanBaru() {
  const profil = await ambilProfilSaya();

  return (
      <Suspense fallback={<LoadingForm />}>
        <FormulirPekerjaanContent />
      </Suspense>
  );
}

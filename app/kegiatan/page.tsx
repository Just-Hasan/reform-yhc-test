import { Suspense } from "react";
import { ambilDaftarKegiatan } from "@/lib/supabase/queries/kegiatan";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { KalenderKegiatan } from "@/components/features/kegiatan/kalender-kegiatan";
import AuthenticatedLayout from "@/components/layouts/authenticated-layout";

async function HalamanKalenderContent({
  canWrite,
}: {
  canWrite: boolean;
}) {
  let kegiatanList = [];

  try {
    kegiatanList = await ambilDaftarKegiatan();
  } catch (error) {
    console.error("Error mengambil data kegiatan:", error);
    return (
      <div className="flex items-center justify-center h-[400px] text-destructive">
        Gagal memuat data kegiatan. Silakan coba lagi nanti.
      </div>
    );
  }

  return <KalenderKegiatan kegiatanList={kegiatanList} canWrite={canWrite} />;
}

export default async function HalamanKegiatan() {
  const profil = await ambilProfilSaya();
  const canWrite = profil?.peran === "super_admin" || profil?.peran === "hcm";

  return (
    <AuthenticatedLayout profil={profil}>
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Kalender Kegiatan HC</h1>
          <p className="text-sm text-muted-foreground">
            Kalender dan pengelolaan event dan kegiatan Human Capital
          </p>
        </div>

        <Suspense
          fallback={
            <div className="h-[600px] bg-muted rounded-lg animate-pulse" />
          }
        >
          <HalamanKalenderContent canWrite={canWrite} />
        </Suspense>
      </div>
    </AuthenticatedLayout>
  );
}

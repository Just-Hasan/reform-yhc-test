import { Suspense } from "react";
import { ambilDaftarKegiatan } from "@/lib/supabase/queries/kegiatan";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { KalenderKegiatan } from "@/components/features/kegiatan/kalender-kegiatan";

async function HalamanKalenderContent() {
  let kegiatanList = [];
  let canWrite = false;

  try {
    const [profil, daftar] = await Promise.all([
      ambilProfilSaya(),
      ambilDaftarKegiatan(),
    ]);
    canWrite = profil?.peran === "super_admin" || profil?.peran === "hcm";
    kegiatanList = daftar;
  } catch (error) {
    console.error("Error mengambil data kegiatan:", error);
    return (
      <div className="flex h-[400px] items-center justify-center text-destructive">
        Gagal memuat data kegiatan. Silakan coba lagi nanti.
      </div>
    );
  }

  return <KalenderKegiatan kegiatanList={kegiatanList} canWrite={canWrite} />;
}

export default function HalamanKegiatan() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Kalender Kegiatan HC</h1>
        <p className="text-sm text-muted-foreground">
          Kalender dan pengelolaan event dan kegiatan Human Capital
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-[600px] rounded-lg bg-muted animate-pulse" />
        }
      >
        <HalamanKalenderContent />
      </Suspense>
    </div>
  );
}

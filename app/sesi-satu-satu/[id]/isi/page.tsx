import { redirect } from "next/navigation";
import AuthenticatedLayout from "@/components/layouts/authenticated-layout";
import { SessionStepper } from "@/components/features/sesi-satu-satu/stepper/session-stepper";
import { ambilSesi } from "@/lib/actions/sesi-satu-satu";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";

interface HalamanIsiSesiProps {
  params: Promise<{ id: string }>;
}

export default async function HalamanIsiSesi({ params }: HalamanIsiSesiProps) {
  const profil = await ambilProfilSaya();

  if (!profil || (profil.peran !== "super_admin" && profil.peran !== "hcm")) {
    redirect("/");
  }

  const { id } = await params;
  const idSesi = Number(id);

  if (!Number.isInteger(idSesi) || idSesi <= 0) {
    redirect("/sesi-satu-satu");
  }

  const hasil = await ambilSesi(idSesi);

  if (!hasil.berhasil || !hasil.data) {
    redirect("/sesi-satu-satu");
  }

  // Hanya header yang dikirim ke klien. Isi jawaban dimuat per fase
  // sehingga data langkah pemandu tidak pernah masuk ke fase karyawan.
  const header = {
    id: hasil.data.id,
    kode: hasil.data.kode,
    langkah_terakhir: hasil.data.langkah_terakhir,
    status: hasil.data.status,
  };

  return (
    <AuthenticatedLayout profil={profil}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Sesi {header.kode}</h1>
          <p className="text-sm text-muted-foreground">
            Sesi one-on-one Human Capital. Isi langkah hanya dimuat sesuai fase
            yang sedang berjalan.
          </p>
        </div>

        <SessionStepper header={header} />
      </div>
    </AuthenticatedLayout>
  );
}

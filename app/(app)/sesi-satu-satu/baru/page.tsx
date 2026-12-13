import { redirect } from "next/navigation";
import { createOneOnOneSession } from "@/lib/actions/sesi-satu-satu";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";

export default async function HalamanSesiBaru() {
  const profil = await ambilProfilSaya();

  const bolehSesi =
    profil &&
    (profil.peran === "super_admin" ||
      profil.peran === "hcm" ||
      profil.akses_sesi_satu_satu);

  if (!bolehSesi) {
    redirect("/beranda");
  }

  const hasil = await createOneOnOneSession();

  if (!hasil.berhasil || !hasil.data) {
    redirect("/sesi-satu-satu");
  }

  redirect(`/sesi-satu-satu/${hasil.data.id}/isi`);
}

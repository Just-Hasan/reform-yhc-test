import { redirect } from "next/navigation";
import { createOneOnOneSession } from "@/lib/actions/sesi-satu-satu";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";

export default async function HalamanSesiBaru() {
  const profil = await ambilProfilSaya();

  if (!profil || (profil.peran !== "super_admin" && profil.peran !== "hcm")) {
    redirect("/");
  }

  const hasil = await createOneOnOneSession();

  if (!hasil.berhasil || !hasil.data) {
    redirect("/sesi-satu-satu");
  }

  redirect(`/sesi-satu-satu/${hasil.data.id}/isi`);
}

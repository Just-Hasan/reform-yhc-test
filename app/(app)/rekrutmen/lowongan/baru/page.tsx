/**
 * Halaman buat lowongan baru
 */

import { redirect } from "next/navigation";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { FormLowongan } from "@/components/features/rekrutmen/form-lowongan";

export default async function HalamanLowonganBaru() {
  const profil = await ambilProfilSaya();

  // Cek akses - hanya super_admin dan hcm
  if (!profil || (profil.peran !== "super_admin" && profil.peran !== "hcm")) {
    redirect("/");
  }

  return (
      <FormLowongan isNew />
  );
}

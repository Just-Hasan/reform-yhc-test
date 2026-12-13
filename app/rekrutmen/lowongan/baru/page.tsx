/**
 * Halaman buat lowongan baru
 */

import { redirect } from "next/navigation";
import AuthenticatedLayout from "@/components/layouts/authenticated-layout";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { FormLowongan } from "@/components/features/rekrutmen/form-lowongan";

export default async function HalamanLowonganBaru() {
  const profil = await ambilProfilSaya();

  // Cek akses - hanya super_admin dan hcm
  if (!profil || (profil.peran !== "super_admin" && profil.peran !== "hcm")) {
    redirect("/");
  }

  return (
    <AuthenticatedLayout profil={profil}>
      <FormLowongan isNew />
    </AuthenticatedLayout>
  );
}

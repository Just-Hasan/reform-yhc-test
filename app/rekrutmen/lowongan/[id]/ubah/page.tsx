/**
 * Halaman ubah lowongan
 */

import { redirect, notFound } from "next/navigation";
import AuthenticatedLayout from "@/components/layouts/authenticated-layout";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { getJobPostingById } from "@/lib/actions/rekrutmen";
import { FormLowongan } from "@/components/features/rekrutmen/form-lowongan";

interface HalamanUbahLowonganProps {
  params: Promise<{ id: string }>;
}

export default async function HalamanUbahLowongan({
  params,
}: HalamanUbahLowonganProps) {
  const { id } = await params;
  const profil = await ambilProfilSaya();

  // Cek akses - hanya super_admin dan hcm
  if (!profil || (profil.peran !== "super_admin" && profil.peran !== "hcm")) {
    redirect("/");
  }

  // Ambil data lowongan
  const idNum = parseInt(id, 10);
  if (isNaN(idNum)) {
    notFound();
  }

  const hasil = await getJobPostingById(idNum);
  if (!hasil.berhasil || !hasil.data) {
    notFound();
  }

  return (
    <AuthenticatedLayout profil={profil}>
      <FormLowongan lowongan={hasil.data} />
    </AuthenticatedLayout>
  );
}

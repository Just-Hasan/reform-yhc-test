import { notFound } from "next/navigation";
import { z } from "zod";
import AuthenticatedLayout from "@/components/templates/authenticated-layout";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { ambilCatatan, cekPemilikCatatan } from "@/lib/actions/follow-up";
import { HalamanEditor } from "./editor-client";

interface HalamanDetailFollowUpProps {
  params: Promise<{ id: string }>;
}

/**
 * Validasi UUID
 */
function isValidUuid(id: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
}

export default async function HalamanDetailFollowUp({
  params,
}: HalamanDetailFollowUpProps) {
  const { id } = await params;

  // Validasi format UUID
  if (!isValidUuid(id)) {
    notFound();
  }

  // Ambil profil user saat ini
  const profil = await ambilProfilSaya();
  const profilId = profil?.id ?? "";

  // Ambil data catatan
  const hasil = await ambilCatatan(id);

  // Jika gagal (termasuk tidak ada akses), tampilkan 404
  // Ini memastikan "tidak ada" dan "tidak punya akses" memberikan respons identik
  if (!hasil.berhasil || !hasil.data) {
    notFound();
  }

  const catatan = hasil.data;

  // Cek apakah user adalah pemilik
  const { adalahPemilik } = await cekPemilikCatatan(id);

  return (
    <AuthenticatedLayout profil={profil}>
      <div className="max-w-4xl mx-auto">
        <HalamanEditor
          catatan={catatan}
          adalahPemilik={adalahPemilik}
          profilId={profilId}
        />
      </div>
    </AuthenticatedLayout>
  );
}

import { notFound } from "next/navigation";
import {
  ambilOpsiKolaborator,
  ambilProfilSaya,
} from "@/lib/supabase/queries/pengguna";
import { ambilCatatan } from "@/lib/actions/follow-up";
import { tanggalHariIniWita360 } from "@/lib/360/auth-publik";
import { HalamanEditor } from "./editor-client";

export const dynamic = "force-dynamic";

interface HalamanDetailTodoProps {
  params: Promise<{ id: string }>;
}

function isValidUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    id
  );
}

export default async function HalamanDetailTodo({
  params,
}: HalamanDetailTodoProps) {
  const { id } = await params;

  if (!isValidUuid(id)) {
    notFound();
  }

  // Paralel tanpa query ganda cekPemilikCatatan (pemilik dicek langsung dari pemilik_id === profilId)
  const [profil, hasil, daftarStaf] = await Promise.all([
    ambilProfilSaya(),
    ambilCatatan(id),
    ambilOpsiKolaborator(),
  ]);

  if (!hasil.berhasil || !hasil.data) {
    notFound();
  }

  const profilId = profil?.id ?? "";
  const catatan = hasil.data;
  const adalahPemilik = Boolean(profilId && catatan.pemilik_id === profilId);

  return (
    <div className="mx-auto max-w-5xl">
      <HalamanEditor
        catatan={catatan}
        adalahPemilik={adalahPemilik}
        daftarStaf={daftarStaf}
        hariIniWita={tanggalHariIniWita360()}
      />
    </div>
  );
}

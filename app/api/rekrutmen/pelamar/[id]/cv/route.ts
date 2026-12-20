import { NextResponse, type NextRequest } from "next/server";
import { cekAksesPelamar } from "@/lib/supabase/queries/lamaran";
import { createClientAdmin } from "@/lib/supabase/admin";

function sanitasiNamaPdf(teks: string): string {
  return (
    teks
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "_")
      .slice(0, 60) || "cv-pelamar"
  );
}

/**
 * Route Handler aman untuk Quick View / Unduh CV dari bucket privat `cv-pelamar`.
 * - Wajib terautentikasi sebagai Super Admin atau HCM
 * - Tidak pernah mengekspos signed URL Supabase mentah & tidak di-cache publik (`private, no-store`)
 * - Default `Content-Disposition: inline` (untuk Quick View iframe); tambah `?unduh=1` untuk attachment
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await cekAksesPelamar())) {
    return NextResponse.json({ galat: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  const lamaranId = Number(id);
  if (!Number.isInteger(lamaranId) || lamaranId <= 0) {
    return NextResponse.json(
      { galat: "ID lamaran tidak valid." },
      { status: 400 }
    );
  }

  const admin = createClientAdmin();
  const { data: lamaran, error } = await admin
    .from("lamaran")
    .select("id, nama, path_cv")
    .eq("id", lamaranId)
    .maybeSingle();

  if (error || !lamaran || !lamaran.path_cv) {
    return NextResponse.json(
      { galat: "Berkas CV tidak ditemukan." },
      { status: 404 }
    );
  }

  const { data: blob, error: dlErr } = await admin.storage
    .from("cv-pelamar")
    .download(lamaran.path_cv);

  if (dlErr || !blob) {
    console.error("Gagal mengunduh CV dari storage:", dlErr?.message);
    return NextResponse.json(
      { galat: "Gagal memuat berkas CV." },
      { status: 500 }
    );
  }

  const unduh = request.nextUrl.searchParams.get("unduh") === "1";
  const namaFile = `CV-${sanitasiNamaPdf(lamaran.nama)}-${lamaran.id}.pdf`;
  const bytes = Buffer.from(await blob.arrayBuffer());

  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${unduh ? "attachment" : "inline"}; filename="${namaFile}"`,
      "Cache-Control": "private, no-store, no-cache, must-revalidate",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
    },
  });
}

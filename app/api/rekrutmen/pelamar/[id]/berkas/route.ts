import { NextResponse, type NextRequest } from "next/server";
import { cekAksesPelamar } from "@/lib/supabase/queries/lamaran";
import { createClientAdmin } from "@/lib/supabase/admin";
import type { DokumenTambahanItem } from "@/lib/rekrutmen/tahapan";

function sanitasiNama(teks: string): string {
  return (
    teks
      .normalize("NFKD")
      .replace(/[^\w\s.-]/g, "")
      .trim()
      .replace(/\s+/g, "_")
      .slice(0, 80) || "berkas"
  );
}

/**
 * Stream berkas lampiran pelamar secara aman dari bucket privat `cv-pelamar`:
 * - `?jenis=cover_letter` -> PDF Cover Letter
 * - `?jenis=hasil_tes` -> Berkas hasil Tes Tertulis Online
 * - `?jenis=dokumen&idx=0` -> Dokumen tambahan ke-idx
 * - Tambah `&unduh=1` untuk Content-Disposition: attachment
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

  const sp = request.nextUrl.searchParams;
  const jenis = sp.get("jenis") ?? "";
  const unduh = sp.get("unduh") === "1";

  const admin = createClientAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: lamaran, error } = await (admin as any)
    .from("lamaran")
    .select(
      "id, nama, path_cover_letter, dokumen_tambahan_json, path_hasil_tes, nama_hasil_tes"
    )
    .eq("id", lamaranId)
    .maybeSingle();

  if (error || !lamaran) {
    return NextResponse.json(
      { galat: "Data pelamar tidak ditemukan." },
      { status: 404 }
    );
  }

  let pathFile: string | null = null;
  let namaFile = "berkas.pdf";
  let contentType = "application/pdf";

  if (jenis === "cover_letter") {
    pathFile = lamaran.path_cover_letter ?? null;
    namaFile = `Cover_Letter-${sanitasiNama(lamaran.nama)}.pdf`;
    contentType = "application/pdf";
  } else if (jenis === "hasil_tes") {
    pathFile = lamaran.path_hasil_tes ?? null;
    namaFile = sanitasiNama(
      lamaran.nama_hasil_tes || `Hasil_Tes-${lamaran.nama}.pdf`
    );
    contentType = namaFile.toLowerCase().endsWith(".docx")
      ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      : namaFile.toLowerCase().endsWith(".png")
        ? "image/png"
        : namaFile.toLowerCase().endsWith(".jpg") ||
            namaFile.toLowerCase().endsWith(".jpeg")
          ? "image/jpeg"
          : namaFile.toLowerCase().endsWith(".webp")
            ? "image/webp"
            : "application/pdf";
  } else if (jenis === "dokumen") {
    const idx = Number.parseInt(sp.get("idx") ?? "-1", 10);
    const list = Array.isArray(lamaran.dokumen_tambahan_json)
      ? (lamaran.dokumen_tambahan_json as DokumenTambahanItem[])
      : [];
    const target = Number.isInteger(idx) && idx >= 0 ? list[idx] : undefined;
    if (target?.path) {
      pathFile = target.path;
      namaFile = sanitasiNama(target.nama || `dokumen-${idx + 1}`);
      contentType = target.mime || "application/octet-stream";
    }
  }

  if (!pathFile) {
    return NextResponse.json(
      { galat: "Berkas tidak ditemukan." },
      { status: 404 }
    );
  }

  const { data: blob, error: dlErr } = await admin.storage
    .from("cv-pelamar")
    .download(pathFile);

  if (dlErr || !blob) {
    return NextResponse.json(
      { galat: "Gagal memuat berkas dari storage." },
      { status: 500 }
    );
  }

  const bytes = Buffer.from(await blob.arrayBuffer());
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `${unduh ? "attachment" : "inline"}; filename="${namaFile}"`,
      "Cache-Control": "private, no-store, no-cache, must-revalidate",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
    },
  });
}

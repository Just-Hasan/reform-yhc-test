import { NextResponse, type NextRequest } from "next/server";
import { cekAksesPelamar } from "@/lib/supabase/queries/lamaran";
import { createClientAdmin } from "@/lib/supabase/admin";
import { buatArsipZip, type ZipEntry } from "@/lib/utils/zip";
import { tanggalHariIniWita } from "@/lib/pengulangan/zona-waktu";

function sanitasiNamaFile(teks: string): string {
  return teks
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .slice(0, 60);
}

/**
 * Unduh banyak CV pelamar sekaligus dalam 1 file ZIP.
 * Khusus Super Admin dan HCM.
 */
export async function POST(request: NextRequest) {
  if (!(await cekAksesPelamar())) {
    return NextResponse.json({ galat: "Akses ditolak" }, { status: 403 });
  }

  let body: { ids?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { galat: "Permintaan tidak valid" },
      { status: 400 }
    );
  }

  const ids = Array.isArray(body.ids)
    ? body.ids.filter(
      (id): id is number => typeof id === "number" && Number.isInteger(id) && id > 0
    )
    : [];

  if (ids.length === 0 || ids.length > 50) {
    return NextResponse.json(
      { galat: "Pilih antara 1 hingga 50 pelamar untuk diunduh sekaligus." },
      { status: 400 }
    );
  }

  const admin = createClientAdmin();

  const { data: daftar, error } = await admin
    .from("lamaran")
    .select("id, nama, path_cv, lowongan:lowongan_id(judul)")
    .in("id", ids);

  if (error || !daftar || daftar.length === 0) {
    return NextResponse.json(
      { galat: "Data pelamar tidak ditemukan." },
      { status: 404 }
    );
  }

  const hasilUnduhan = await Promise.all(
    daftar.map(async (item) => {
      const { data: blob, error: dlErr } = await admin.storage
        .from("cv-pelamar")
        .download(item.path_cv);

      if (dlErr || !blob) {
        return null;
      }

      const bytes = new Uint8Array(await blob.arrayBuffer());
      const lowongan = item.lowongan as unknown as { judul: string } | null;
      const namaAman = sanitasiNamaFile(item.nama) || `pelamar_${item.id}`;
      const posisiAman = sanitasiNamaFile(lowongan?.judul ?? "lowongan");

      return {
        name: `${namaAman}-${posisiAman}-${item.id}.pdf`,
        data: bytes,
      } satisfies ZipEntry;
    })
  );

  const entries: ZipEntry[] = hasilUnduhan.filter(
    (e): e is NonNullable<typeof e> => e !== null
  );

  if (entries.length === 0) {
    return NextResponse.json(
      { galat: "Tidak ada berkas CV yang berhasil diunduh." },
      { status: 404 }
    );
  }

  const zipBytes = buatArsipZip(entries);
  const namaZip = `cv-pelamar-${tanggalHariIniWita()}.zip`;

  return new NextResponse(Buffer.from(zipBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${namaZip}"`,
      "Cache-Control": "no-store",
    },
  });
}

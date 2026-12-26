import { NextResponse, type NextRequest } from "next/server";
import { cekAksesPelamar } from "@/lib/supabase/queries/lamaran";
import { createClientAdmin } from "@/lib/supabase/admin";
import { buatArsipZip, type ZipEntry } from "@/lib/utils/zip";
import { tanggalHariIniWita } from "@/lib/pengulangan/zona-waktu";
import type { DokumenTambahanItem } from "@/lib/rekrutmen/tahapan";

function sanitasiNamaFile(teks: string): string {
  return teks
    .normalize("NFKD")
    .replace(/[^\w\s.-]/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .slice(0, 60);
}

function sanitasiNamaFolder(teks: string): string {
  return teks
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .slice(0, 50);
}

/**
 * Unduh berkas satu atau banyak pelamar sekaligus dalam 1 file ZIP terstruktur:
 * Di dalam ZIP dibuat folder per kandidat (`Nama_Kandidat-{id}/`) yang memuat:
 * - CV PDF
 * - Cover Letter (PDF atau .txt bila diketik)
 * - Folder `Dokumen_Tambahan/` berisi seluruh berkas pendukung yang diunggah kandidat
 * - Hasil Tes Tertulis (bila ada)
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
        (id): id is number =>
          typeof id === "number" && Number.isInteger(id) && id > 0
      )
    : [];

  if (ids.length === 0 || ids.length > 50) {
    return NextResponse.json(
      { galat: "Pilih antara 1 hingga 50 pelamar untuk diunduh sekaligus." },
      { status: 400 }
    );
  }

  const admin = createClientAdmin();

  // Ambil metadata lengkap (fallback ke kolom dasar bila migrasi belum dijalankan)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let res = await (admin as any)
    .from("lamaran")
    .select(
      `
      id, nama, path_cv, cover_letter_teks, path_cover_letter,
      dokumen_tambahan_json, path_hasil_tes, nama_hasil_tes,
      lowongan:lowongan_id(judul)
    `
    )
    .in("id", ids);

  if (res.error && res.error.code === "42703") {
    res = await admin
      .from("lamaran")
      .select("id, nama, path_cv, lowongan:lowongan_id(judul)")
      .in("id", ids);
  }

  const daftar = (res.data ?? []) as Array<{
    id: number;
    nama: string;
    path_cv: string;
    cover_letter_teks?: string | null;
    path_cover_letter?: string | null;
    dokumen_tambahan_json?: DokumenTambahanItem[] | null;
    path_hasil_tes?: string | null;
    nama_hasil_tes?: string | null;
    lowongan?: { judul: string } | null;
  }>;

  if (res.error || daftar.length === 0) {
    return NextResponse.json(
      { galat: "Data pelamar tidak ditemukan." },
      { status: 404 }
    );
  }

  const unduhFileStorage = async (path: string): Promise<Uint8Array | null> => {
    const { data: blob, error: dlErr } = await admin.storage
      .from("cv-pelamar")
      .download(path);
    if (dlErr || !blob) return null;
    return new Uint8Array(await blob.arrayBuffer());
  };

  const entriesPerKandidat = await Promise.all(
    daftar.map(async (item) => {
      const berkasKandidat: ZipEntry[] = [];
      const lowongan = Array.isArray(item.lowongan)
        ? item.lowongan[0]
        : item.lowongan;
      const namaAman = sanitasiNamaFolder(item.nama) || `pelamar_${item.id}`;
      const posisiAman = sanitasiNamaFolder(lowongan?.judul ?? "lowongan");
      const folderKandidat = `${namaAman}-${item.id}`;

      // 1. CV utama
      const cvBytes = await unduhFileStorage(item.path_cv);
      if (cvBytes) {
        berkasKandidat.push({
          name: `${folderKandidat}/CV-${namaAman}-${posisiAman}.pdf`,
          data: cvBytes,
        });
      }

      // 2. Cover Letter (file PDF atau teks)
      if (item.path_cover_letter) {
        const clBytes = await unduhFileStorage(item.path_cover_letter);
        if (clBytes) {
          berkasKandidat.push({
            name: `${folderKandidat}/Cover_Letter-${namaAman}.pdf`,
            data: clBytes,
          });
        }
      } else if (item.cover_letter_teks?.trim()) {
        berkasKandidat.push({
          name: `${folderKandidat}/Cover_Letter-${namaAman}.txt`,
          data: new TextEncoder().encode(item.cover_letter_teks.trim()),
        });
      }

      // 3. Dokumen Tambahan (multi-file di dalam subfolder Dokumen_Tambahan/)
      const dokList = Array.isArray(item.dokumen_tambahan_json)
        ? item.dokumen_tambahan_json
        : [];
      const namaTerpakai = new Set<string>();
      for (let i = 0; i < dokList.length; i += 1) {
        const dok = dokList[i];
        if (!dok?.path) continue;
        const dokBytes = await unduhFileStorage(dok.path);
        if (!dokBytes) continue;
        let namaDok = sanitasiNamaFile(dok.nama || `dokumen_${i + 1}`);
        if (namaTerpakai.has(namaDok.toLowerCase())) {
          namaDok = `${i + 1}_${namaDok}`;
        }
        namaTerpakai.add(namaDok.toLowerCase());
        berkasKandidat.push({
          name: `${folderKandidat}/Dokumen_Tambahan/${namaDok}`,
          data: dokBytes,
        });
      }

      // 4. Hasil Tes Tertulis Online (bila sudah diunggah)
      if (item.path_hasil_tes) {
        const tesBytes = await unduhFileStorage(item.path_hasil_tes);
        if (tesBytes) {
          const namaTes = sanitasiNamaFile(
            item.nama_hasil_tes || `Hasil_Tes_Tertulis-${namaAman}.pdf`
          );
          berkasKandidat.push({
            name: `${folderKandidat}/Hasil_Tes_Tertulis/${namaTes}`,
            data: tesBytes,
          });
        }
      }

      return berkasKandidat;
    })
  );

  const entries: ZipEntry[] = entriesPerKandidat.flat();

  if (entries.length === 0) {
    return NextResponse.json(
      { galat: "Tidak ada berkas yang berhasil diunduh." },
      { status: 404 }
    );
  }

  const zipBytes = buatArsipZip(entries);
  const namaZip =
    daftar.length === 1
      ? `berkas-${sanitasiNamaFolder(daftar[0].nama)}-${daftar[0].id}.zip`
      : `berkas-pelamar-${tanggalHariIniWita()}.zip`;

  return new NextResponse(Buffer.from(zipBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${namaZip}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

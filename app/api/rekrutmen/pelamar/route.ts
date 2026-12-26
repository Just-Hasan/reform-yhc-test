import { NextResponse, type NextRequest } from "next/server";
import {
  ambilDaftarLamaran,
  ambilHitunganPerTahap,
  ambilTop5KandidatSesuai,
  cekAksesPelamar,
  type UrutanLamaran,
} from "@/lib/supabase/queries/lamaran";
import { PRIORITAS_KANDIDAT, type PrioritasKandidat } from "@/lib/status";

const URUT_VALID: UrutanLamaran[] = [
  "terbaru",
  "terlama",
  "prioritas_desc",
  "skor_desc",
  "nama_asc",
  "nama_desc",
];

/**
 * Endpoint paginasi + pencarian + filter server-side (Postgres range + GIN pg_trgm)
 * + hitungan 10 tahap untuk Pipeline Funnel Strip + Top 5 CV Match per lowongan.
 */
export async function GET(request: NextRequest) {
  if (!(await cekAksesPelamar())) {
    return NextResponse.json({ galat: "Akses ditolak." }, { status: 403 });
  }

  const sp = request.nextUrl.searchParams;
  const halaman = Math.max(
    1,
    Number.parseInt(sp.get("halaman") ?? "1", 10) || 1
  );
  const ukuranHalaman = Math.min(
    50,
    Math.max(1, Number.parseInt(sp.get("ukuran") ?? "15", 10) || 15)
  );

  const rawLowongan = sp.get("lowonganId");
  const parsedLowongan = rawLowongan ? Number.parseInt(rawLowongan, 10) : NaN;
  const lowonganId =
    Number.isInteger(parsedLowongan) && parsedLowongan > 0
      ? parsedLowongan
      : undefined;

  const statusParam = sp.get("status")?.trim();
  const status =
    statusParam && statusParam !== "semua" ? statusParam : undefined;

  const prioritasParam = sp.get("prioritas")?.trim();
  const prioritas = PRIORITAS_KANDIDAT.includes(
    prioritasParam as PrioritasKandidat
  )
    ? (prioritasParam as PrioritasKandidat)
    : undefined;

  const pencarian = sp.get("q")?.trim() || undefined;
  const urutParam = sp.get("urut")?.trim();
  const urut: UrutanLamaran = URUT_VALID.includes(urutParam as UrutanLamaran)
    ? (urutParam as UrutanLamaran)
    : "terbaru";

  try {
    const [hasil, hitunganTahap, top5] = await Promise.all([
      ambilDaftarLamaran({
        lowonganId,
        status,
        prioritas,
        pencarian,
        urut,
        halaman,
        ukuranHalaman,
      }),
      ambilHitunganPerTahap({
        lowonganId,
        prioritas,
        pencarian,
      }),
      lowonganId ? ambilTop5KandidatSesuai(lowonganId) : Promise.resolve([]),
    ]);

    return NextResponse.json(
      {
        ...hasil,
        hitunganTahap,
        top5,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (err) {
    console.error("Gagal memuat daftar pelamar:", err);
    return NextResponse.json(
      { galat: "Gagal memuat daftar pelamar." },
      { status: 500 }
    );
  }
}

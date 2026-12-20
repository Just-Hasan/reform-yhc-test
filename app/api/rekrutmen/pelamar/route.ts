import { NextResponse, type NextRequest } from "next/server";
import {
  ambilDaftarLamaran,
  cekAksesPelamar,
  type UrutanLamaran,
} from "@/lib/supabase/queries/lamaran";
import {
  PRIORITAS_KANDIDAT,
  type PrioritasKandidat,
} from "@/lib/status";

const URUT_VALID: UrutanLamaran[] = [
  "terbaru",
  "terlama",
  "prioritas_desc",
  "nama_asc",
  "nama_desc",
];

/**
 * Endpoint paginasi + pencarian + filter server-side (Postgres range + GIN pg_trgm)
 * untuk halaman Pelamar. Khusus Super Admin & HCM.
 */
export async function GET(request: NextRequest) {
  if (!(await cekAksesPelamar())) {
    return NextResponse.json({ galat: "Akses ditolak." }, { status: 403 });
  }

  const sp = request.nextUrl.searchParams;
  const halaman = Math.max(1, Number.parseInt(sp.get("halaman") ?? "1", 10) || 1);
  const ukuranHalaman = Math.min(
    50,
    Math.max(1, Number.parseInt(sp.get("ukuran") ?? "12", 10) || 12)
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
    const hasil = await ambilDaftarLamaran({
      lowonganId,
      status,
      prioritas,
      pencarian,
      urut,
      halaman,
      ukuranHalaman,
    });

    return NextResponse.json(hasil, {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store, no-cache, must-revalidate",
      },
    });
  } catch (err) {
    console.error("Gagal memuat daftar pelamar:", err);
    return NextResponse.json(
      { galat: "Gagal memuat daftar pelamar." },
      { status: 500 }
    );
  }
}

// =====================================================
// Edge Function: buat-kejadian-berulang
// Dipanggil via pg_cron setiap hari pukul 00:10 WITA
// Membuat kejadian baru dari seri yang aktif
// =====================================================

import {
  tanggalHariIniWita,
  tanggalLessOrEqual,
  tanggalLessThan,
  hitungKejadianKe,
  hitungKejadianBerikutnya,
  type AturanSeri,
} from "../_shared/pengulangan.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SECRET_KEY = Deno.env.get("SUPABASE_SECRET_KEY");
const CRON_SECRET = Deno.env.get("CRON_SECRET");

// Konfigurasi
const MAX_KEJADIAN_PER_SERI = 31; // Batasi agar tidak overload

interface SeriRow {
  id: number;
  frekuensi: string;
  interval_ulang: number;
  hari_minggu: string[] | null;
  berakhir_pada: string | null;
  jumlah_kejadian: number | null;
  tanggal_mulai_seri: string;
  tanggal_berikutnya: string;
  template_tahap: unknown[];
}

/**
 * Buat Supabase admin client
 */
function buatSupabaseAdmin() {
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    throw new Error("SUPABASE_URL dan SUPABASE_SECRET_KEY harus diset");
  }
  return createClient(SUPABASE_URL, SUPABASE_SECRET_KEY);
}

// Import Deno supabase client
import { createClient } from "npm:@supabase/supabase-js@2";

/**
 * Verifikasi cron secret header
 */
function verifikasiCronSecret(header: string | null): boolean {
  if (!CRON_SECRET) {
    console.warn("CRON_SECRET tidak diset, skip verifikasi");
    return true;
  }

  if (!header) {
    return false;
  }

  // Timing-safe comparison
  if (header.length !== CRON_SECRET.length) {
    return false;
  }

  let result = 0;
  for (let i = 0; i < header.length; i++) {
    result |= header.charCodeAt(i) ^ CRON_SECRET.charCodeAt(i);
  }

  return result === 0;
}

Deno.serve(async (req: Request) => {
  const startTime = Date.now();

  try {
    console.log("=== MULAI BUAT KEJADIAN BERULANG ===");
    console.log("Waktu server:", new Date().toISOString());

    // 1. Verifikasi cron secret
    const authHeader = req.headers.get("x-cron-secret");
    if (!verifikasiCronSecret(authHeader)) {
      console.error("Unauthorized: x-cron-secret tidak valid");
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    // 2. Hitung tanggal hari ini di WITA
    const hariIni = tanggalHariIniWita();
    console.log("Hari ini (WITA):", hariIni);

    const supabase = buatSupabaseAdmin();

    // 3. Ambil semua seri aktif dengan tanggal_berikutnya <= hariIni
    const { data: seriList, error: seriError } = await supabase
      .from("seri_pekerjaan")
      .select("*")
      .eq("aktif", true)
      .lte("tanggal_berikutnya", hariIni)
      .order("tanggal_berikutnya", { ascending: true });

    if (seriError) {
      console.error("Error ambil seri:", seriError);
      throw seriError;
    }

    if (!seriList || seriList.length === 0) {
      console.log("Tidak ada seri yang perlu diproses");
      return new Response(
        JSON.stringify({
          message: "Selesai",
          seriDiproses: 0,
          kejadianDibuat: 0,
          errorCount: 0,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    console.log(`Ditemukan ${seriList.length} seri untuk diproses`);

    // 4. Proses setiap seri
    let totalSeri = 0;
    let totalKejadian = 0;
    const errors: string[] = [];

    for (const seri of seriList as SeriRow[]) {
      totalSeri++;

      try {
        const hasil = await prosesSeri(supabase, seri, hariIni);
        totalKejadian += hasil.dibuat;
        if (hasil.errors.length > 0) {
          errors.push(...hasil.errors.map((e) => `Seri ${seri.id}: ${e}`));
        }
      } catch (err) {
        const msg = `Seri ${seri.id}: ${(err as Error).message}`;
        console.error("Error proses seri:", msg);
        errors.push(msg);
      }
    }

    const elapsed = Date.now() - startTime;
    console.log(`=== SELESAI (${elapsed}ms) ===`);
    console.log(`Seri diproses: ${totalSeri}`);
    console.log(`Kejadian dibuat: ${totalKejadian}`);
    console.log(`Error: ${errors.length}`);

    return new Response(
      JSON.stringify({
        message: "Selesai",
        seriDiproses: totalSeri,
        kejadianDibuat: totalKejadian,
        errorCount: errors.length,
        errors: errors.length > 0 ? errors : undefined,
        elapsedMs: elapsed,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Error fatal:", err);
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});

/**
 * Proses satu seri: buat kejadian sampai tanggal_berikutnya > hariIni
 */
async function prosesSeri(
  supabase: ReturnType<typeof createClient>,
  seri: SeriRow,
  hariIni: string
): Promise<{ dibuat: number; errors: string[] }> {
  let dibuat = 0;
  const errors: string[] = [];

  // Bangun aturan
  const aturan: AturanSeri = {
    frekuensi: seri.frekuensi as AturanSeri["frekuensi"],
    interval_ulang: seri.interval_ulang,
    hari_minggu: seri.hari_minggu || undefined,
    berakhir_pada: seri.berakhir_pada || undefined,
    jumlah_kejadian: seri.jumlah_kejadian || undefined,
  };

  let tanggalBerakhir = seri.tanggal_berikutnya;
  let iterasi = 0;

  // Loop sampai tanggal_berikutnya > hariIni atau null
  while (tanggalBerakhir && tanggalLessOrEqual(tanggalBerakhir, hariIni)) {
    iterasi++;

    // Batasi iterasi untuk mencegah infinite loop
    if (iterasi > MAX_KEJADIAN_PER_SERI) {
      errors.push(
        `Batas maksimal ${MAX_KEJADIAN_PER_SERI} kejadian per seri tercapai`
      );
      console.warn(
        `Seri ${seri.id}: Batas iterasi tercapai, lanjut ke seri berikutnya`
      );
      break;
    }

    // Hitung tanggal berikutnya
    const tanggalBerikutnya = hitungKejadianKe(
      aturan,
      seri.tanggal_mulai_seri,
      hitungNomorKejadian(seri.tanggal_mulai_seri, tanggalBerakhir, aturan) + 1
    );

    try {
      // Panggil RPC untuk buat kejadian
      const { data: pekerjaanId, error: rpcError } = await supabase.rpc(
        "buat_kejadian_seri",
        {
          p_seri_id: seri.id,
          p_tanggal: tanggalBerakhir,
          p_tanggal_berikutnya: tanggalBerikutnya,
        }
      );

      if (rpcError) {
        errors.push(`RPC error: ${rpcError.message}`);
        console.error(`Seri ${seri.id} RPC error:`, rpcError);
      } else if (pekerjaanId) {
        dibuat++;
        console.log(`Seri ${seri.id}: Dibuat pekerjaan ${pekerjaanId} untuk ${tanggalBerakhir}`);
      } else {
        // NULL berarti seri sudah tidak aktif atau ada konflik
        console.log(`Seri ${seri.id}: Skip ${tanggalBerakhir} (null dari RPC)`);
      }

      // Update untuk iterasi berikutnya
      tanggalBerakhir = tanggalBerikutnya;
    } catch (err) {
      errors.push(`Exception: ${(err as Error).message}`);
      console.error(`Seri ${seri.id} exception:`, err);
      break;
    }
  }

  return { dibuat, errors };
}

/**
 * Hitung nomor kejadian dari tanggal mulai ke tanggal tertentu
 * (1-based: tanggalMulaiSeri = kejadian 1)
 */
function hitungNomorKejadian(
  tanggalMulaiSeri: string,
  sampaiTanggal: string,
  aturan: AturanSeri
): number {
  if (!tanggalLessOrEqual(tanggalMulaiSeri, sampaiTanggal)) {
    return 0;
  }

  let n = 1;
  let tanggal: string | null = tanggalMulaiSeri;

  while (tanggal && tanggalLessThan(tanggal, sampaiTanggal)) {
    n++;
    tanggal = hitungKejadianKe(aturan, tanggalMulaiSeri, n);
  }

  return n;
}

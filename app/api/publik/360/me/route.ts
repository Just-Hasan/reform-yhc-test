import { NextResponse, type NextRequest } from "next/server";
import { buatAdmin360 } from "@/lib/360/db";
import {
  bacaSesiPublik360,
  cekStatusJendelaSiklus,
} from "@/lib/360/auth-publik";
import { LABEL_KELOMPOK, type KelompokPenilai } from "@/lib/360/types";

export async function GET(request: NextRequest) {
  const sesi = await bacaSesiPublik360();
  if (!sesi) {
    return NextResponse.json(
      { terautentikasi: false, galat: "Belum terverifikasi." },
      { status: 401 }
    );
  }

  const tokenQuery = request.nextUrl.searchParams.get("token")?.trim();
  const admin = buatAdmin360();

  const { data: siklus } = await admin
    .from("siklus_360")
    .select(
      "id, nama, token_publik, status, periode_mulai, periode_akhir, tautan_mulai, tautan_akhir, hasil_dibuka, kebijakan_json"
    )
    .eq("id", sesi.siklusId)
    .maybeSingle();

  if (!siklus) {
    return NextResponse.json(
      { terautentikasi: false, galat: "Siklus tidak ditemukan." },
      { status: 401 }
    );
  }

  // Jika user membuka tautan siklus yang berbeda dari sesi aktifnya
  if (tokenQuery && siklus.token_publik !== tokenQuery) {
    return NextResponse.json(
      {
        terautentikasi: false,
        bedaSiklus: true,
        galat: "Sesi aktif Anda berasal dari siklus penilaian yang berbeda.",
      },
      { status: 401 }
    );
  }

  const { data: penilai } = await admin
    .from("siklus_360_penilai")
    .select("id, nama, email, unit_nama")
    .eq("id", sesi.penilaiId)
    .eq("siklus_id", sesi.siklusId)
    .maybeSingle();

  if (!penilai) {
    return NextResponse.json(
      { terautentikasi: false, galat: "Data penilai tidak ditemukan." },
      { status: 401 }
    );
  }

  const { data: penugasanRows } = await admin
    .from("siklus_360_penugasan")
    .select(
      "id, peserta_id, kelompok, status, butir_terisi, butir_wajib, dikirim_pada, peserta:peserta_id(id, nama, email, jabatan, unit_nama)"
    )
    .eq("siklus_id", sesi.siklusId)
    .eq("penilai_id", sesi.penilaiId)
    .order("kelompok", { ascending: true });

  interface RowPenugasanMe {
    id: string;
    peserta_id: string;
    kelompok: KelompokPenilai;
    status: "belum" | "draf" | "terkirim";
    butir_terisi: number;
    butir_wajib: number;
    dikirim_pada: string | null;
    peserta: {
      id: string;
      nama: string;
      email: string | null;
      jabatan: string | null;
      unit_nama: string | null;
    } | null;
  }

  const daftarPenugasan = ((penugasanRows ?? []) as unknown as RowPenugasanMe[])
    .filter((row): row is RowPenugasanMe & { peserta: NonNullable<RowPenugasanMe["peserta"]> } =>
      Boolean(row.peserta)
    )
    .map((row) => ({
      id: row.id,
      peserta_id: row.peserta_id,
      kelompok: row.kelompok,
      label_kelompok: LABEL_KELOMPOK[row.kelompok] ?? row.kelompok,
      status: row.status,
      butir_terisi: row.butir_terisi,
      butir_wajib: row.butir_wajib,
      dikirim_pada: row.dikirim_pada,
      peserta: {
        id: row.peserta.id,
        nama: row.peserta.nama,
        jabatan: row.peserta.jabatan ?? null,
        unit_nama: row.peserta.unit_nama ?? null,
      },
    }))
    .sort((a, b) => {
      // Penilaian diri di paling atas, lalu urut alfabetis nama peserta
      if (a.kelompok === "diri" && b.kelompok !== "diri") return -1;
      if (b.kelompok === "diri" && a.kelompok !== "diri") return 1;
      return a.peserta.nama.localeCompare(b.peserta.nama, "id");
    });

  // Cek apakah responden juga adalah peserta yang boleh melihat Laporan Versi Peserta
  let bisaLihatHasil = false;
  if (siklus.hasil_dibuka) {
    const punyaDiri = daftarPenugasan.some((p) => p.kelompok === "diri");
    if (punyaDiri) {
      bisaLihatHasil = true;
    } else {
      const { data: pesertaCocok } = await admin
        .from("siklus_360_peserta")
        .select("id")
        .eq("siklus_id", sesi.siklusId)
        .ilike("email", sesi.email)
        .maybeSingle();
      bisaLihatHasil = Boolean(pesertaCocok);
    }
  }

  const jendela = cekStatusJendelaSiklus(siklus);

  return NextResponse.json({
    terautentikasi: true,
    siklus: {
      id: siklus.id,
      nama: siklus.nama,
      status: siklus.status,
      tautan_mulai: siklus.tautan_mulai,
      tautan_akhir: siklus.tautan_akhir,
      hasil_dibuka: Boolean(siklus.hasil_dibuka),
      jendela_aktif: jendela.aktif,
      alasan_nonaktif: jendela.aktif ? null : jendela.alasan,
      mode_jawaban: siklus.kebijakan_json?.mode_jawaban ?? "wajib_dengan_ragu",
    },
    penilai: {
      id: penilai.id,
      nama: penilai.nama,
      email: penilai.email,
      unit_nama: penilai.unit_nama,
    },
    penugasan: daftarPenugasan,
    bisa_lihat_hasil: bisaLihatHasil,
  });
}

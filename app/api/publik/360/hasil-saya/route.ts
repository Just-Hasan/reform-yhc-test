import { NextResponse } from "next/server";
import { buatAdmin360 } from "@/lib/360/db";
import { bacaSesiPublik360 } from "@/lib/360/auth-publik";
import {
  buildParticipantReportDTO,
  type InputPenugasanHitung,
  type InputPesertaHitung,
} from "@/lib/360/calculator";
import {
  DEFAULT_BOBOT_KELOMPOK,
  DEFAULT_KEBIJAKAN_360,
  type BobotKelompokMap,
  type Kebijakan360,
  type SnapshotInstrumen360,
} from "@/lib/360/types";

/**
 * Laporan 360° Versi Peserta untuk responden yang sudah terverifikasi OTP.
 * Hanya tersedia bila siklus.hasil_dibuka === true dan responden adalah peserta siklus ini.
 * Anonimitas ditegakkan penuh di server via buildParticipantReportDTO.
 */
export async function GET() {
  const sesi = await bacaSesiPublik360();
  if (!sesi) {
    return NextResponse.json(
      { galat: "Sesi berakhir. Silakan verifikasi ulang dengan kode OTP." },
      { status: 401 }
    );
  }

  const admin = buatAdmin360();

  const { data: siklus } = await admin
    .from("siklus_360")
    .select(
      "id, nama, hasil_dibuka, bobot_kelompok_json, kebijakan_json, snapshot_instrumen_json"
    )
    .eq("id", sesi.siklusId)
    .maybeSingle();

  if (!siklus || !siklus.hasil_dibuka || !siklus.snapshot_instrumen_json) {
    return NextResponse.json(
      { galat: "Laporan hasil peserta belum dibuka oleh tim Human Capital." },
      { status: 403 }
    );
  }

  // Temukan peserta milik responden ini (lewat penugasan 'diri' atau kecocokan email)
  let peserta: InputPesertaHitung | null = null;

  const { data: penugasanDiri } = await admin
    .from("siklus_360_penugasan")
    .select("peserta:peserta_id(id, nama, email, jabatan, unit_nama)")
    .eq("siklus_id", sesi.siklusId)
    .eq("penilai_id", sesi.penilaiId)
    .eq("kelompok", "diri")
    .maybeSingle();

  const pesertaDariDiri = Array.isArray(penugasanDiri?.peserta)
    ? penugasanDiri.peserta[0]
    : penugasanDiri?.peserta;

  if (pesertaDariDiri) {
    peserta = pesertaDariDiri as InputPesertaHitung;
  } else {
    const { data: pesertaEmail } = await admin
      .from("siklus_360_peserta")
      .select("id, nama, email, jabatan, unit_nama")
      .eq("siklus_id", sesi.siklusId)
      .ilike("email", sesi.email)
      .maybeSingle();
    if (pesertaEmail) {
      peserta = pesertaEmail as InputPesertaHitung;
    }
  }

  if (!peserta) {
    return NextResponse.json(
      { galat: "Anda tidak terdaftar sebagai peserta yang dinilai pada siklus ini." },
      { status: 404 }
    );
  }

  const { data: penugasanList } = await admin
    .from("siklus_360_penugasan")
    .select(
      "id, peserta_id, penilai_id, kelompok, status, jawaban_json, terbuka_json, dikirim_pada"
    )
    .eq("siklus_id", sesi.siklusId)
    .eq("peserta_id", peserta.id);

  const dto = buildParticipantReportDTO({
    peserta,
    snapshot: siklus.snapshot_instrumen_json as SnapshotInstrumen360,
    bobot: (siklus.bobot_kelompok_json ??
      DEFAULT_BOBOT_KELOMPOK) as BobotKelompokMap,
    kebijakan: (siklus.kebijakan_json ?? DEFAULT_KEBIJAKAN_360) as Kebijakan360,
    penugasan: (penugasanList ?? []) as InputPenugasanHitung[],
  });

  return NextResponse.json({
    siklus_nama: siklus.nama,
    laporan: dto,
  });
}

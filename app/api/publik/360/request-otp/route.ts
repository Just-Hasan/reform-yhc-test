import { NextResponse, type NextRequest } from "next/server";
import { buatAdmin360 } from "@/lib/360/db";
import {
  buatKodeOtp6Digit,
  cekStatusJendelaSiklus,
  COOLDOWN_OTP_DETIK,
  hashOtp360,
  MAKS_REQUEST_OTP_PER_JAM,
  MASA_BERLAKU_OTP_MENIT,
} from "@/lib/360/auth-publik";
import { kirimEmailOtp360 } from "@/lib/360/email";
import { schemaRequestOtp } from "@/lib/360/types";

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { galat: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const parsed = schemaRequestOtp.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { galat: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 }
    );
  }

  const { token, email } = parsed.data;
  const admin = buatAdmin360();

  // 1. Cek siklus berdasarkan token publik
  const { data: siklus, error: errSiklus } = await admin
    .from("siklus_360")
    .select("id, nama, status, tautan_mulai, tautan_akhir, hasil_dibuka")
    .eq("token_publik", token)
    .maybeSingle();

  if (errSiklus || !siklus) {
    return NextResponse.json(
      { galat: "Tautan penilaian 360° tidak ditemukan atau sudah tidak berlaku." },
      { status: 404 }
    );
  }

  // Izinkan login bila jendela pengisian aktif ATAU jika siklus sudah membuka hasil peserta
  const cekJendela = cekStatusJendelaSiklus(siklus);
  const bolehMasukLihatHasil =
    !cekJendela.aktif &&
    Boolean(siklus.hasil_dibuka) &&
    (siklus.status === "berjalan" ||
      siklus.status === "terkunci" ||
      siklus.status === "selesai");

  if (!cekJendela.aktif && !bolehMasukLihatHasil) {
    return NextResponse.json({ galat: cekJendela.alasan }, { status: 403 });
  }

  // 2. Cek apakah email terdaftar di siklus_360_penilai
  const { data: penilai, error: errPenilai } = await admin
    .from("siklus_360_penilai")
    .select("id, nama, email")
    .eq("siklus_id", siklus.id)
    .eq("email", email)
    .maybeSingle();

  if (errPenilai || !penilai) {
    return NextResponse.json(
      {
        galat: `Alamat email "${email}" tidak terdaftar sebagai penilai pada siklus ini. Pastikan ejaan email benar atau hubungi tim Human Capital.`,
      },
      { status: 403 }
    );
  }

  // 3. Rate limiting: cooldown 60 detik & maks 5 request/jam per (siklus_id, email)
  const satuJamLalu = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { data: riwayatOtp } = await admin
    .from("otp_360")
    .select("id, created_at")
    .eq("siklus_id", siklus.id)
    .eq("email", email)
    .gte("created_at", satuJamLalu)
    .order("created_at", { ascending: false });

  const daftarRiwayat = (riwayatOtp ?? []) as Array<{
    id: string;
    created_at: string;
  }>;

  if (daftarRiwayat.length > 0) {
    const terbaruMs = new Date(daftarRiwayat[0].created_at).getTime();
    const selisihDetik = Math.floor((Date.now() - terbaruMs) / 1000);
    if (selisihDetik < COOLDOWN_OTP_DETIK) {
      const sisaDetik = COOLDOWN_OTP_DETIK - selisihDetik;
      return NextResponse.json(
        {
          galat: `Mohon tunggu ${sisaDetik} detik sebelum meminta kode verifikasi baru.`,
          sisaDetik,
        },
        { status: 429 }
      );
    }
  }

  if (daftarRiwayat.length >= MAKS_REQUEST_OTP_PER_JAM) {
    return NextResponse.json(
      {
        galat:
          "Batas maksimum 5 permintaan kode per jam telah tercapai. Silakan coba lagi beberapa saat lagi atau hubungi Human Capital.",
      },
      { status: 429 }
    );
  }

  // 4. Nonaktifkan OTP aktif sebelumnya
  await admin
    .from("otp_360")
    .update({ terpakai_pada: new Date().toISOString() })
    .eq("siklus_id", siklus.id)
    .eq("email", email)
    .is("terpakai_pada", null);

  // 5. Generate OTP 6 digit & simpan hash HMAC-SHA256
  const kode = buatKodeOtp6Digit();
  const kodeHash = hashOtp360(siklus.id, email, kode);
  const kedaluwarsa = new Date(
    Date.now() + MASA_BERLAKU_OTP_MENIT * 60 * 1000
  ).toISOString();

  const { error: errSimpan } = await admin.from("otp_360").insert({
    siklus_id: siklus.id,
    email,
    kode_hash: kodeHash,
    percobaan: 0,
    kedaluwarsa_pada: kedaluwarsa,
  });

  if (errSimpan) {
    console.error("Gagal menyimpan OTP 360:", errSimpan.message);
    return NextResponse.json(
      { galat: "Gagal membuat kode verifikasi. Silakan coba lagi." },
      { status: 500 }
    );
  }

  // 6. Kirim email via Brevo
  const kirim = await kirimEmailOtp360({
    email,
    nama: penilai.nama,
    namaSiklus: siklus.nama,
    kode,
    masaBerlakuMenit: MASA_BERLAKU_OTP_MENIT,
  });

  if (kirim.dilewatiKarenaKonfigurasi) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[DEV 360 OTP] Email=${email} | Siklus=${siklus.nama} | Kode=${kode}`
      );
      return NextResponse.json({
        berhasil: true,
        pesan:
          "Kode verifikasi dibuat (mode pengembangan: cek log server karena BREVO_API_KEY belum diatur).",
        cooldownDetik: COOLDOWN_OTP_DETIK,
      });
    }
    return NextResponse.json(
      {
        galat:
          "Layanan pengiriman email belum dikonfigurasi. Hubungi tim Human Capital.",
      },
      { status: 503 }
    );
  }

  if (kirim.terkirim === 0) {
    return NextResponse.json(
      {
        galat:
          "Gagal mengirim email kode verifikasi. Silakan coba lagi dalam 1 menit.",
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    berhasil: true,
    pesan: `Kode verifikasi 6 digit telah dikirim ke ${email}. Cek kotak masuk atau folder Spam/Promosi.`,
    cooldownDetik: COOLDOWN_OTP_DETIK,
  });
}

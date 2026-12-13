import { NextResponse, type NextRequest } from "next/server";
import { buatAdmin360 } from "@/lib/360/db";
import {
  MAKS_PERCOBAAN_OTP,
  pasangCookieSesi360,
  verifikasiHashOtp360,
} from "@/lib/360/auth-publik";
import { schemaVerifyOtp } from "@/lib/360/types";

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

  const parsed = schemaVerifyOtp.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { galat: parsed.error.issues[0]?.message ?? "Kode tidak valid." },
      { status: 400 }
    );
  }

  const { token, email, kode } = parsed.data;
  const admin = buatAdmin360();

  const { data: siklus } = await admin
    .from("siklus_360")
    .select("id, nama, status")
    .eq("token_publik", token)
    .maybeSingle();

  if (!siklus) {
    return NextResponse.json(
      { galat: "Tautan penilaian tidak ditemukan." },
      { status: 404 }
    );
  }

  const { data: penilai } = await admin
    .from("siklus_360_penilai")
    .select("id, nama, email")
    .eq("siklus_id", siklus.id)
    .eq("email", email)
    .maybeSingle();

  if (!penilai) {
    return NextResponse.json(
      { galat: "Email tidak terdaftar pada siklus ini." },
      { status: 403 }
    );
  }

  // Ambil OTP terbaru yang belum terpakai
  const { data: otpRecord } = await admin
    .from("otp_360")
    .select("id, kode_hash, percobaan, kedaluwarsa_pada, terpakai_pada")
    .eq("siklus_id", siklus.id)
    .eq("email", email)
    .is("terpakai_pada", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!otpRecord) {
    return NextResponse.json(
      {
        galat:
          "Kode verifikasi tidak ditemukan atau sudah digunakan. Silakan minta kode baru.",
      },
      { status: 400 }
    );
  }

  if (new Date(otpRecord.kedaluwarsa_pada).getTime() <= Date.now()) {
    await admin
      .from("otp_360")
      .update({ terpakai_pada: new Date().toISOString() })
      .eq("id", otpRecord.id);
    return NextResponse.json(
      { galat: "Kode verifikasi telah kedaluwarsa. Silakan minta kode baru." },
      { status: 400 }
    );
  }

  if (otpRecord.percobaan >= MAKS_PERCOBAAN_OTP) {
    await admin
      .from("otp_360")
      .update({ terpakai_pada: new Date().toISOString() })
      .eq("id", otpRecord.id);
    return NextResponse.json(
      {
        galat:
          "Kode dikunci karena 5 kali percobaan salah. Silakan minta kode verifikasi baru.",
      },
      { status: 429 }
    );
  }

  const cocok = verifikasiHashOtp360(
    siklus.id,
    email,
    kode,
    otpRecord.kode_hash
  );

  if (!cocok) {
    const percobaanBaru = (otpRecord.percobaan ?? 0) + 1;
    const terkunci = percobaanBaru >= MAKS_PERCOBAAN_OTP;
    await admin
      .from("otp_360")
      .update({
        percobaan: percobaanBaru,
        ...(terkunci ? { terpakai_pada: new Date().toISOString() } : {}),
      })
      .eq("id", otpRecord.id);

    const sisa = Math.max(0, MAKS_PERCOBAAN_OTP - percobaanBaru);
    return NextResponse.json(
      {
        galat: terkunci
          ? "Kode dikunci setelah 5 kali percobaan gagal. Silakan minta kode baru."
          : `Kode verifikasi salah. Sisa percobaan: ${sisa} kali.`,
      },
      { status: terkunci ? 429 : 400 }
    );
  }

  // Cocok: tandai OTP terpakai, catat terakhir_masuk_pada, dan terbitkan HttpOnly JWT cookie
  const sekarang = new Date().toISOString();
  await Promise.all([
    admin
      .from("otp_360")
      .update({ terpakai_pada: sekarang })
      .eq("id", otpRecord.id),
    admin
      .from("siklus_360_penilai")
      .update({ terakhir_masuk_pada: sekarang })
      .eq("id", penilai.id),
  ]);

  const response = NextResponse.json({
    berhasil: true,
    penilai: {
      id: penilai.id,
      nama: penilai.nama,
      email: penilai.email,
    },
  });

  pasangCookieSesi360(response, {
    siklusId: siklus.id,
    penilaiId: penilai.id,
    email: penilai.email,
  });

  return response;
}

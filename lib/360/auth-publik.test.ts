import { describe, expect, it } from "vitest";
import {
  buatKodeOtp6Digit,
  buatTokenSesi360,
  cekStatusJendelaSiklus,
  hashOtp360,
  verifikasiHashOtp360,
  verifikasiTokenSesi360,
} from "./auth-publik";

describe("Keamanan Auth Publik 360° (OTP + Signed JWT)", () => {
  it("menghasilkan OTP 6 digit dan memverifikasi HMAC-SHA256 secara timing-safe", () => {
    const kode = buatKodeOtp6Digit();
    expect(kode).toMatch(/^\d{6}$/);

    const hash = hashOtp360("siklus-1", "User@YHC.org", kode);
    expect(hash).not.toContain(kode); // bukan plaintext
    expect(verifikasiHashOtp360("siklus-1", "user@yhc.org", kode, hash)).toBe(true);
    expect(verifikasiHashOtp360("siklus-1", "user@yhc.org", "000000", hash)).toBe(false);
    expect(verifikasiHashOtp360("siklus-2", "user@yhc.org", kode, hash)).toBe(false);
    expect(verifikasiHashOtp360("siklus-1", "lain@yhc.org", kode, hash)).toBe(false);
  });

  it("menerbitkan dan memverifikasi HS256 JWT serta menolak token dimodifikasi/kedaluwarsa", () => {
    const token = buatTokenSesi360({
      siklusId: "siklus-abc",
      penilaiId: "penilai-xyz",
      email: "Penilai@YHC.org",
    });

    const payload = verifikasiTokenSesi360(token);
    expect(payload?.siklusId).toBe("siklus-abc");
    expect(payload?.penilaiId).toBe("penilai-xyz");
    expect(payload?.email).toBe("penilai@yhc.org");

    // Modifikasi payload JWT (simulasi pemalsuan penilaiId oleh client)
    const [h, , s] = token.split(".");
    const palsuPayload = Buffer.from(
      JSON.stringify({
        siklusId: "siklus-abc",
        penilaiId: "penilai-korban",
        email: "korban@yhc.org",
        iat: payload!.iat,
        exp: payload!.exp,
      })
    ).toString("base64url");
    expect(verifikasiTokenSesi360(`${h}.${palsuPayload}.${s}`)).toBeNull();

    // Token kedaluwarsa ditolak
    const expired = buatTokenSesi360(
      { siklusId: "s1", penilaiId: "p1", email: "a@b.c" },
      -10
    );
    expect(verifikasiTokenSesi360(expired)).toBeNull();
  });

  it("memvalidasi status siklus dan rentang tanggal jendela tautan WITA", () => {
    const tgl = new Date("2026-12-14T04:00:00Z"); // 2026-12-14 12:00 WITA
    expect(
      cekStatusJendelaSiklus(
        { status: "berjalan", tautan_mulai: "2026-12-10", tautan_akhir: "2026-12-20" },
        tgl
      ).aktif
    ).toBe(true);

    expect(
      cekStatusJendelaSiklus(
        { status: "rancangan", tautan_mulai: "2026-12-10", tautan_akhir: "2026-12-20" },
        tgl
      ).aktif
    ).toBe(false);

    expect(
      cekStatusJendelaSiklus(
        { status: "berjalan", tautan_mulai: "2026-12-15", tautan_akhir: "2026-12-20" },
        tgl
      ).aktif
    ).toBe(false);

    expect(
      cekStatusJendelaSiklus(
        { status: "berjalan", tautan_mulai: "2026-12-01", tautan_akhir: "2026-12-13" },
        tgl
      ).aktif
    ).toBe(false);
  });
});

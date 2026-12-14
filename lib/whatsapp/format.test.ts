import { describe, expect, it } from "vitest";
import {
  bangunTautanWaMe,
  normalisasiNomorWhatsapp,
  terapkanVariabelPesanWa,
} from "./format";

describe("Utilitas WhatsApp HRMS (lib/whatsapp/format.ts)", () => {
  it("menormalisasi berbagai format nomor telepon Indonesia menjadi 628xxx", () => {
    expect(normalisasiNomorWhatsapp("0812-3456-7890")).toBe("6281234567890");
    expect(normalisasiNomorWhatsapp("+62 812 3456 7890")).toBe("6281234567890");
    expect(normalisasiNomorWhatsapp("6281234567890")).toBe("6281234567890");
    expect(normalisasiNomorWhatsapp("81234567890")).toBe("6281234567890");
    expect(normalisasiNomorWhatsapp("00628123456789")).toBe("628123456789");
    expect(normalisasiNomorWhatsapp("12345")).toBeNull();
    expect(normalisasiNomorWhatsapp("")).toBeNull();
  });

  it("mengganti seluruh merge tags dengan data pelamar dan jadwal", () => {
    const hasil = terapkanVariabelPesanWa(
      "Halo {nama} ({nama_depan}), jadwal {posisi} di {unit} pada {tanggal} jam {jam} lewat {lokasi}.",
      {
        nama: "Siti Rahmawati",
        posisi: "Staff HR",
        unit: "Human Capital",
        tanggal: "Senin, 16 Des 2026",
        jam: "10:00",
        lokasi: "https://zoom.us/j/123",
      }
    );

    expect(hasil).toBe(
      "Halo Siti Rahmawati (Siti), jadwal Staff HR di Human Capital pada Senin, 16 Des 2026 jam 10:00 lewat https://zoom.us/j/123."
    );
  });

  it("membangun tautan wa.me dengan encoding aman", () => {
    const url = bangunTautanWaMe("6281234567890", "Halo Budi!\nSilakan gabung.");
    expect(url).toBe(
      "https://wa.me/6281234567890?text=Halo%20Budi!%0ASilakan%20gabung."
    );
  });
});

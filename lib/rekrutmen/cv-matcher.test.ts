import { describe, expect, it } from "vitest";
import { hitungKecocokanCv, ekstrakTeksDariKonten } from "./cv-matcher";
import {
  buatPesanPenolakanOtomatis,
  petakanStatusKePublik,
} from "./tahapan";

describe("CV Matcher & Pemetaan Tahapan Rekrutmen", () => {
  it("memberikan skor tinggi pada CV yang cocok dengan persyaratan lowongan", () => {
    const cocok = hitungKecocokanCv({
      judulLowongan: "Frontend Developer Next.js",
      deskripsi: "Membangun antarmuka HRMS berbasis Next.js dan TypeScript.",
      persyaratan:
        "Menguasai React, TypeScript, Tailwind CSS, PostgreSQL, dan Supabase.",
      teksCv:
        "Pengalaman 3 tahun membangun aplikasi web dengan React, Next.js, TypeScript, Tailwind CSS, dan Supabase PostgreSQL.",
    });

    const tidakCocok = hitungKecocokanCv({
      judulLowongan: "Frontend Developer Next.js",
      deskripsi: "Membangun antarmuka HRMS berbasis Next.js dan TypeScript.",
      persyaratan:
        "Menguasai React, TypeScript, Tailwind CSS, PostgreSQL, dan Supabase.",
      teksCv:
        "Pengalaman mengoperasikan alat berat tambang, perawatan mesin diesel, dan keselamatan kerja lapangan.",
    });

    expect(cocok.skor).toBeGreaterThan(60);
    expect(cocok.kataKunciCocok).toContain("typescript");
    expect(cocok.kataKunciCocok).toContain("react");
    expect(tidakCocok.skor).toBeLessThan(15);
  });

  it("mengekstrak teks bersih dari JSON Tiptap", () => {
    const json = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Menguasai Excel dan Payroll HR" }],
        },
      ],
    };
    expect(ekstrakTeksDariKonten(json)).toBe("Menguasai Excel dan Payroll HR");
  });

  it("memetakan 10 status internal HRMS ke 5 kategori induk publik secara akurat", () => {
    expect(petakanStatusKePublik("baru").parentKode).toBe("lamaran_terkirim");
    expect(petakanStatusKePublik("ditinjau").parentKode).toBe("seleksi_berkas");
    expect(petakanStatusKePublik("tes_tertulis").parentKode).toBe("tes_dan_wawancara");
    expect(petakanStatusKePublik("psikotest").parentKode).toBe("tes_dan_wawancara");
    expect(petakanStatusKePublik("wawancara_manajemen").parentKode).toBe("tes_dan_wawancara");
    expect(petakanStatusKePublik("ditawarkan").parentKode).toBe("penawaran_kerja");
    expect(petakanStatusKePublik("diterima").finalState).toBe("diterima");
    expect(petakanStatusKePublik("ditolak").finalState).toBe("ditolak");
  });

  it("menghasilkan pesan penolakan yang otomatis menyebut tahap sebelumnya", () => {
    const drPsikotest = buatPesanPenolakanOtomatis("psikotest", "HR Generalist");
    expect(drPsikotest).toContain("Psikotest");
    expect(drPsikotest).toContain("HR Generalist");

    const drTes = buatPesanPenolakanOtomatis("tes_tertulis", "Staff Finance");
    expect(drTes).toContain("Tes Tertulis");

    const drWawancara2 = buatPesanPenolakanOtomatis("wawancara_2", "IT Lead");
    expect(drWawancara2).toContain("Wawancara Tahap 2");
  });
});

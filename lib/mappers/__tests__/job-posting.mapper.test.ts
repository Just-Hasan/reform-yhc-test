/**
 * Unit tests untuk job-posting.mapper
 * Test mapping dua arah antara database dan domain
 */

import { describe, it, expect } from "vitest";
import {
  dbRowToDomain,
  domainToDbInsert,
  domainToDbUpdate,
  inputToDomain,
  isExpired,
  isReadyToPublish,
  labelJenisKontrak,
  labelModelKerja,
  labelTingkatPengalaman,
  labelStatusLowongan,
} from "../job-posting.mapper";
import type { JobPostingDbRow } from "../job-posting.mapper";
import type { JobPostingInput } from "@/lib/schemas/rekrutmen";

// Sample database row
const sampleDbRow: JobPostingDbRow = {
  id: 1,
  slug: "frontend-developer-ab12",
  judul: "Frontend Developer",
  unit: "IT",
  jenis_kontrak: "full_time",
  model_kerja: "wfo",
  tingkat_pengalaman: "mid_senior",
  lokasi: "Banjarmasin",
  gaji_min: 5000000,
  gaji_maks: 10000000,
  tampilkan_gaji: true,
  deskripsi_json: "Deskripsi lowongan...",
  persyaratan_json: "Persyaratan lowongan...",
  status: "terbit",
  tanggal_requisisi_disetujui: "2024-01-15",
  jumlah_posisi: 2,
  tanggal_terbit: "2024-01-16T00:00:00Z",
  berakhir_pada: "2024-02-15",
  dibuat_oleh: "user-uuid-123",
  dibuat_di: "2024-01-15T00:00:00Z",
  diperbarui_di: "2024-01-16T00:00:00Z",
  dihapus_di: null,
};

// Sample input
const sampleInput: JobPostingInput = {
  judul: "Backend Developer",
  unit: "IT",
  jenisKontrak: "full_time",
  modelKerja: "hybrid",
  tingkatPengalaman: "associate",
  lokasi: "Banjarmasin",
  gajiMin: 6000000,
  gajiMaks: 12000000,
  tampilkanGaji: true,
  deskripsiJson: "Deskripsi Backend Developer...",
  persyaratanJson: "Persyaratan Backend Developer...",
  tanggalRequisisiDisetujui: "2024-01-20",
  jumlahPosisi: 1,
  berakhirPada: "2024-03-20",
};

describe("dbRowToDomain", () => {
  it("konversi database row ke domain dengan benar", () => {
    const domain = dbRowToDomain(sampleDbRow);

    expect(domain.id).toBe(1);
    expect(domain.slug).toBe("frontend-developer-ab12");
    expect(domain.judul).toBe("Frontend Developer");
    expect(domain.unit).toBe("IT");
    expect(domain.jenisKontrak).toBe("full_time");
    expect(domain.modelKerja).toBe("wfo");
    expect(domain.tingkatPengalaman).toBe("mid_senior");
    expect(domain.lokasi).toBe("Banjarmasin");
    expect(domain.gajiMin).toBe(5000000);
    expect(domain.gajiMaks).toBe(10000000);
    expect(domain.tampilkanGaji).toBe(true);
    expect(domain.deskripsiJson).toEqual("Deskripsi lowongan...");
    expect(domain.persyaratanJson).toEqual("Persyaratan lowongan...");
    expect(domain.status).toBe("terbit");
    expect(domain.tanggalRequisisiDisetujui).toBe("2024-01-15");
    expect(domain.jumlahPosisi).toBe(2);
    expect(domain.tanggalTerbit).toBe("2024-01-16T00:00:00Z");
    expect(domain.berakhirPada).toBe("2024-02-15");
    expect(domain.dibuatOleh).toBe("user-uuid-123");
    expect(domain.dibuatDi).toBe("2024-01-15T00:00:00Z");
    expect(domain.diperbaruiDi).toBe("2024-01-16T00:00:00Z");
    expect(domain.dihapusDi).toBeNull();
  });

  it("handle nilai null dengan benar", () => {
    const rowWithNulls: JobPostingDbRow = {
      ...sampleDbRow,
      unit: null,
      jenis_kontrak: null,
      model_kerja: null,
      tingkat_pengalaman: null,
      lokasi: null,
      gaji_min: null,
      gaji_maks: null,
      tampilkan_gaji: false,
      deskripsi_json: null,
      persyaratan_json: null,
      tanggal_requisisi_disetujui: null,
      tanggal_terbit: null,
      berakhir_pada: null,
      dibuat_oleh: null,
    };

    const domain = dbRowToDomain(rowWithNulls);

    expect(domain.unit).toBeNull();
    expect(domain.jenisKontrak).toBeNull();
    expect(domain.modelKerja).toBeNull();
    expect(domain.tingkatPengalaman).toBeNull();
    expect(domain.lokasi).toBeNull();
    expect(domain.gajiMin).toBeNull();
    expect(domain.gajiMaks).toBeNull();
    expect(domain.tampilkanGaji).toBe(false);
    expect(domain.deskripsiJson).toBeNull();
    expect(domain.persyaratanJson).toBeNull();
    expect(domain.tanggalRequisisiDisetujui).toBeNull();
    expect(domain.tanggalTerbit).toBeNull();
    expect(domain.berakhirPada).toBeNull();
    expect(domain.dibuatOleh).toBeNull();
  });
});

describe("domainToDbInsert", () => {
  it("konversi input ke database insert row", () => {
    const dbRow = domainToDbInsert(sampleInput, "backend-developer-xy34", "user-uuid-456");

    expect(dbRow.slug).toBe("backend-developer-xy34");
    expect(dbRow.judul).toBe("Backend Developer");
    expect(dbRow.unit).toBe("IT");
    expect(dbRow.jenis_kontrak).toBe("full_time");
    expect(dbRow.model_kerja).toBe("hybrid");
    expect(dbRow.tingkat_pengalaman).toBe("associate");
    expect(dbRow.lokasi).toBe("Banjarmasin");
    expect(dbRow.gaji_min).toBe(6000000);
    expect(dbRow.gaji_maks).toBe(12000000);
    expect(dbRow.tampilkan_gaji).toBe(true);
    expect(dbRow.status).toBe("draft");
    expect(dbRow.jumlah_posisi).toBe(1);
    expect(dbRow.dibuat_oleh).toBe("user-uuid-456");
  });

  it("handle nilai null/undefined dengan benar", () => {
    const minimalInput: JobPostingInput = {
      judul: "Minimal Job",
      tampilkanGaji: false,
      jumlahPosisi: 1,
    };

    const dbRow = domainToDbInsert(minimalInput, "minimal-job", "user-uuid");

    expect(dbRow.slug).toBe("minimal-job");
    expect(dbRow.judul).toBe("Minimal Job");
    expect(dbRow.unit).toBeNull();
    expect(dbRow.jenis_kontrak).toBeNull();
    expect(dbRow.model_kerja).toBeNull();
    expect(dbRow.tingkat_pengalaman).toBeNull();
    expect(dbRow.lokasi).toBeNull();
    expect(dbRow.gaji_min).toBeNull();
    expect(dbRow.gaji_maks).toBeNull();
    expect(dbRow.tampilkan_gaji).toBe(false);
    expect(dbRow.deskripsi_json).toBeNull();
    expect(dbRow.persyaratan_json).toBeNull();
    expect(dbRow.status).toBe("draft");
    expect(dbRow.jumlah_posisi).toBe(1);
  });
});

describe("domainToDbUpdate", () => {
  it("konversi hanya field yang berubah", () => {
    const partialUpdate: Partial<JobPostingInput> = {
      judul: "Updated Title",
      lokasi: "Jakarta",
    };

    const dbUpdate = domainToDbUpdate(partialUpdate);

    expect(dbUpdate.judul).toBe("Updated Title");
    expect(dbUpdate.lokasi).toBe("Jakarta");
    expect(dbUpdate.unit).toBeUndefined();
    expect(dbUpdate.jenis_kontrak).toBeUndefined();
  });

  it("handle semua field", () => {
    const fullUpdate: JobPostingInput = {
      ...sampleInput,
    };

    const dbUpdate = domainToDbUpdate(fullUpdate);

    expect(dbUpdate.judul).toBe("Backend Developer");
    expect(dbUpdate.unit).toBe("IT");
    expect(dbUpdate.jenis_kontrak).toBe("full_time");
    expect(dbUpdate.model_kerja).toBe("hybrid");
    expect(dbUpdate.tingkat_pengalaman).toBe("associate");
    expect(dbUpdate.lokasi).toBe("Banjarmasin");
    expect(dbUpdate.gaji_min).toBe(6000000);
    expect(dbUpdate.gaji_maks).toBe(12000000);
    expect(dbUpdate.tampilkan_gaji).toBe(true);
    expect(dbUpdate.deskripsi_json).toEqual("Deskripsi Backend Developer...");
    expect(dbUpdate.persyaratan_json).toEqual("Persyaratan Backend Developer...");
    expect(dbUpdate.tanggal_requisisi_disetujui).toBe("2024-01-20");
    expect(dbUpdate.jumlah_posisi).toBe(1);
    expect(dbUpdate.berakhir_pada).toBe("2024-03-20");
  });
});

describe("inputToDomain", () => {
  it("konversi input ke partial domain", () => {
    const domain = inputToDomain(sampleInput);

    expect(domain.judul).toBe("Backend Developer");
    expect(domain.unit).toBe("IT");
    expect(domain.jenisKontrak).toBe("full_time");
    expect(domain.modelKerja).toBe("hybrid");
    expect(domain.tingkatPengalaman).toBe("associate");
    expect(domain.lokasi).toBe("Banjarmasin");
    expect(domain.status).toBe("draft");
  });
});

describe("isExpired", () => {
  it("return false untuk lowongan draft", () => {
    const domain = dbRowToDomain(sampleDbRow);
    domain.status = "draft";

    expect(isExpired(domain)).toBe(false);
  });

  it("return false untuk lowongan terbit tanpa berakhir_pada", () => {
    const domain = dbRowToDomain({ ...sampleDbRow, berakhir_pada: null });

    expect(isExpired(domain)).toBe(false);
  });

  it("return false untuk lowongan terbit dengan berakhir_pada di masa depan", () => {
    const futureDate = new Date();
    futureDate.setFullYear(futureDate.getFullYear() + 1);
    const domain = dbRowToDomain({
      ...sampleDbRow,
      berakhir_pada: futureDate.toISOString().split("T")[0],
    });

    expect(isExpired(domain)).toBe(false);
  });

  it("return true untuk lowongan terbit dengan berakhir_pada di masa lalu", () => {
    const domain = dbRowToDomain({
      ...sampleDbRow,
      status: "terbit",
      berakhir_pada: "2020-01-01",
    });

    expect(isExpired(domain)).toBe(true);
  });
});

describe("isReadyToPublish", () => {
  it("return true jika semua field wajib terisi", () => {
    const domain = {
      judul: "Job Title",
      jenisKontrak: "full_time" as const,
      modelKerja: "wfo" as const,
      tingkatPengalaman: "mid_senior" as const,
      lokasi: "Location",
      deskripsiJson: JSON.stringify({ type: "doc", content: [] }),
      persyaratanJson: JSON.stringify({ type: "doc", content: [] }),
      tanggalRequisisiDisetujui: "2024-01-15",
    };

    expect(isReadyToPublish(domain)).toBe(true);
  });

  it("return false jika ada field wajib yang kosong", () => {
    const domain1 = {
      jenisKontrak: "full_time" as const,
      modelKerja: "wfo" as const,
      tingkatPengalaman: "mid_senior" as const,
      lokasi: "Location",
      deskripsiJson: JSON.stringify({ type: "doc", content: [] }),
      persyaratanJson: JSON.stringify({ type: "doc", content: [] }),
      tanggalRequisisiDisetujui: "2024-01-15",
    };

    expect(isReadyToPublish(domain1)).toBe(false);

    const domain2 = {
      judul: "Job Title",
      modelKerja: "wfo" as const,
      tingkatPengalaman: "mid_senior" as const,
      lokasi: "Location",
      deskripsiJson: JSON.stringify({ type: "doc", content: [] }),
      persyaratanJson: JSON.stringify({ type: "doc", content: [] }),
      tanggalRequisisiDisetujui: "2024-01-15",
    };

    expect(isReadyToPublish(domain2)).toBe(false);
  });
});

describe("Label constants", () => {
  it("labelJenisKontrak memiliki semua enum values", () => {
    expect(labelJenisKontrak.full_time).toBe("Penuh Waktu");
    expect(labelJenisKontrak.part_time).toBe("Paruh Waktu");
    expect(labelJenisKontrak.kontrak).toBe("Kontrak");
    expect(labelJenisKontrak.magang).toBe("Magang");
  });

  it("labelModelKerja memiliki semua enum values", () => {
    expect(labelModelKerja.wfo).toBe("WFO");
    expect(labelModelKerja.wfh).toBe("WFH");
    expect(labelModelKerja.hybrid).toBe("Hybrid");
  });

  it("labelTingkatPengalaman memiliki semua enum values", () => {
    expect(labelTingkatPengalaman.entry).toBe("Entry Level");
    expect(labelTingkatPengalaman.associate).toBe("Associate");
    expect(labelTingkatPengalaman.mid_senior).toBe("Mid-Senior");
    expect(labelTingkatPengalaman.direktur).toBe("Direktur");
  });

  it("labelStatusLowongan memiliki semua enum values", () => {
    expect(labelStatusLowongan.draft).toBe("Draft");
    expect(labelStatusLowongan.terbit).toBe("Terbit");
    expect(labelStatusLowongan.ditutup).toBe("Ditutup");
  });
});

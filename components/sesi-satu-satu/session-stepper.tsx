"use client";

/**
 * Mesin fase sesi satu-satu.
 *
 * Sesi berjalan dalam tiga fase:
 *   persiapan -> serah ke karyawan (skor + nilai) -> serah kembali (percakapan + isu + tinjau)
 *
 * Fase ditentukan oleh `langkah_terakhir` sehingga draf yang ditutup di
 * tengah jalan selalu dilanjutkan pada layar yang benar.
 *
 * Aturan kerahasiaan: selama fase karyawan, judul maupun isi langkah
 * pelaksana TIDAK boleh ada di DOM. Karena itu navigasi hanya berisi
 * langkah milik fase yang sedang berjalan.
 */

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, Lock } from "lucide-react";

import {
  Stepper,
  StepperContent,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperNav,
  StepperPanel,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
} from "@/components/reui/stepper";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";

import { ambilDataFase, handoverSession } from "@/lib/actions/sesi-satu-satu";
import {
  AWAL_FASE,
  DESKRIPSI_LANGKAH,
  JUDUL_LANGKAH,
  LANGKAH_PER_FASE,
  faseDariLangkah,
  type DataFase,
  type SessionHeader,
} from "@/lib/sesi-satu-satu";

import { StepPersiapan } from "./step-persiapan";
import { StepSkor } from "./step-skor";
import { StepNilai } from "./step-nilai";
import { StepPercakapan } from "./step-percakapan";
import { StepIsu } from "./step-isu";
import { StepTinjau } from "./step-tinjau";

/** Langkah yang terkunci (tidak bisa dibuka) pada tiap fase. */
const LANGKAH_TERKUNCI: Record<string, number[]> = {
  persiapan: [],
  karyawan: [],
  pelaksana: [2, 3],
};

interface SessionStepperProps {
  header: SessionHeader;
}

export function SessionStepper({ header }: SessionStepperProps) {
  const router = useRouter();

  const [langkahTerakhir, setLangkahTerakhir] = useState(
    header.langkah_terakhir
  );
  const [layar, setLayar] = useState<"serah" | "langkah">("serah");
  const [stepAktif, setStepAktif] = useState(header.langkah_terakhir);
  const [data, setData] = useState<DataFase>({});
  const [memuat, setMemuat] = useState(true);
  const [menyimpan, setMenyimpan] = useState(false);

  const fase = faseDariLangkah(langkahTerakhir);
  const langkahFase = LANGKAH_PER_FASE[fase];
  const terkunci = LANGKAH_TERKUNCI[fase];

  // Navigasi: pada fase pelaku, langkah 2-3 tetap terlihat sebagai
  // langkah terkunci, tetapi isinya tidak pernah dirender.
  const navLangkah = useMemo(() => {
    if (fase === "pelaksana") return [2, 3, 4, 5, 6];
    return langkahFase;
  }, [fase, langkahFase]);

  // Selalu kembali ke layar serah saat fase berpindah.
  useEffect(() => {
    setLayar("serah");
    setStepAktif(AWAL_FASE[fase]);
  }, [fase]);

  // Muat data fase. Pada fase pelaku, data persiapan dan karyawan juga
  // dimuat karena dipakai pada langkah tinjau.
  useEffect(() => {
    let batal = false;

    async function muat() {
      setMemuat(true);

      if (fase === "pelaksana") {
        const [persiapan, karyawan, pelaksana] = await Promise.all([
          ambilDataFase(header.id, "persiapan"),
          ambilDataFase(header.id, "karyawan"),
          ambilDataFase(header.id, "pelaksana"),
        ]);
        if (batal) return;
        setData({
          persiapan: persiapan.berhasil ? persiapan.data?.persiapan : undefined,
          karyawan: karyawan.berhasil ? karyawan.data?.karyawan : undefined,
          pelaksana: pelaksana.berhasil ? pelaksana.data?.pelaksana : undefined,
        });
      } else {
        const hasil = await ambilDataFase(header.id, fase);
        if (batal) return;
        setData(hasil.berhasil ? (hasil.data ?? {}) : {});
      }

      setMemuat(false);
    }

    muat();
    return () => {
      batal = true;
    };
  }, [header.id, fase]);

  async function serah(target: "karyawan" | "pelaksana") {
    console.log("[sesi-satu-satu] serah: memanggil server", {
      id: header.id,
      target,
      langkah_terakhir: langkahTerakhir,
    });

    setMenyimpan(true);
    const hasil = await handoverSession(header.id, target);
    setMenyimpan(false);

    console.log("[sesi-satu-satu] serah: hasil server", {
      target,
      berhasil: hasil.berhasil,
      pesan: hasil.berhasil ? hasil.pesan : hasil.galat,
    });

    if (!hasil.berhasil) {
      toast.error(hasil.galat);
      return;
    }

    toast.success(hasil.pesan);
    setLangkahTerakhir(target === "karyawan" ? 2 : 4);
    router.refresh();
  }

  function handleTersimpan(step: number) {
    setLangkahTerakhir((nilai) => Math.max(nilai, step));
  }

  const indexFase = langkahFase.indexOf(stepAktif);
  const posisi = indexFase >= 0 ? indexFase + 1 : 1;

  if (layar === "serah") {
    return (
      <LayarSerah
        fase={fase}
        kode={header.kode}
        memuat={memuat}
        onMulai={() => setLayar("langkah")}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">
            Langkah {posisi} dari {langkahFase.length} · {JUDUL_LANGKAH[stepAktif]}
          </span>
          <span className="text-muted-foreground">Sesi {header.kode}</span>
        </div>
        <Progress value={(posisi / langkahFase.length) * 100} />
      </div>

      <Stepper
        value={stepAktif}
        onValueChange={(step) => {
          if (terkunci.includes(step)) return;
          setStepAktif(step);
        }}
        orientation="horizontal"
        className="w-full"
      >
        <StepperNav className="flex-col items-stretch gap-1 sm:flex-row sm:items-center">
          {navLangkah.map((nomor) => {
            const isTerkunci = terkunci.includes(nomor);
            return (
              <StepperItem
                key={nomor}
                step={nomor}
                completed={!isTerkunci && nomor < stepAktif}
                disabled={isTerkunci}
                className="justify-start sm:justify-center"
              >
                <StepperTrigger
                  className="w-full justify-start sm:w-auto sm:justify-center"
                  render={
                    <Button
                      variant="ghost"
                      className="h-auto w-full justify-start gap-2 px-2 py-2 text-left sm:justify-center"
                    />
                  }
                >
                  <StepperIndicator>
                    {isTerkunci ? <Lock className="size-3" /> : nomor}
                  </StepperIndicator>
                  <span className="flex flex-col">
                    <StepperTitle>{JUDUL_LANGKAH[nomor]}</StepperTitle>
                    <StepperDescription className="hidden sm:block">
                      {isTerkunci ? "Sudah dikunci" : DESKRIPSI_LANGKAH[nomor]}
                    </StepperDescription>
                  </span>
                </StepperTrigger>
                {nomor !== navLangkah[navLangkah.length - 1] && (
                  <StepperSeparator className="hidden sm:block" />
                )}
              </StepperItem>
            );
          })}
        </StepperNav>

        <StepperPanel>
          {memuat ? (
            <Skeleton className="h-72 w-full" />
          ) : (
            <>
              {/*
                Langkah milik fase yang sedang berjalan tetap ter-mount
                meskipun tidak aktif, supaya isian tidak hilang saat user
                berpindah tab (mis. skor -> nilai YHC).
                Langkah fase lain tidak pernah ter-mount, jadi isi langkah
                pemandu tidak pernah masuk DOM saat fase karyawan.
              */}
              <StepperContent value={1} forceMount={langkahFase.includes(1)}>
                <StepPersiapan
                  id={header.id}
                  data={data.persiapan}
                  onTersimpan={handleTersimpan}
                  onSerah={() => serah("karyawan")}
                  sedangMenyimpan={menyimpan}
                />
              </StepperContent>

              <StepperContent value={2} forceMount={langkahFase.includes(2)}>
                <StepSkor
                  id={header.id}
                  data={data.karyawan}
                  onTersimpan={handleTersimpan}
                  onLanjut={() => setStepAktif(3)}
                />
              </StepperContent>

              <StepperContent value={3} forceMount={langkahFase.includes(3)}>
                <StepNilai
                  id={header.id}
                  data={data.karyawan}
                  onTersimpan={handleTersimpan}
                  onSerah={() => serah("pelaksana")}
                  sedangMenyimpan={menyimpan}
                />
              </StepperContent>

              <StepperContent value={4} forceMount={langkahFase.includes(4)}>
                <StepPercakapan
                  id={header.id}
                  data={data.pelaksana}
                  onTersimpan={handleTersimpan}
                  onLanjut={() => setStepAktif(5)}
                />
              </StepperContent>

              <StepperContent value={5} forceMount={langkahFase.includes(5)}>
                <StepIsu
                  id={header.id}
                  data={data.pelaksana}
                  onTersimpan={handleTersimpan}
                  onLanjut={() => setStepAktif(6)}
                />
              </StepperContent>

              <StepperContent value={6} forceMount={langkahFase.includes(6)}>
                <StepTinjau
                  id={header.id}
                  data={data}
                  onSelesai={() => router.push("/sesi-satu-satu")}
                />
              </StepperContent>
            </>
          )}
        </StepperPanel>
      </Stepper>
    </div>
  );
}

/* =====================================================
 * Layar serah
 * ===================================================== */

interface LayarSerahProps {
  fase: "persiapan" | "karyawan" | "pelaksana";
  kode: string;
  memuat: boolean;
  onMulai: () => void;
}

const TEKS_SERAH: Record<
  "persiapan" | "karyawan" | "pelaksana",
  { judul: string; deskripsi: string; tombol: string; catatan: string[] }
> = {
  persiapan: {
    judul: "Menyiapkan sesi",
    deskripsi:
      "Lengkapi data dasar sesi dan baca skrip pembuka kerahasiaan kepada penutur sebelum sesi dimulai.",
    tombol: "Mulai langkah persiapan",
    catatan: [
      "Pastikan tanggal, unit kerja, masa kerja, status kerja, dan kanal sudah benar.",
      "Skrip kerahasiaan wajib dibacakan dan dicentang.",
      "Sesi baru dapat dilanjutkan setelah serah ke karyawan.",
    ],
  },
  karyawan: {
    judul: "Serah ke karyawan",
    deskripsi:
      "Serahkan perangkat kepada karyawan. Pemandu boleh membantu teknis, tetapi tidak boleh melihat, membacakan, atau memengaruhi jawaban.",
    tombol: "Mulai pengisian",
    catatan: [
      "Karyawan mengisi penilaian dan nilai YHC secara mandiri.",
      "Jawaban karyawan tidak boleh dibaca atau diperbaiki oleh pemandu.",
      "Langkah lain pada fase ini sengaja tidak ditampilkan.",
    ],
  },
  pelaksana: {
    judul: "Serah kembali ke pemandu",
    deskripsi:
      "Kembali ke mode pemandu. Lanjutkan dengan percakapan, pencatatan isu, dan peninjauan akhir.",
    tombol: "Lanjut ke langkah pemandu",
    catatan: [
      "Langkah yang sudah diisi karyawan sudah terkunci dan tidak dapat diubah.",
      "Isu yang tercatat akan masuk ke daftar tindak lanjut.",
      "Sesi baru dianggap selesai setelah langkah tinjau disimpan.",
    ],
  },
};

function LayarSerah({ fase, kode, memuat, onMulai }: LayarSerahProps) {
  const teks = TEKS_SERAH[fase];

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {teks.judul} · Sesi {kode}
        </CardTitle>
        <CardDescription>{teks.deskripsi}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {teks.catatan.map((catatan) => (
            <li key={catatan}>{catatan}</li>
          ))}
        </ul>

        <Button onClick={onMulai} disabled={memuat}>
          {teks.tombol}
          <ArrowRight className="size-4" />
        </Button>
      </CardContent>
    </Card>
  );
}

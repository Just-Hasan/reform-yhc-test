import { notFound } from "next/navigation";
import { buatAdmin360 } from "@/lib/360/db";
import { cekStatusJendelaSiklus } from "@/lib/360/auth-publik";
import { Portal360Client } from "@/components/features/kinerja-360/publik/portal-360-client";

export const metadata = {
  title: "Portal Penilaian 360° – Yayasan Hasnur Centre",
};

export default async function HalamanPortal360({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const admin = buatAdmin360();

  const { data: siklus } = await admin
    .from("siklus_360")
    .select("nama, status, tautan_mulai, tautan_akhir, hasil_dibuka")
    .eq("token_publik", token)
    .maybeSingle();

  if (!siklus) {
    notFound();
  }

  const jendela = cekStatusJendelaSiklus(siklus);

  return (
    <Portal360Client
      token={token}
      siklusInfo={{
        nama: siklus.nama,
        status: siklus.status,
        tautan_mulai: siklus.tautan_mulai,
        tautan_akhir: siklus.tautan_akhir,
        jendela_aktif: jendela.aktif,
        alasan_nonaktif: jendela.aktif ? null : jendela.alasan,
        hasil_dibuka: Boolean(siklus.hasil_dibuka),
      }}
    />
  );
}

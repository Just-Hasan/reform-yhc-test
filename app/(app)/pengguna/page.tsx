/**
 * Halaman Manajemen Pengguna (Khusus Super Admin & HCM).
 * Mengatur peran staf HR dan izin akses modul Sesi Satu-Satu.
 */

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { DaftarPengguna } from "@/components/features/pengguna/daftar-pengguna";
import {
  ambilDaftarPenggunaLengkap,
  ambilProfilSaya,
} from "@/lib/supabase/queries/pengguna";

async function KontenPengguna() {
  const profil = await ambilProfilSaya();

  if (!profil || (profil.peran !== "super_admin" && profil.peran !== "hcm")) {
    redirect("/beranda");
  }

  const daftar = await ambilDaftarPenggunaLengkap();

  return (
    <DaftarPengguna
      penggunaAwal={daftar}
      sayaId={profil.id}
      sayaPeran={profil.peran}
    />
  );
}

export default function HalamanPengguna() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pengguna</h1>
        <p className="text-sm text-muted-foreground">
          Kelola peran tim Human Capital dan izin akses modul Sesi Satu-Satu
        </p>
      </div>

      <Suspense
        fallback={
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-28 rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-96 w-full rounded-xl" />
          </div>
        }
      >
        <KontenPengguna />
      </Suspense>
    </div>
  );
}

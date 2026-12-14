import { Suspense } from "react";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { ambilSemuaCatatanAkses } from "@/lib/actions/follow-up";
import { tanggalHariIniWita360 } from "@/lib/360/auth-publik";
import { DaftarFollowUp } from "@/components/features/follow-up/daftar";
import { GridSkeleton } from "@/components/features/follow-up/skeleton";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "To-Do List – Re:Form",
};

async function TodoListContent() {
  const [profil, semuaCatatan] = await Promise.all([
    ambilProfilSaya(),
    ambilSemuaCatatanAkses(),
  ]);

  const hariIniWita = tanggalHariIniWita360();

  return (
    <DaftarFollowUp
      catatanAwal={semuaCatatan}
      profilId={profil?.id ?? ""}
      hariIniWita={hariIniWita}
    />
  );
}

export default function HalamanTodoList() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">To-Do List</h1>
        <p className="text-sm text-muted-foreground">
          Daftar tugas, tindak lanjut, PIC, prioritas, tenggat, dan catatan
          dokumen bergaya Google Docs
        </p>
      </div>

      <Suspense fallback={<GridSkeleton />}>
        <TodoListContent />
      </Suspense>
    </div>
  );
}

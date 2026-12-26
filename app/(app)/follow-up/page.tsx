import { Suspense } from "react";
import {
  ambilOpsiKolaborator,
  ambilProfilSaya,
} from "@/lib/supabase/queries/pengguna";
import {
  ambilSemuaCatatanAkses,
  ambilUserIdsWebPushAktif,
} from "@/lib/actions/follow-up";
import { tanggalHariIniWita360 } from "@/lib/360/auth-publik";
import { NotionTodoBoard } from "@/components/features/follow-up/notion-todo-board";
import { GridSkeleton } from "@/components/features/follow-up/skeleton";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "To-Do List & Schedule – Re:Form",
};

async function TodoListContent() {
  const [profil, semuaCatatan, daftarStaf, userIdsPushAktif] =
    await Promise.all([
      ambilProfilSaya(),
      ambilSemuaCatatanAkses(),
      ambilOpsiKolaborator(),
      ambilUserIdsWebPushAktif(),
    ]);

  const hariIniWita = tanggalHariIniWita360();

  return (
    <NotionTodoBoard
      catatanAwal={semuaCatatan}
      profilId={profil?.id ?? ""}
      hariIniWita={hariIniWita}
      daftarStaf={daftarStaf}
      userIdsPushAktif={userIdsPushAktif}
    />
  );
}

export default function HalamanTodoList() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          To-Do List & Schedule
        </h1>
        <p className="text-sm text-muted-foreground">
          Kelola daftar tugas dan jadwal kerja harian ala Notion — otomatis
          tersinkron ke Kalender Kegiatan dengan pengingat Web Push ke PIC
        </p>
      </div>

      <Suspense fallback={<GridSkeleton />}>
        <TodoListContent />
      </Suspense>
    </div>
  );
}

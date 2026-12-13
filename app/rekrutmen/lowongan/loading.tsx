/**
 * Loading state untuk halaman daftar lowongan
 */

import { GridSkeleton } from "@/components/features/rekrutmen/skeleton";

export default function Loading() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Lowongan</h1>
        <p className="text-sm text-muted-foreground">
          Kelola lowongan kerja
        </p>
      </div>
      <GridSkeleton />
    </div>
  );
}

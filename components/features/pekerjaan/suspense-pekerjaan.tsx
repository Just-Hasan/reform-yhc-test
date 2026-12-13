/**
 * Komponen Suspense Granular untuk Halaman Pekerjaan
 * OPTIMIZED untuk Next.js 16.3 Instant Navigations
 *
 * Setiap komponen memiliki skeleton loading state
 * sehingga Suspense bisa streaming secara independen
 */

import { ClipboardList, Plus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * Header skeleton untuk Suspense
 */
export function HeaderPekerjaan() {
  return (
    <div className="flex items-center justify-between">
      <div>
        <h1 className="text-2xl font-bold">Re:Track</h1>
        <p className="text-sm text-muted-foreground">
          Kelola pekerjaan Human Capital Anda
        </p>
      </div>
      <Button nativeButton={false} render={<Link href="/pekerjaan/baru" />}>
        <span className="mr-2">+</span>
        Pekerjaan Baru
      </Button>
    </div>
  );
}

HeaderPekerjaan.Skeleton = function HeaderSkeleton() {
  return (
    <div className="flex items-center justify-between">
      <div className="space-y-2">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-4 w-64" />
      </div>
      <Skeleton className="h-10 w-40" />
    </div>
  );
};

/**
 * Filter skeleton untuk Suspense
 */
interface FilterPekerjaanProps {
  filterAwal?: {
    pencarian?: string;
    urut?: string;
    halaman?: number;
    jenis?: string;
  };
}

export function FilterPekerjaan({ filterAwal }: FilterPekerjaanProps) {
  // Filter controls akan dirender oleh komponen client
  // Ini hanya placeholder untuk SSR
  return null;
}

FilterPekerjaan.Skeleton = function FilterSkeleton() {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2">
        <Skeleton className="h-9 w-full max-w-md" />
      </div>
      <Skeleton className="h-9 w-40" />
    </div>
  );
};

/**
 * Skeleton untuk daftar pekerjaan
 */
export function SkeletonPekerjaan() {
  return (
    <div className="space-y-4">
      {/* Tabs skeleton */}
      <div className="flex gap-2">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-9 w-20" />
        ))}
      </div>

      {/* Search & Sort skeleton */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-9 w-full max-w-md" />
        <Skeleton className="h-9 w-40" />
      </div>

      {/* Card skeletons */}
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="border rounded-lg p-4 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 space-y-2">
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-4" />
                <Skeleton className="h-5 w-48" />
              </div>
              <Skeleton className="h-4 w-full" />
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-5 w-16" />
              </div>
              {/* Progress bar skeleton for proyek */}
              <Skeleton className="h-2 w-full mt-2" />
            </div>
            <div className="flex items-center gap-1">
              <Skeleton className="h-8 w-8" />
              <Skeleton className="h-8 w-8" />
            </div>
          </div>
        </div>
      ))}

      {/* Pagination skeleton */}
      <div className="flex items-center justify-center gap-2">
        <Skeleton className="h-8 w-8" />
        <Skeleton className="h-8 w-8" />
        <Skeleton className="h-8 w-8" />
        <Skeleton className="h-8 w-8" />
        <Skeleton className="h-8 w-8" />
      </div>
    </div>
  );
}

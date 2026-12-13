/**
 * Skeleton Components untuk Detail Halaman
 * OPTIMIZED untuk Next.js 16.3 Instant Navigations
 *
 * Setiap skeleton sesuai dengan Suspense boundary
 */

import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/**
 * Header skeleton - loading state untuk header
 */
export function DetailHeaderSkeleton() {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex items-start gap-4">
        <Skeleton className="h-9 w-9" />
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-5 w-16" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-5 w-32" />
          </div>
        </div>
      </div>
      <Skeleton className="h-10 w-32" />
    </div>
  );
}

/**
 * Info sidebar skeleton - loading state untuk sidebar
 */
export function DetailInfoSkeleton() {
  return (
    <div className="space-y-4">
      {/* Info Card */}
      <div className="border rounded-lg p-4 space-y-4">
        {/* Dibuat oleh */}
        <div className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-6 w-6 rounded-full" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>

        <div className="h-px bg-border" />

        {/* Penanggung jawab */}
        <div className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-6 w-6 rounded-full" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>

        <div className="h-px bg-border" />

        {/* Tanggal */}
        <div className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-4 w-40" />
        </div>
      </div>

      {/* Kategori Card */}
      <div className="border rounded-lg p-4 space-y-3">
        <Skeleton className="h-4 w-20" />
        <div className="flex gap-2">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-5 w-20" />
        </div>
      </div>

      {/* Kolaborator Card */}
      <div className="border rounded-lg p-4 space-y-3">
        <Skeleton className="h-4 w-24" />
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-6 w-6 rounded-full" />
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-6 w-6 rounded-full" />
            <Skeleton className="h-4 w-28" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Tahap content skeleton - loading state untuk tahap
 */
export function TahapContentSkeleton() {
  return (
    <div className="space-y-6">
      {/* Keterangan Card */}
      <div className="border rounded-lg p-4 space-y-3">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>

      {/* Tahap Card */}
      <div className="border rounded-lg p-4 space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-8 w-24" />
        </div>

        <div className="space-y-2">
          {/* Tahap items */}
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-4 rounded-full" />
                <Skeleton className="h-4 w-32" />
              </div>
              <div className="flex items-center gap-3">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-5 w-16" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Sidebar skeleton - loading state untuk semua sidebar
 */
export function SidebarSkeleton() {
  return (
    <div className="space-y-6">
      <DetailInfoSkeleton />
    </div>
  );
}

import { GridSkeleton } from "@/components/features/follow-up/skeleton";

export default function Loading() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Follow Up</h1>
        <p className="text-sm text-muted-foreground">
          Brain dump dan catatan untuk pekerjaan
        </p>
      </div>
      <GridSkeleton />
    </div>
  );
}

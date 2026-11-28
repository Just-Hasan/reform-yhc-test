/**
 * Badge untuk status lowongan
 */

import { Badge } from "@/components/ui/badge";
import type { StatusLowongan } from "@/lib/schemas/rekrutmen";
import { labelStatusLowongan } from "@/lib/mappers/job-posting.mapper";
import { Clock } from "lucide-react";

interface BadgeStatusProps {
  status: StatusLowongan;
  isExpired?: boolean;
}

export function BadgeStatus({ status, isExpired }: BadgeStatusProps) {
  // Jika expired, tampilkan badge khusus
  if (isExpired && status === "terbit") {
    return (
      <Badge variant="secondary" className="gap-1">
        <Clock className="size-3" />
        Kedaluwarsa
      </Badge>
    );
  }

  // Badge untuk setiap status
  const statusConfig: Record<StatusLowongan, { variant: "default" | "secondary" | "outline" | "destructive"; className?: string }> = {
    draft: { variant: "secondary" },
    terbit: { variant: "default" },
    ditutup: { variant: "outline" },
  };

  const config = statusConfig[status];

  return (
    <Badge variant={config.variant} className={config.className}>
      {labelStatusLowongan[status]}
    </Badge>
  );
}

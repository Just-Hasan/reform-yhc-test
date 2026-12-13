"use client";

/**
 * Empty state untuk daftar follow-up
 */

import { FileText, Lock, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";

interface EmptyStateProps {
  filter: "punya_saya" | "publik" | "semua";
  onBuatBaru?: () => void;
}

export function EmptyState({ filter, onBuatBaru }: EmptyStateProps) {
  const config = {
    punya_saya: {
      icon: FileText,
      title: "Belum ada catatan",
      description: "Mulai brain dump dengan membuat catatan baru.",
    },
    publik: {
      icon: Globe,
      title: "Belum ada catatan publik",
      description: "Belum ada catatan publik dari pengguna lain.",
    },
    semua: {
      icon: FileText,
      title: "Tidak ada catatan",
      description: "Tidak ada catatan yang cocok dengan filter.",
    },
  };

  const { icon: Icon, title, description } = config[filter];

  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="rounded-full bg-muted p-4 mb-4">
        <Icon className="size-8 text-muted-foreground" />
      </div>
      <h3 className="text-lg font-medium mb-1">{title}</h3>
      <p className="text-sm text-muted-foreground mb-4 max-w-sm">
        {description}
      </p>
      {filter === "punya_saya" && onBuatBaru && (
        <Button onClick={onBuatBaru}>
          <FileText className="size-4 mr-2" />
          Catatan Baru
        </Button>
      )}
    </div>
  );
}

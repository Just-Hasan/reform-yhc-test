"use client";

/**
 * Card untuk menampilkan catatan follow-up di mode grid
 */

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Lock, Globe, Calendar } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface FollowUpCardProps {
  id: string;
  judul: string | null;
  ringkasan: string;
  visibilitas: string;
  pemilik_id: string;
  diperbarui_di: string;
  namaPemilik?: string;
  isOwner?: boolean;
}

export function FollowUpCard({
  id,
  judul,
  ringkasan,
  visibilitas,
  pemilik_id,
  diperbarui_di,
  namaPemilik,
  isOwner,
}: FollowUpCardProps) {
  const isPrivate = visibilitas === "pribadi";
  const waktu = new Date(diperbarui_di);
  const waktuFormat = formatDistanceToNow(waktu, { addSuffix: true });

  // Tentukan Judul yang ditampilkan
  const judulTampil = judul || ringkasan.substring(0, 50) || "Tanpa judul";

  return (
    <Link href={`/follow-up/${id}`}>
      <Card className="h-full transition-colors hover:bg-muted/50 cursor-pointer">
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              {isPrivate ? (
                <Lock className="size-4 text-muted-foreground shrink-0" />
              ) : (
                <Globe className="size-4 text-green-600 shrink-0" />
              )}
              <CardTitle className="text-base font-medium line-clamp-2">
                {judulTampil}
              </CardTitle>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {ringkasan && (
            <CardDescription className="line-clamp-3">
              {ringkasan}
            </CardDescription>
          )}

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <Calendar className="size-3" />
              <span>{waktuFormat}</span>
            </div>

            {namaPemilik && !isOwner && (
              <span className="text-muted-foreground">{namaPemilik}</span>
            )}
          </div>

          <div className="flex gap-1">
            <Badge variant={isPrivate ? "secondary" : "outline"} className="text-xs">
              {isPrivate ? "Pribadi" : "Publik"}
            </Badge>
            {isOwner && (
              <Badge variant="outline" className="text-xs">
                Milik saya
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

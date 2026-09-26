"use client";

/**
 * Komponen error state
 * Ditampilkan saat terjadi galat
 */

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle } from "lucide-react";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export function ErrorPage({ error, reset }: ErrorPageProps) {
  return (
    <div className="flex min-h-[400px] items-center justify-center p-6">
      <Card className="max-w-md text-center">
        <CardHeader>
          <div className="mx-auto mb-4 rounded-full bg-destructive/10 p-3">
            <AlertTriangle className="h-8 w-8 text-destructive" />
          </div>
          <CardTitle>Terjadi Galat</CardTitle>
          <CardDescription>
            Maaf, terjadi kesalahan saat memuat halaman ini.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {process.env.NODE_ENV === "development" && (
            <p className="text-sm text-muted-foreground bg-muted p-2 rounded font-mono text-left">
              {error.message}
            </p>
          )}
          <Button onClick={reset} className="w-full">
            Coba Lagi
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Komponen error untuk表单
 */
interface ErrorFormProps {
  pesan: string;
}

export function ErrorForm({ pesan }: ErrorFormProps) {
  return (
    <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-4 text-sm text-destructive">
      {pesan}
    </div>
  );
}

/**
 * Komponen error untuk state kosong
 */
interface EmptyStateProps {
  judul: string;
  deskripsi?: string;
}

export function EmptyState({ judul, deskripsi }: EmptyStateProps) {
  return (
    <div className="flex min-h-[200px] items-center justify-center p-6">
      <div className="text-center">
        <h3 className="text-lg font-medium text-foreground">{judul}</h3>
        {deskripsi && (
          <p className="mt-1 text-sm text-muted-foreground">{deskripsi}</p>
        )}
      </div>
    </div>
  );
}

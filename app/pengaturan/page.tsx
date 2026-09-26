/**
 * Halaman Pengaturan - Placeholder
 */

import { Card, CardContent } from "@/components/ui/card";

export default function HalamanPengaturan() {
  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pengaturan</h1>
        <p className="text-muted-foreground">Kelola pengaturan aplikasi</p>
      </div>

      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-muted-foreground">
            Halaman pengaturan sedang dalam pengembangan
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

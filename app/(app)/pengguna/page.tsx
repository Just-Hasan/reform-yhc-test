/**
 * Halaman Pengguna - Placeholder untuk admin
 */

import { Card, CardContent } from "@/components/ui/card";
import { redirect } from "next/navigation";
import { adalahSuperAdminAtauHcm } from "@/lib/supabase/profil";

export default async function HalamanPengguna() {
  const isHcmAtauAdmin = await adalahSuperAdminAtauHcm();

  if (!isHcmAtauAdmin) {
    redirect("/beranda");
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pengguna</h1>
        <p className="text-muted-foreground">Kelola pengguna aplikasi</p>
      </div>

      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-muted-foreground">
            Halaman manajemen pengguna sedang dalam pengembangan
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

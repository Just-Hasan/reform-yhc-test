import { cookies } from "next/headers";
import AuthenticatedLayout from "@/components/layouts/authenticated-layout";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";

/**
 * Persistent layout untuk seluruh halaman terautentikasi.
 *
 * Dengan Route Group `app/(app)/`, Next.js App Router mempertahankan mount
 * SidebarProvider & SidebarNavigasi saat navigasi antar halaman sehingga:
 * - Tidak ada layout shift / flicker sidebar
 * - `loading.tsx` di tiap halaman otomatis muncul di dalam area konten
 * - Profil pada sidebar tidak perlu di-fetch ulang saat navigasi klien
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [profil, cookieStore] = await Promise.all([
    ambilProfilSaya(),
    cookies(),
  ]);

  const sidebarCookie = cookieStore.get("sidebar_state")?.value;
  const defaultOpen = sidebarCookie !== "false";

  return (
    <AuthenticatedLayout profil={profil} defaultOpen={defaultOpen}>
      {children}
    </AuthenticatedLayout>
  );
}

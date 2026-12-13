"use client";

/**
 * Layout dengan Sidebar untuk halaman authenticated
 * Menerima profil sebagai prop dari Server Component parent
 */

import { SidebarNavigasi } from "./sidebar-navigasi";
import { SidebarTrigger, SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/shared/theme/theme-toggle";

interface Profil {
  id: string;
  nama: string;
  peran: string;
  avatar_url?: string | null;
  akses_sesi_satu_satu?: boolean;
}

interface AuthenticatedLayoutProps {
  profil: Profil | null;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export default function AuthenticatedLayout({
  profil,
  defaultOpen = true,
  children,
}: AuthenticatedLayoutProps) {
  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <SidebarNavigasi profil={profil} />
      <SidebarInset>
        <header className="flex h-12 items-center justify-between gap-2 border-b px-4 md:hidden">
          <div className="flex items-center gap-2">
            <SidebarTrigger />
            <span className="text-sm font-semibold tracking-tight">Re:Form</span>
          </div>
          <ThemeToggle />
        </header>
        <div className="w-full p-6 md:p-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

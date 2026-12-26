"use client";

/**
 * Layout dengan Sidebar untuk halaman authenticated
 * Menerima profil sebagai prop dari Server Component parent
 */

import { SidebarNavigasi } from "./sidebar-navigasi";
import { SidebarTrigger, SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/shared/theme/theme-toggle";
import { LoncengNotifikasi } from "@/components/features/notifikasi/lonceng-notifikasi";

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
        <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-2 border-b bg-background/85 px-4 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <SidebarTrigger />
            <span className="text-sm font-semibold tracking-tight md:hidden">
              Re:Form
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <LoncengNotifikasi userId={profil?.id} />
            <ThemeToggle className="md:hidden" />
          </div>
        </header>
        <div className="min-w-0 w-full p-6 md:p-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

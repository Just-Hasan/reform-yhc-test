"use client";

/**
 * Layout dengan Sidebar untuk halaman authenticated
 * Menerima profil sebagai prop dari Server Component parent
 */

import { SidebarNavigasi } from "./sidebar-navigasi";
import { SidebarTrigger, SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

interface Profil {
  id: string;
  nama: string;
  peran: string;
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
        <header className="flex h-12 items-center gap-2 border-b px-4 md:hidden">
          <SidebarTrigger />
        </header>
        <div className="w-full p-6 md:p-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

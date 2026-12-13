"use client";

/**
 * Komponen sidebar navigasi untuk Re:Track
 * Menggunakan Sidebar dari shadcn/ui
 * Warna: Primary #2c2d4b, Secondary #f3c429
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  ClipboardList,
  CheckSquare,
  User,
  LogOut,
  Settings,
  Users,
  Cake,
  Calendar,
  Bell,
  FileText,
  Briefcase,
  MessageSquareText,
  UserPlus,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/supabase/autentikasi";
import { useRouter } from "next/navigation";

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  {
    title: "Beranda",
    href: "/beranda",
    icon: Home,
  },
  {
    title: "Re:Track",
    href: "/pekerjaan",
    icon: ClipboardList,
  },
  {
    title: "Follow Up",
    href: "/follow-up",
    icon: FileText,
  },

];

const adminItems: NavItem[] = [
  {
    title: "Pengguna",
    href: "/pengguna",
    icon: Users,
  },
  {
    title: "Kategori",
    href: "/kategori",
    icon: Settings,
  },
  {
    title: "Ulang Tahun",
    href: "/ulang-tahun",
    icon: Cake,
  },
  {
    title: "Kegiatan",
    href: "/kegiatan",
    icon: Calendar,
  },
  {
    title: "Pengingat",
    href: "/pengingat",
    icon: Bell,
  },
];

const rekrutmenItems: NavItem[] = [
  {
    title: "Lowongan",
    href: "/rekrutmen/lowongan",
    icon: Briefcase,
  },
  {
    title: "Pelamar",
    href: "/rekrutmen/pelamar",
    icon: UserPlus,
  },
];

const humanCapitalItems: NavItem[] = [
  {
    title: "Sesi Satu-Satu",
    href: "/sesi-satu-satu",
    icon: MessageSquareText,
  },
];

interface SidebarNavigasiProps {
  profil?: {
    nama: string;
    peran: string;
  } | null;
}

export function SidebarNavigasi({ profil }: SidebarNavigasiProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await logout();
    router.push("/login");
    router.refresh();
  }

  const initial = profil?.nama?.charAt(0)?.toUpperCase() ?? "U";

  return (
      <Sidebar className="border-r border-sidebar-border">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground font-bold">
            R
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold text-sidebar-foreground">Re:Track</span>
            <span className="text-xs text-sidebar-foreground/60">Human Capital</span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-foreground/60">Menu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      render={<Link href={item.href} prefetch />}
                      data-active={isActive || undefined}
                      className={isActive ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"}
                    >
                      <Icon className="size-4" />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {(profil?.peran === "super_admin" || profil?.peran === "hcm") && (
          <>
            <SidebarGroup>
              <SidebarGroupLabel className="text-sidebar-foreground/60">Rekrutmen</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {rekrutmenItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          render={<Link href={item.href} prefetch />}
                          data-active={isActive || undefined}
                          className={isActive ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"}
                        >
                          <Icon className="size-4" />
                          <span>{item.title}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup>
              <SidebarGroupLabel className="text-sidebar-foreground/60">Human Capital</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {humanCapitalItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          render={<Link href={item.href} prefetch />}
                          data-active={isActive || undefined}
                          className={isActive ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"}
                        >
                          <Icon className="size-4" />
                          <span>{item.title}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup>
              <SidebarGroupLabel className="text-sidebar-foreground/60">Administrasi</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {adminItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href;
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          render={<Link href={item.href} prefetch />}
                          data-active={isActive || undefined}
                          className={isActive ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"}
                        >
                          <Icon className="size-4" />
                          <span>{item.title}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" className="w-full justify-start gap-2 h-auto py-2 px-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" />}>
                <Avatar className="size-6">
                  <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground text-xs">
                    {initial}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col items-start text-left">
                  <span className="text-sm font-medium truncate max-w-[120px]">
                    {profil?.nama ?? "Pengguna"}
                  </span>
                  <span className="text-xs text-sidebar-foreground/60 capitalize">
                    {profil?.peran?.replace("_", " ") ?? "karyawan"}
                  </span>
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" className="w-[200px]">
                <DropdownMenuItem render={<Link href="/profil" />}>
                  <User className="size-4" />
                  <span>Profil Saya</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
                  <LogOut className="size-4" />
                  <span>Keluar</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

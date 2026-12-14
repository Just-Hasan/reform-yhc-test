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
  Radar,
  SlidersHorizontal,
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ThemeToggle } from "@/components/shared/theme/theme-toggle";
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
    title: "Pekerjaan",
    href: "/pekerjaan",
    icon: ClipboardList,
  },
  {
    title: "To-Do List",
    href: "/follow-up",
    icon: CheckSquare,
  },

];

const operasionalItems: NavItem[] = [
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

const adminItems: NavItem[] = [
  {
    title: "Pengguna",
    href: "/pengguna",
    icon: Users,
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

const kinerja360Items: NavItem[] = [
  {
    title: "Penilaian 360°",
    href: "/kinerja/360/siklus",
    icon: Radar,
  },
  {
    title: "Instrumen 360°",
    href: "/kinerja/360/instrumen",
    icon: SlidersHorizontal,
  },
];

interface SidebarNavigasiProps {
  profil?: {
    nama: string;
    peran: string;
    avatar_url?: string | null;
    akses_sesi_satu_satu?: boolean;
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
  const adalahAdminAtauHcm =
    profil?.peran === "super_admin" || profil?.peran === "hcm";
  const bolehSesiSatuSatu =
    adalahAdminAtauHcm || Boolean(profil?.akses_sesi_satu_satu);

  return (
      <Sidebar className="border-r border-sidebar-border">
      <SidebarHeader className="border-b border-sidebar-border/60">
        <div className="flex items-center justify-between gap-2 px-2 py-2.5">
          <Link
            href="/beranda"
            className="flex items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          >
            <span className="flex size-7 items-center justify-center rounded-md bg-sidebar-primary/15 text-xs font-bold tracking-tight text-sidebar-primary ring-1 ring-sidebar-primary/30">
              R
            </span>
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-semibold tracking-tight text-sidebar-foreground">
                Re:Form
              </span>
              <span className="text-[11px] text-sidebar-foreground/60">
                Human Capital
              </span>
            </div>
          </Link>
          <ThemeToggle className="text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" />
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
                      render={<Link href={item.href} />}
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

        {/* Rekrutmen: khusus Super Admin & HCM */}
        {adalahAdminAtauHcm && (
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
                        render={<Link href={item.href} />}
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
        )}

        {/* Human Capital: Sesi Satu-Satu (sesuai izin) & Penilaian 360° (Super Admin & HCM) */}
        {(bolehSesiSatuSatu || adalahAdminAtauHcm) && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-sidebar-foreground/60">Human Capital</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {bolehSesiSatuSatu &&
                  humanCapitalItems.map((item) => {
                    const Icon = item.icon;
                    const isActive =
                      pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          render={<Link href={item.href} />}
                          data-active={isActive || undefined}
                          className={
                            isActive
                              ? "bg-sidebar-accent text-sidebar-accent-foreground"
                              : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                          }
                        >
                          <Icon className="size-4" />
                          <span>{item.title}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                {adalahAdminAtauHcm &&
                  kinerja360Items.map((item) => {
                    const Icon = item.icon;
                    const isActive =
                      pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          render={<Link href={item.href} />}
                          data-active={isActive || undefined}
                          className={
                            isActive
                              ? "bg-sidebar-accent text-sidebar-accent-foreground"
                              : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                          }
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
        )}

        {/* Operasional HR: dapat diakses oleh semua staf HR (termasuk karyawan) */}
        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-foreground/60">Operasional</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {operasionalItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      render={<Link href={item.href} />}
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

        {/* Administrasi: khusus Super Admin & HCM */}
        {adalahAdminAtauHcm && (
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
                        render={<Link href={item.href} />}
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
        )}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" className="w-full justify-start gap-2 h-auto py-2 px-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" />}>
                <Avatar className="size-7">
                  {profil?.avatar_url && (
                    <AvatarImage
                      src={profil.avatar_url}
                      alt={profil.nama}
                      className="object-cover"
                    />
                  )}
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

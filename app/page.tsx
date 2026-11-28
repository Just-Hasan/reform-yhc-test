import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { ArrowRight, Briefcase, Users, BarChart3 } from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="relative w-10 h-10">
              <Image
                src="/new-logo/logo-new.png"
                alt="REFORM Logo"
                width={40}
                height={40}
                className="object-contain"
              />
            </div>
            <span className="font-bold text-xl">REFORM</span>
          </Link>

          <nav className="flex items-center gap-6">
            <Link
              href="/karir"
              className="text-sm font-medium hover:text-[#0A57A4] transition-colors"
            >
              Karir
            </Link>
            <Link
              href="#about"
              className="text-sm font-medium hover:text-[#0A57A4] transition-colors"
            >
              Tentang
            </Link>
            <Link href="/login">
              <Button size="sm">Masuk</Button>
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-24 md:py-32">
        <div className="container mx-auto px-4 text-center">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight mb-6">
            Sistem Pelacakan{" "}
            <span className="text-[#0A57A4]">Human Capital</span>
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
            Kelola dan pantau tugas tim HC dengan lebih efisien, terstruktur,
            dan transparan.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/karir">
              <Button size="lg" className="gap-2">
                Lihat Lowongan
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="outline" className="gap-2">
                Masuk ke Sistem
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-16 bg-muted/50">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-bold text-center mb-12">
            Fitur Utama
          </h2>
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <div className="text-center">
              <div className="w-12 h-12 rounded-lg bg-[#0A57A4]/10 flex items-center justify-center mx-auto mb-4">
                <Briefcase className="w-6 h-6 text-[#0A57A4]" />
              </div>
              <h3 className="font-semibold mb-2">Pelacakan Tugas</h3>
              <p className="text-sm text-muted-foreground">
                Pantau progres pekerjaan dengan sistem tahap yang jelas
              </p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 rounded-lg bg-[#0A57A4]/10 flex items-center justify-center mx-auto mb-4">
                <Users className="w-6 h-6 text-[#0A57A4]" />
              </div>
              <h3 className="font-semibold mb-2">Kolaborasi Tim</h3>
              <p className="text-sm text-muted-foreground">
                Bekerja bersama dengan transparansi dan tanggung jawab
              </p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 rounded-lg bg-[#0A57A4]/10 flex items-center justify-center mx-auto mb-4">
                <BarChart3 className="w-6 h-6 text-[#0A57A4]" />
              </div>
              <h3 className="font-semibold mb-2">Dashboard Real-time</h3>
              <p className="text-sm text-muted-foreground">
                Lihat statistik dan progres secara langsung
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="py-16">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-2xl font-bold mb-6">Tentang REFORM</h2>
            <p className="text-muted-foreground mb-6">
              REFORM adalah sistem pelacakan pekerjaan Human Capital yang dirancang
              untuk membantu tim HC dalam mengelola, memantau, dan menyelesaikan
              tugas-tugas mereka dengan lebih terstruktur dan efisien.
            </p>
            <p className="text-muted-foreground">
              Dengan fitur pelacakan tahap, kolaborasi tim, dan dashboard real-time,
              REFORM membantu memastikan setiap tugas tertangani dengan baik dan
              tepat waktu.
            </p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-[#0A57A4] text-white">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-2xl font-bold mb-4">Siap Memulai?</h2>
          <p className="text-white/80 mb-6 max-w-md mx-auto">
            Lihat lowongan kerja yang tersedia atau masuk ke sistem untuk mulai
            mengelola tugas tim Anda.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/karir">
              <Button
                size="lg"
                variant="secondary"
                className="gap-2"
              >
                Lihat Lowongan
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <Link href="/login">
              <Button
                size="lg"
                variant="outline"
                className="gap-2 border-white text-white hover:bg-white/10 hover:text-white"
              >
                Masuk
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} REFORM. Hak cipta dilindungi.</p>
        </div>
      </footer>
    </div>
  );
}

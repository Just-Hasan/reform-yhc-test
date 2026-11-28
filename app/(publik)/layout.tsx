/**
 * Layout untuk halaman publik (tanpa sidebar, tanpa login).
 */

import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function LayoutPublik({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      {/* Header minimal */}
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="font-semibold text-lg">
            Re:Form
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/karir">
              <Button variant="ghost" size="sm">
                Lowongan
              </Button>
            </Link>
            <Link href="/login">
              <Button size="sm">Masuk</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main>{children}</main>

      {/* Footer */}
      <footer className="border-t mt-16 py-8">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} Re:Form. Hak cipta dilindungi.
        </div>
      </footer>
    </div>
  );
}

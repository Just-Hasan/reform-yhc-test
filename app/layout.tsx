import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { ServiceWorkerRegistration } from "@/components/shared/pwa/service-worker-registration";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Re:Form - Re:Track",
  description: "Sistem pelacakan pekerjaan Human Capital",
  icons: {
    icon: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={poppins.variable} suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <TooltipProvider>
          {children}
        </TooltipProvider>
        <Toaster />
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}

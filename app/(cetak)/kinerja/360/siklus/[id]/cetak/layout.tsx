import { redirect } from "next/navigation";
import { pastikanAksesAdmin360 } from "@/lib/360/queries";

/**
 * Layout terisolasi khusus cetak PDF & Slide 16:9 (tanpa sidebar & tanpa shell aplikasi).
 * Hanya dapat diakses oleh Super Admin & HCM.
 */
export default async function LayoutCetak360({
  children,
}: {
  children: React.ReactNode;
}) {
  const akses = await pastikanAksesAdmin360();
  if (!akses) {
    redirect("/beranda");
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 print:bg-white">
      <style>{`
        @media print {
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            background: #ffffff !important;
          }
        }
      `}</style>
      {children}
    </div>
  );
}

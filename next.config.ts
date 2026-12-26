import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["sharp"],
  experimental: {
    serverActions: {
      bodySizeLimit: "20mb",
    },
    optimizePackageImports: [
      "lucide-react",
      "recharts",
      "date-fns",
      "@base-ui/react",
      "@fullcalendar/core",
      "@fullcalendar/react",
    ],
  },
};

export default nextConfig;

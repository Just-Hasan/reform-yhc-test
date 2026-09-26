import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Re:Form - Re:Track",
    short_name: "Re:Track",
    description: "Sistem pelacakan pekerjaan Human Capital",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#2c2d4b",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}

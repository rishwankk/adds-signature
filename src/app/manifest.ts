import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ADSS Signature Food Studio POS",
    short_name: "ADSS POS",
    description: "Fresh Juices & Food Studio POS Billing System",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f6f9",
    theme_color: "#0f172a",
    icons: [
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}

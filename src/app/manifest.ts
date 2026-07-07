import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BC Fishing Companion",
    short_name: "FishBC",
    description: "BC fishing map, stocking, conditions, and offline logbook",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#0f4862",
    background_color: "#f6f7fa",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}

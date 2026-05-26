import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BC Fishing Companion",
    short_name: "FishBC",
    description: "BC fishing map, stocking, conditions, and offline logbook",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#0f4c81",
    background_color: "#0a1628",
    icons: [
      {
        src: "/icons/icon-192.svg",
        sizes: "192x192",
        type: "image/svg+xml",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-192.svg",
        sizes: "512x512",
        type: "image/svg+xml",
      },
    ],
  };
}

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ritournel",
    short_name: "Ritournel",
    description: "Vos cartes de fidélité et la caisse de votre commerce.",
    start_url: "/app",
    display: "standalone",
    background_color: "#060b08",
    theme_color: "#060b08",
    lang: "fr",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

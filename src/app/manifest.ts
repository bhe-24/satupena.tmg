import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Satupena Temanggung",
    short_name: "Satupena",
    description:
      "Ekosistem Digital Resmi Perkumpulan Penulis Indonesia (Satupena) Kabupaten Temanggung.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F5F8FC",
    theme_color: "#0756A8",
    lang: "id",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}

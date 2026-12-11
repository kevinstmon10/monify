import type { MetadataRoute } from "next";

/** Permite "Agregar a pantalla de inicio" con el logo de Monify. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Monify",
    short_name: "Monify",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#FFFFFF",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}

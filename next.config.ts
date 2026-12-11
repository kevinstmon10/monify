import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Orígenes desde los que se permite usar el servidor de desarrollo (teléfono en la red local o por túnel).
  // `**.` cubre varios niveles de subdominio (p. ej. pc.tailXXXX.ts.net).
  allowedDevOrigins: [
    "192.168.*.*",
    "desktop-lativgk.tail9856d0.ts.net",
    "**.ts.net",
    "**.trycloudflare.com",
  ],
  images: {
    // Avatares de cuentas de Google
    remotePatterns: [{ protocol: "https", hostname: "lh3.googleusercontent.com" }],
  },
};

export default nextConfig;

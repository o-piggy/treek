import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // upload nota / bukti sampai 5 MB lewat Server Action
    serverActions: { bodySizeLimit: "6mb" },
  },
  // akses dev server dari PC lain di jaringan lokal
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // upload nota / bukti sampai 5 MB lewat Server Action
    serverActions: { bodySizeLimit: "6mb" },
  },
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

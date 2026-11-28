import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // The app accepts one image up to 5 MiB plus multipart field overhead.
    serverActions: { bodySizeLimit: "6mb" },
  },
};

export default nextConfig;

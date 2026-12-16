import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  /* allow the preview gateway origin to load dev assets */
  allowedDevOrigins: ["*.space-z.ai"],
};

export default nextConfig;

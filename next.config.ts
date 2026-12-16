import type { NextConfig } from "next";

/*
 * BUILD_EXPORT=1  → static export (web assets for the Android WebView shell, output: out/)
 * default         → standalone server build (for the web version)
 */
const nextConfig: NextConfig = {
  output: process.env.BUILD_EXPORT === "1" ? "export" : "standalone",
  images: { unoptimized: true },
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  /* allow the preview gateway origin to load dev assets */
  allowedDevOrigins: ["*.space-z.ai"],
};

export default nextConfig;

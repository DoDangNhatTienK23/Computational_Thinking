import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  devIndicators: false,
  serverExternalPackages: ["harper.js"],
  experimental: { optimizePackageImports: ["lucide-react"] },
};

export default config;

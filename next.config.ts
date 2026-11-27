import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ["harper.js"],
  experimental: { optimizePackageImports: ["lucide-react"] },
};

export default config;

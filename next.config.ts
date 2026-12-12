import type { NextConfig } from "next";
import { legacyRoutes } from "./src/domain/legacy-routes";

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  devIndicators: false,
  serverExternalPackages: ["harper.js"],
  // Tạm thời (307) để còn đổi địa chỉ về sau; query như ?prompt= được giữ nguyên.
  redirects: async () => legacyRoutes.map((route) => ({ ...route, permanent: false })),
  experimental: { optimizePackageImports: ["lucide-react"] },
};

export default config;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Postgres driver stays a runtime dependency instead of being bundled.
  serverExternalPackages: ["pg"],
};

export default nextConfig;

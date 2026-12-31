import type { NextConfig } from "next";
import path from "node:path";

const root = path.join(__dirname, "..");

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: ["@stayplugged/database"],
  outputFileTracingRoot: root,
  turbopack: { root },
};

export default nextConfig;

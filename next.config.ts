import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "standalone", // Self-contained server for the Docker image.
  headers: async () => [{ source: "/amc/:logo", headers: [{ key: "cache-control", value: "public, max-age=2592000" }] }],
};

export default nextConfig;

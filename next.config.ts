import type { NextConfig } from "next";

// Also in lib/site.ts and proxy.ts, which this file and Next.js can't import from; tests/site.test.ts checks they match.
const SITE_HOST = "poonji.architgupta.tech";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: { staleTimes: { dynamic: 60 }, globalNotFound: true }, // Going back to a page seen in the last minute is instant. Saving anything clears it.
  expireTime: 86_400, // A CDN may show a public page this long while it fetches a newer one.
  output: "standalone", // Self-contained server for the Docker image.
  // One app, two addresses. On the public one every path becomes a page under /site, apart from the few
  // files named here, so nothing private can be opened there whatever is asked for.
  rewrites: async () => ({
    beforeFiles: [
      { source: "/:path((?!_next/static/|(?:icon|apple-icon|icon-maskable)\\.png$|manifest\\.webmanifest$|shots/[\\w-]+\\.png$).+)", has: [{ type: "host", value: SITE_HOST }], destination: "/site/:path" },
      // Second, because each rule also sees what the one before it produced.
      { source: "/", has: [{ type: "host", value: SITE_HOST }], destination: "/site" },
    ],
    afterFiles: [],
    fallback: [],
  }),
  headers: async () => [{ source: "/amc/:logo", headers: [{ key: "cache-control", value: "public, max-age=2592000" }] }],
};

export default nextConfig;

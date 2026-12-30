import type { NextConfig } from "next";

// At "/", someone without a login cookie gets the landing page. The cookie is named after the login
// server: folio-gateway in Docker, 127.0.0.1 on a developer's computer. Long ones are split, starting at .0.
const signedOut = ["folio-gateway", "127"].flatMap((name) => ["", ".0"].map((part) => ({ type: "cookie" as const, key: `sb-${name}-auth-token${part}` })));

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: { staleTimes: { dynamic: 60 }, globalNotFound: true }, // Going back to a page seen in the last minute is instant. Saving anything clears it.
  expireTime: 86_400, // A CDN may show a public page this long while it fetches a newer one.
  output: "standalone", // Self-contained server for the Docker image.
  rewrites: async () => ({
    beforeFiles: [{ source: "/", missing: [...signedOut, { type: "query", key: "app" }], destination: "/welcome" }],
    afterFiles: [],
    fallback: [],
  }),
  headers: async () => [
    { source: "/amc/:logo", headers: [{ key: "cache-control", value: "public, max-age=2592000" }] },
    // "/" shows two different pages, so nothing in between may keep either. The service worker looks for the second header.
    { source: "/", missing: signedOut, headers: [{ key: "cache-control", value: "private, no-cache" }, { key: "x-landing", value: "1" }] },
  ],
};

export default nextConfig;

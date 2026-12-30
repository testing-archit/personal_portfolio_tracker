import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

/** Everything here is public, so search engines and AI assistants may read all of it. */
export function GET() {
  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`, { headers: { "content-type": "text/plain; charset=utf-8" } });
}

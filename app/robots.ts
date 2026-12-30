import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Private pages ask not to be indexed themselves; blocking them here would stop search engines from seeing that. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${SITE_URL}/sitemap.xml` };
}

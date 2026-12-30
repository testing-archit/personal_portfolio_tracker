import { APP_NAME } from "@/lib/brand";
import { pageAt, PAGES, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

/** A plain list of the pages, for assistants that look for one. Google doesn't use it. */
export function GET() {
  const lines = PAGES.filter((page) => page.path !== "/").map((page) => `- [${page.name}](${SITE_URL}${page.path}): ${page.description}`);
  return new Response(`# ${APP_NAME}\n\n> ${pageAt("/").description}\n\n${lines.join("\n")}\n`, { headers: { "content-type": "text/plain; charset=utf-8" } });
}

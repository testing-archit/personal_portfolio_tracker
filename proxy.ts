import { NextResponse, type NextRequest } from "next/server";
import { SITE_HOST, SITE_URL } from "@/lib/site";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  // The public address is only for reading, and never looks at a session. next.config.ts sends it to /site.
  if (request.headers.get("host")?.split(":")[0].toLowerCase() === SITE_HOST) return /^(GET|HEAD)$/.test(request.method) ? NextResponse.next() : new NextResponse(null, { status: 405 });
  const { pathname } = request.nextUrl;
  if (/^\/site(\/|$)/.test(pathname)) return NextResponse.redirect(SITE_URL + pathname.slice(5), 308);
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!healthz$|manifest.webmanifest$|markets$|telegram-card$|push$|bot-statement$|share/|sw.js$|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    // On the public address nothing gets past, or those exceptions would open there too. The host is
    // repeated from lib/site.ts because Next.js reads this without running it.
    { source: "/((?!_next/static).*)", has: [{ type: "host", value: "poonji.architgupta.tech" }] },
  ],
};

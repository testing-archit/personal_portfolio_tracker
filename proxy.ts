import { NextResponse, type NextRequest } from "next/server";
import { hasSession, isPrivate } from "@/lib/places";
import { updateSession } from "@/lib/supabase/proxy";

/**
 * Private pages need a login. At "/" people who are signed in see their holdings and everyone else the
 * landing page, which next.config.ts puts there. Other paths are public pages, or don't exist.
 */
export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  if (pathname === "/" ? !hasSession(request.cookies.getAll()) && !searchParams.has("app") : !isPrivate(pathname)) return NextResponse.next();
  return updateSession(request);
}

export const config = {
  matcher: ["/((?!healthz$|manifest.webmanifest$|markets$|telegram-card$|push$|bot-statement$|share/|sw.js$|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};

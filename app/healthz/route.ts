export const dynamic = "force-dynamic";

// The commit this image was built from. CI waits for it to appear on the live site.
export function GET() {
  return new Response(process.env.BUILD_SHA ?? "dev", { headers: { "Cache-Control": "no-store" } });
}

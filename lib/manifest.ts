import { APP_BY, APP_NAME } from "@/lib/brand";

/** What a phone needs to put the site on its Home Screen. The tracker and the public pages install separately. */
export function manifest(name: string, short_name: string, description: string, start: string) {
  const icon = { sizes: "512x512", type: "image/png" };
  const body = { id: start, name, short_name, description, start_url: start, scope: "/", display: "standalone", background_color: "#2450d3", theme_color: "#1c2027", icons: [{ src: "/icon.png", ...icon }, { src: "/icon-maskable.png", ...icon, purpose: "maskable" }] };
  return new Response(JSON.stringify(body), { headers: { "content-type": "application/manifest+json" } });
}

// `app` sends someone who's signed out to the sign-in page instead of the landing page (proxy.ts).
export const tracker = () => manifest(`${APP_NAME} ${APP_BY}`, APP_NAME, "Your mutual funds and ETFs", "/?app=1");
export const calculators = () => manifest(`${APP_NAME} calculators`, APP_NAME, "SIP, retirement and fund tax calculators", "/welcome");

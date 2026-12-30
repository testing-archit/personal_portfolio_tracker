import { SITE_URL } from "@/lib/site";
import { sendNotification } from "web-push";
import { fromBot } from "@/lib/bot-auth";
import { pushHost } from "@/lib/push";

export const dynamic = "force-dynamic";

/** Sends one notification. Only the server's own scripts can ask, proving it with the bot's token. */
export async function POST(request: Request) {
  if (!fromBot(request)) return new Response("Not found", { status: 404 });
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = process.env;
  if (!publicKey || !privateKey) return new Response("Notifications aren't set up", { status: 503 });
  const { endpoint, keys, message } = (await request.json()) as { endpoint: string; keys: { p256dh: string; auth: string }; message: object };
  if (!pushHost(endpoint)) return new Response("Unknown push service", { status: 410 });
  try {
    await sendNotification({ endpoint, keys }, JSON.stringify(message), { vapidDetails: { subject: SITE_URL, publicKey, privateKey }, TTL: 86_400, timeout: 10_000 });
    return new Response("Sent");
  } catch (error) {
    // 404 and 410 mean the phone has turned notifications off; the caller then forgets it.
    const status = (error as { statusCode?: number }).statusCode;
    console.error("push:", status ?? (error instanceof Error ? error.message : "failed"));
    return new Response("Not sent", { status: status === 404 || status === 410 ? 410 : 502 });
  }
}

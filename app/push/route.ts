import { timingSafeEqual } from "node:crypto";
import { sendNotification } from "web-push";
import { pushHost } from "@/lib/push";

export const dynamic = "force-dynamic";

/** Sends one notification. Only the server's own scripts can ask, proving it with the bot's token. */
export async function POST(request: Request) {
  const token = Buffer.from(process.env.TELEGRAM_BOT_TOKEN ?? "");
  const given = Buffer.from(request.headers.get("x-bot-token") ?? "");
  if (!token.length || given.length !== token.length || !timingSafeEqual(given, token)) return new Response("Not found", { status: 404 });
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = process.env;
  if (!publicKey || !privateKey) return new Response("Notifications aren't set up", { status: 503 });
  const { endpoint, keys, message } = (await request.json()) as { endpoint: string; keys: { p256dh: string; auth: string }; message: object };
  if (!pushHost(endpoint)) return new Response("Unknown push service", { status: 410 });
  try {
    await sendNotification({ endpoint, keys }, JSON.stringify(message), { vapidDetails: { subject: "https://portfolio.architgupta.tech", publicKey, privateKey }, TTL: 86_400, timeout: 10_000 });
    return new Response("Sent");
  } catch (error) {
    // 404 and 410 mean the phone has turned notifications off; the caller then forgets it.
    const status = (error as { statusCode?: number }).statusCode;
    console.error("push:", status ?? (error instanceof Error ? error.message : "failed"));
    return new Response("Not sent", { status: status === 404 || status === 410 ? 410 : 502 });
  }
}

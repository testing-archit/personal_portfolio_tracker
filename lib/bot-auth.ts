import { timingSafeEqual } from "node:crypto";

/** True for requests from the server's own scripts, which prove it with the bot's token. */
export function fromBot(request: Request) {
  const token = Buffer.from(process.env.TELEGRAM_BOT_TOKEN ?? "");
  const given = Buffer.from(request.headers.get("x-bot-token") ?? "");
  return token.length > 0 && given.length === token.length && timingSafeEqual(given, token);
}

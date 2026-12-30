import { fromBot } from "@/lib/bot-auth";
import { matchStatement } from "@/lib/match-statement";
import { searchFunds } from "@/lib/search";
import { readStatement, WrongPassword } from "@/lib/statement";

export const dynamic = "force-dynamic";
const MOST = 5 * 1024 * 1024;

/** Fund search for the bot. */
export async function GET(request: Request) {
  if (!fromBot(request)) return new Response("Not found", { status: 404 });
  return Response.json(await searchFunds((new URL(request.url).searchParams.get("q") ?? "").slice(0, 80)));
}

/** Reads a statement PDF for the Telegram bot. Nothing is kept: the bot saves it once the person agrees. */
export async function POST(request: Request) {
  if (!fromBot(request)) return new Response("Not found", { status: 404 });
  const { pdf, password } = (await request.json()) as { pdf: string; password: string };
  if (typeof pdf !== "string" || pdf.length > MOST * 1.4) return Response.json({ problem: "That file is too large." });
  try {
    const parsed = await readStatement(new File([Buffer.from(pdf, "base64")], "statement.pdf"), String(password ?? ""));
    if (parsed.problem) return Response.json({ problem: parsed.problem });
    const good = parsed.funds.filter((fund) => !fund.problem);
    const left = parsed.funds.filter((fund) => fund.problem).map((fund) => ({ name: fund.name, problem: fund.problem }));
    if (!good.length) return Response.json({ problem: `None of these funds can be imported. ${left[0].name}: ${left[0].problem}` });
    const matched = await matchStatement(good, []);
    if ("problem" in matched) return Response.json({ problem: matched.problem });
    return Response.json({ ...matched, until: parsed.until, funds: good.map((fund) => ({ name: fund.name, purchases: fund.purchases.length, sales: fund.sales.length })), left });
  } catch (error) {
    if (error instanceof WrongPassword) return Response.json({ wrongPassword: true });
    console.error("bot-statement:", error instanceof Error ? error.name : "failed");
    return Response.json({ problem: "This file can't be read. Send the PDF exactly as it was emailed to you." });
  }
}

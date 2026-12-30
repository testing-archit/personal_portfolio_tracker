import { snapshot, watch, type Tick } from "@/lib/live";

export const dynamic = "force-dynamic";

/** Prices pushed to an open page as they change. Signed-in people only (proxy.ts). */
export function GET(request: Request) {
  const encode = new TextEncoder();
  let stop: (() => void) | null = null;
  let beat: ReturnType<typeof setInterval>;
  const end = () => { clearInterval(beat); stop?.(); stop = null; };
  const body = new ReadableStream({
    start(controller) {
      const write = (text: string) => { try { controller.enqueue(encode.encode(text)); } catch { end(); } };
      const send = (ticks: Tick[]) => write(`data: ${JSON.stringify(ticks)}\n\n`);
      stop = watch(send);
      if (!stop) { controller.close(); return; }
      send(snapshot());
      beat = setInterval(() => write(": still here\n\n"), 15_000);
      request.signal.addEventListener("abort", () => { end(); try { controller.close(); } catch { /* Already closed. */ } });
    },
    cancel: end,
  });
  return new Response(body, { headers: { "content-type": "text/event-stream", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
}

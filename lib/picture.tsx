/** @jsxImportSource react */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { COIN, MARK } from "@/lib/brand";

// What the server's drawn pictures share: the Telegram cards and the ones people share themselves.
export const file = (...path: string[]) => readFile(join(process.cwd(), ...path));

// Onest has no rupee sign, so that one character comes from Inter.
export const fonts = Promise.all(([400, 700] as const).flatMap((weight) => ["Onest", "Rupee"].map(async (name) => ({ name, weight, style: "normal" as const, data: await file("assets/fonts", `${name}-${weight}.ttf`) }))));
fonts.catch(() => {}); // Reported when a picture is asked for.

export const Brand = ({ size = 64 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{ marginRight: 20 }}><rect width="64" height="64" rx="14.4" fill="#2450d3" /><path d={MARK} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /><circle cx="32" cy="18" r="7" fill={COIN} /></svg>
);

/** @jsxImportSource react */
import { ImageResponse } from "next/og";
import { APP_BY, APP_NAME } from "@/lib/brand";
import { Brand, fonts } from "@/lib/picture";
import { PAGES, pictureOf, SITE_HOST } from "@/lib/site";

export const dynamicParams = false;
export const generateStaticParams = () => PAGES.map((page) => ({ name: pictureOf(page.path) }));

/** The picture shown when a page is shared. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const page = PAGES.find((item) => pictureOf(item.path) === name)!;
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: 72, background: "#0e1116", color: "#e8eaee", fontFamily: "Onest, Rupee" }}>
      <div style={{ display: "flex", alignItems: "center", fontSize: 40, fontWeight: 700 }}><Brand size={64} />{APP_NAME}<span style={{ marginLeft: 12, color: "#9aa3b2", fontSize: 30, fontWeight: 400 }}>{APP_BY}</span></div>
      <span style={{ marginTop: "auto", fontSize: page.title.length > 45 ? 64 : 76, fontWeight: 700, letterSpacing: -2, lineHeight: 1.12 }}>{page.title}</span>
      <span style={{ marginTop: 36, color: "#9aa3b2", fontSize: 30 }}>{SITE_HOST}{page.path === "/" ? "" : page.path}</span>
    </div>,
    { width: 1200, height: 630, fonts: await fonts },
  );
}

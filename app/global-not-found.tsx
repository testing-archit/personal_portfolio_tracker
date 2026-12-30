import type { Metadata } from "next";
import localFont from "next/font/local";
import "@/app/globals.css";
import { APP_NAME } from "@/lib/brand";

const font = localFont({ src: "../assets/fonts/Onest-latin.woff2", variable: "--font-text", weight: "100 900" });

export const metadata: Metadata = { title: `Not found | ${APP_NAME}`, robots: { index: false } };

/** For addresses the app doesn't have at all. A plain link, because this page isn't inside the app's own layout. */
export default function Missing() {
  // eslint-disable-next-line @next/next/no-html-link-for-pages
  return <html lang="en-IN" data-theme="dark" className={font.variable}><body><main className="message"><h1>There&apos;s no page here</h1><p>The address may be mistyped.</p><a className="button" href="/">Go to {APP_NAME}</a></main></body></html>;
}

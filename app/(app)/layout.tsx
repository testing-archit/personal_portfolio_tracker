import { cookies } from "next/headers";
import { LanguageProvider } from "@/components/language";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Opening, startOpening } from "@/components/opening";
import { ToastProvider } from "@/components/toast";
import { Worker } from "@/components/worker";
import { APP_BY, APP_NAME } from "@/lib/brand";
import { SITE_URL } from "@/lib/site";
import "@/app/globals.css";

// Kept in the repo so a build downloads nothing.
const font = localFont({ src: "../../assets/fonts/Onest-latin.woff2", variable: "--font-text", weight: "100 900" });

// iPhones show a plain picture until the page arrives, and only accept one of their exact size. It is
// the opening's own blue, so the two join up. [width, height, pixel ratio]
const PHONES = [[320, 568, 2], [375, 667, 2], [414, 736, 3], [375, 812, 3], [414, 896, 2], [414, 896, 3], [390, 844, 3], [428, 926, 3], [393, 852, 3], [430, 932, 3], [402, 874, 3], [420, 912, 3], [440, 956, 3]];

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: `${APP_NAME} ${APP_BY}`,
  applicationName: APP_NAME,
  manifest: "/manifest.webmanifest",
  appleWebApp: { title: APP_NAME, startupImage: PHONES.map(([w, h, ratio]) => ({ url: `/launch/${w * ratio}x${h * ratio}.png`, media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)` })) },
  robots: { index: false, follow: false },
  description: "A private view of your mutual funds and ETFs.",
};

export const viewport: Viewport = { themeColor: "#1c2027" };

// Dark unless the person has chosen light; runs before the first paint so it never flashes.
const applyTheme = 'try{if(localStorage.getItem("folio-theme")==="light")document.documentElement.dataset.theme="light";if(localStorage.getItem("folio-large")==="1")document.documentElement.dataset.large=""}catch{}';

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const language = (await cookies()).get("folio-language")?.value === "hi" ? "hi" : "en";
  // For components/worker.tsx: which version this page is, and when it was made.
  const made = { "data-build": process.env.BUILD_SHA ?? "dev", "data-made": new Date().getTime() };
  return (
    <html {...made} data-theme="dark" lang={language === "hi" ? "hi" : "en-IN"} className={font.variable} suppressHydrationWarning>
      <body><script dangerouslySetInnerHTML={{ __html: applyTheme + ";" + startOpening }} /><Opening /><Worker /><LanguageProvider language={language}><ToastProvider>{children}</ToastProvider></LanguageProvider></body>
    </html>
  );
}

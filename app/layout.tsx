import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ToastProvider } from "@/components/toast";
import { APP_BY, APP_NAME } from "@/lib/brand";
import "./globals.css";

// Kept in the repo so a build downloads nothing.
const font = localFont({ src: "../assets/fonts/Onest-latin.woff2", variable: "--font-text", weight: "100 900" });

export const metadata: Metadata = {
  metadataBase: new URL("https://portfolio.architgupta.tech"),
  title: `${APP_NAME} ${APP_BY}`,
  applicationName: APP_NAME,
  appleWebApp: { title: APP_NAME },
  description: "A private view of your mutual funds and ETFs.",
};

export const viewport: Viewport = { themeColor: "#1c2027" };

// Dark unless the person has chosen light; runs before the first paint so it never flashes.
const applyTheme = 'try{if(localStorage.getItem("folio-theme")==="light")document.documentElement.dataset.theme="light"}catch{}';

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html data-theme="dark" lang="en-IN" className={font.variable} suppressHydrationWarning>
      <body><script dangerouslySetInnerHTML={{ __html: applyTheme }} /><ToastProvider>{children}</ToastProvider></body>
    </html>
  );
}

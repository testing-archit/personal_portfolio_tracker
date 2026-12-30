import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { ToastProvider } from "@/components/toast";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "Folio — Mutual Fund Tracker",
  description: "A private view of your mutual funds and ETFs.",
};

export const viewport: Viewport = { themeColor: "#1c2027" };

// Dark unless the person has chosen light; runs before the first paint so it never flashes.
const applyTheme = 'try{if(localStorage.getItem("folio-theme")==="light")document.documentElement.dataset.theme="light"}catch{}';

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html data-theme="dark" lang="en-IN" className={inter.variable} suppressHydrationWarning>
      <body><script dangerouslySetInnerHTML={{ __html: applyTheme }} /><ToastProvider>{children}</ToastProvider></body>
    </html>
  );
}

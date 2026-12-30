import type { Metadata, Viewport } from "next";
import { Anek_Latin } from "next/font/google";
import "./globals.css";

// Anek comes from Ek Type in Mumbai. Its width axis sets the big totals and the small labels.
const anek = Anek_Latin({ variable: "--font-anek", subsets: ["latin", "latin-ext"], axes: ["wdth"] });

export const metadata: Metadata = {
  title: "Folio — Mutual Fund Tracker",
  description: "A private view of your mutual funds and ETFs.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e6e2f1" },
    { media: "(prefers-color-scheme: dark)", color: "#1d1830" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={anek.variable}>
      <body>{children}</body>
    </html>
  );
}

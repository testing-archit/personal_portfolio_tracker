import type { Metadata } from "next";
import { APP_BY, APP_NAME } from "@/lib/brand";

/** The public site: calculators and guides anyone can use. It shares this app but has its own address (proxy.ts). */
export const SITE_HOST = "poonji.architgupta.tech";
export const SITE_URL = `https://${SITE_HOST}`;
export const APP_URL = "https://portfolio.architgupta.tech";
export const CONTACT = "https://github.com/testing-archit/personal_portfolio_tracker/issues";

export type Page = {
  path: string;
  kind: "home" | "calculator" | "guide" | "guides" | "info";
  /** Short name, for menus and lists. */
  name: string;
  /** What search results show; the site's name is added to it. */
  title: string;
  description: string;
  /** The day its facts were last checked. Change it only after checking them again. */
  checked: string;
};

const checked = "2026-12-31";

export const PAGES: Page[] = [
  { path: "/", kind: "home", name: "Home", title: "SIP, retirement and mutual fund tax calculators", description: "Free calculators for SIPs, retirement, monthly withdrawals and capital gains tax in India, with the working shown. No login and no ads.", checked },
  { path: "/sip-calculator", kind: "calculator", name: "SIP calculator", title: "SIP calculator: what a monthly investment could grow to", description: "See what a monthly SIP could be worth in 5, 10 or 30 years, how much of it is your own money, and why calculators disagree.", checked },
  { path: "/step-up-sip-calculator", kind: "calculator", name: "Step-up SIP calculator", title: "Step-up SIP calculator: raise your SIP every year", description: "Work out what raising your SIP by 5%, 10% or more each year adds, next to the same SIP kept level.", checked },
  { path: "/retirement-calculator", kind: "calculator", name: "Retirement calculator", title: "Retirement calculator for India, with inflation", description: "Find out how much you need to retire in India and the monthly investment that gets you there, with rising prices counted.", checked },
  { path: "/swp-calculator", kind: "calculator", name: "Monthly withdrawal calculator", title: "SWP calculator: how long will your money last?", description: "See how long your savings last when you take out a fixed amount every month and raise it with prices.", checked },
  { path: "/capital-gains-tax-calculator", kind: "calculator", name: "Capital gains tax calculator", title: "Mutual fund capital gains tax calculator, 2026-27", description: "Work out tax on selling equity funds, debt funds, shares or gold ETFs, with the ₹1.25 lakh limit and 4% cess included.", checked },
  { path: "/guides", kind: "guides", name: "Guides", title: "Short guides to mutual funds in India", description: "Plain answers on XIRR, exit loads, the ₹1.25 lakh tax-free limit and CAMS statements, each with a worked example.", checked },
  { path: "/guides/what-is-xirr", kind: "guide", name: "What is XIRR?", title: "What is XIRR in mutual funds? With an example", description: "XIRR is your yearly return, counting when each rupee went in. See an example, the Excel formula and when to ignore it.", checked },
  { path: "/guides/exit-load", kind: "guide", name: "What is an exit load?", title: "What is an exit load, and how is it charged on a SIP?", description: "An exit load is a fee for selling fund units soon after buying. See how it's worked out and why each SIP instalment counts separately.", checked },
  { path: "/guides/ltcg-1-25-lakh-limit", kind: "guide", name: "The ₹1.25 lakh tax-free limit", title: "₹1.25 lakh LTCG limit: how it works on equity funds", description: "The first ₹1.25 lakh of long-term equity gains each tax year is free of tax. See what counts, a worked example and what goes wrong.", checked },
  { path: "/guides/cams-statement", kind: "guide", name: "How to get a CAMS statement", title: "How to get your CAMS + KFintech statement (CAS)", description: "Get one PDF with every mutual fund you hold through CAMS and KFintech: which options to choose and how to open it.", checked },
  { path: "/portfolio-tracker", kind: "info", name: "Portfolio tracker", title: "The Poonji portfolio tracker", description: "A private tracker for mutual funds, ETFs and everything else you own: real yearly returns, tax before you sell and fund overlap.", checked },
  { path: "/install", kind: "info", name: "Add it to your phone", title: "Add Poonji to your iPhone or Android phone", description: "Put Poonji on your Home Screen in under a minute, on an iPhone or an Android phone. It updates itself.", checked },
  { path: "/about", kind: "info", name: "About and contact", title: "About Poonji and how its figures are worked out", description: "Who makes Poonji, how the calculators work, where the facts come from and how to report a mistake.", checked },
  { path: "/privacy", kind: "info", name: "Privacy", title: "Privacy", description: "What Poonji's public pages keep about you: no cookies, no trackers, and nothing you type into a calculator.", checked },
  { path: "/disclaimer", kind: "info", name: "Not investment advice", title: "Not investment advice", description: "Poonji's calculators and guides explain; they don't recommend. What the figures leave out, and where to get advice.", checked },
];

export const pageAt = (path: string) => PAGES.find((page) => page.path === path)!;
export const pagesOf = (kind: Page["kind"]) => PAGES.filter((page) => page.kind === kind);
/** The sharing picture's file name: /guides/exit-load is og/guides-exit-load.png. */
export const pictureOf = (path: string) => `${path.slice(1).replaceAll("/", "-") || "home"}.png`;

export function pageMeta(path: string): Metadata {
  const { title, description, kind } = pageAt(path);
  const images = [{ url: `/og/${pictureOf(path)}`, width: 1200, height: 630, alt: title }];
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: APP_NAME, locale: "en_IN", type: kind === "guide" ? "article" : "website", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

const maker = { "@type": "Person", name: "Archit", url: `${SITE_URL}/about` };
const publisher = { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: `${APP_NAME} ${APP_BY}`, url: SITE_URL, logo: `${SITE_URL}/icon.png` };

/** What the page is, for search engines. It only repeats what the page itself shows. */
export function structured(path: string) {
  const { kind, name, title, description, checked: day } = pageAt(path);
  const url = SITE_URL + (path === "/" ? "" : path);
  const about = { name, description, url, inLanguage: "en-IN" };
  const parts: object[] = [];
  if (kind === "home") parts.push(publisher, { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: APP_NAME, alternateName: `${APP_NAME} ${APP_BY}`, url: SITE_URL, description, inLanguage: "en-IN", publisher: { "@id": publisher["@id"] } });
  if (kind === "calculator") parts.push({ "@type": "WebApplication", ...about, applicationCategory: "FinanceApplication", operatingSystem: "Any", isAccessibleForFree: true, offers: { "@type": "Offer", price: 0, priceCurrency: "INR" }, publisher });
  if (kind === "guide") parts.push({ "@type": "Article", ...about, headline: title, image: `${SITE_URL}/og/${pictureOf(path)}`, datePublished: "2026-12-31", dateModified: day, author: maker, publisher, mainEntityOfPage: url });
  const trail = trailOf(path);
  if (trail.length > 1) parts.push({ "@type": "BreadcrumbList", itemListElement: trail.map((page, i) => ({ "@type": "ListItem", position: i + 1, name: page.name, item: SITE_URL + (page.path === "/" ? "" : page.path) })) });
  return { "@context": "https://schema.org", "@graph": parts };
}

/** Home, then the section, then the page. */
export function trailOf(path: string): Page[] {
  if (path === "/") return [pageAt("/")];
  return [pageAt("/"), ...(pageAt(path).kind === "guide" ? [pageAt("/guides")] : []), pageAt(path)];
}

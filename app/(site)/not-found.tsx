import Link from "next/link";
import { pagesOf } from "@/lib/site";

export default function NotFound() {
  return <div className="site-page"><h1>There&apos;s no page here</h1><p className="answer">The address may be mistyped, or the page has moved.</p><ul className="site-list">{pagesOf("calculator").map((page) => <li key={page.path}><Link href={page.path}><strong>{page.name}</strong><span>{page.description}</span></Link></li>)}</ul></div>;
}

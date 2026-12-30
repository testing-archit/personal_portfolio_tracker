import Link from "next/link";

export default function NotFound() {
  return <main className="message"><h1>That isn&apos;t in your portfolio</h1><p>It may have been removed.</p><Link className="button" href="/">Go to your holdings</Link></main>;
}

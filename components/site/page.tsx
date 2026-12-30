import Link from "next/link";
import { friendlyDate } from "@/lib/format";
import { pageAt, structured, trailOf } from "@/lib/site";

export function Structured({ path }: { path: string }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured(path)).replace(/</g, "\\u003c") }} />;
}

/** Every public page: its question, a short answer that stands on its own, then the detail, sources and what to read next. */
export function SitePage({ path, heading, answer, children, sources = [], next = [] }: {
  path: string; heading: string; answer: React.ReactNode; children?: React.ReactNode;
  sources?: { name: string; url: string }[]; next?: string[];
}) {
  const trail = trailOf(path);
  const { kind, checked } = pageAt(path);
  return (
    <article className="site-page">
      <Structured path={path} />
      <nav className="trail" aria-label="Where you are"><ol>{trail.map((page) => <li key={page.path}>{page.path === path ? <span aria-current="page">{page.name}</span> : <Link href={page.path}>{page.name}</Link>}</li>)}</ol></nav>
      <h1>{heading}</h1>
      <p className="answer">{answer}</p>
      {children}
      {kind === "calculator" || kind === "guide" ? (
        <section className="sources prose">
          <h2>Sources and checks</h2>
          {sources.length ? <ul>{sources.map((source) => <li key={source.url}><a href={source.url} rel="noopener">{source.name}</a></li>)}</ul> : null}
          <p>Last checked on <time dateTime={checked}>{friendlyDate(checked)}</time>. By <Link href="/about">Archit</Link>. This explains how things work; it <Link href="/disclaimer">isn&apos;t advice</Link>.</p>
        </section>
      ) : null}
      {next.length ? <section><h2 className="next">Read next</h2><PageList paths={next} /></section> : null}
    </article>
  );
}

export function PageList({ paths }: { paths: string[] }) {
  return <ul className="site-list">{paths.map(pageAt).map((page) => <li key={page.path}><Link href={page.path}><strong>{page.name}</strong><span>{page.description}</span></Link></li>)}</ul>;
}

/** A small table of worked figures. */
export function Figures({ caption, head, rows }: { caption: string; head: string[]; rows: string[][] }) {
  return <div className="figures"><table><caption>{caption}</caption><thead><tr>{head.map((cell) => <th key={cell} scope="col">{cell}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row[0]}>{row.map((cell, i) => i ? <td key={i}>{cell}</td> : <th key={i} scope="row">{cell}</th>)}</tr>)}</tbody></table></div>;
}

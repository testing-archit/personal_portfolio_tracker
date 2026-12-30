import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { hasSession, isPrivate } from "@/lib/places";
import { PAGES, pageMeta, structured } from "@/lib/site";
import { saleTax } from "@/lib/tax";

test("every public page exists, and has its own title and description of a length search results can show", () => {
  for (const page of PAGES) {
    assert.ok(existsSync(`app/(site)${page.path === "/" ? "/welcome" : page.path}/page.tsx`), page.path);
    assert.ok(page.title.length <= 60, `${page.path} title is ${page.title.length}`);
    assert.ok(page.kind === "info" || page.description.length >= 80, `${page.path} description is short`);
    assert.ok(page.description.length <= 160, `${page.path} description is ${page.description.length}`);
    assert.equal(pageMeta(page.path).alternates?.canonical, page.path);
    assert.ok(!JSON.stringify(structured(page.path)).match(/aggregateRating|"Review"/), "no invented ratings");
  }
  for (const key of ["path", "title", "description"] as const) assert.equal(new Set(PAGES.map((page) => page[key])).size, PAGES.length, key);
});

test("every page of the private app needs a login", () => {
  const folders = readdirSync("app/(app)", { withFileTypes: true }).filter((item) => item.isDirectory()).map((item) => item.name);
  for (const folder of folders) if (folder !== "share") assert.ok(isPrivate(`/${folder}`) && isPrivate(`/${folder}/x`), folder);
  for (const page of PAGES) assert.ok(!isPrivate(page.path), page.path);
  assert.ok(hasSession([{ name: "sb-folio-gateway-auth-token.0" }]) && !hasSession([{ name: "folio-language" }]));
});

const sale = { boughtOn: "2024-01-10", soldOn: "2026-06-15", cost: 500_000, proceeds: 800_000, used: 0, slab: 30 };
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} isn't ${b}`);

test("the public tax calculator follows the rules for each kind of fund", () => {
  near(saleTax({ ...sale, kind: "equity" }).tax, 175_000 * 0.125 * 1.04);
  near(saleTax({ ...sale, kind: "equity", used: 125_000 }).tax, 300_000 * 0.125 * 1.04);
  near(saleTax({ ...sale, kind: "equity", used: 500_000 }).tax, 300_000 * 0.125 * 1.04);
  near(saleTax({ ...sale, kind: "equity", boughtOn: "2026-01-10" }).tax, 300_000 * 0.2 * 1.04);
  near(saleTax({ ...sale, kind: "debt" }).tax, 300_000 * 0.3 * 1.04);
  near(saleTax({ ...sale, kind: "debt", boughtOn: "2022-01-10" }).tax, 300_000 * 0.125 * 1.04);
  near(saleTax({ ...sale, kind: "goldEtf", boughtOn: "2025-02-10" }).tax, 300_000 * 0.125 * 1.04);
  near(saleTax({ ...sale, kind: "goldFund", boughtOn: "2025-02-10" }).tax, 300_000 * 0.3 * 1.04);
  assert.equal(saleTax({ ...sale, kind: "equity", proceeds: 400_000 }).tax, 0);
});

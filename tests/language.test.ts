import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LanguageProvider } from "@/components/language";
import { jsx, jsxs } from "@/lib/jsx/jsx-runtime";

const page = (language: "en" | "hi") => renderToStaticMarkup(createElement(LanguageProvider, { language } as React.ComponentProps<typeof LanguageProvider>, jsxs("div", { children: [jsx("h2", { children: "Holdings" }), jsxs("p", { children: ["Invested ", 5000] }), jsx("option", { children: "Gold" }), jsx("b", { children: "ICICI Prudential Large Cap" })] })));

test("labels turn Hindi, while figures, fund names and spacing stay", () => {
  assert.equal(page("en"), "<div><h2>Holdings</h2><p>Invested 5000</p><option>Gold</option><b>ICICI Prudential Large Cap</b></div>");
  assert.equal(page("hi"), "<div><h2>निवेश</h2><p>निवेश 5000</p><option>Gold</option><b>ICICI Prudential Large Cap</b></div>");
});

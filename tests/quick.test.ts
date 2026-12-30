import assert from "node:assert/strict";
import { test } from "node:test";
import { quickFetch } from "@/lib/supabase/quick";

test("sign-in checks and market data are remembered, personal data never is", async () => {
  const asked: string[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => { asked.push(String(input)); return new Response(`"${asked.length}"`, { headers: { "content-type": "application/json" } }); }) as typeof fetch;
  try {
    const get = async (path: string, who = "a", method = "GET") => (await quickFetch(`http://db${path}`, { method, headers: { authorization: who } })).text();
    assert.equal(await get("/auth/v1/user"), await get("/auth/v1/user"));
    assert.notEqual(await get("/auth/v1/user", "a"), await get("/auth/v1/user", "b"), "each token has its own answer");
    const before = await get("/auth/v1/user");
    await get("/auth/v1/logout?scope=local", "a", "POST");
    assert.notEqual(await get("/auth/v1/user"), before, "signing out forgets it");
    assert.equal(await get("/rest/v1/prices?select=*"), await get("/rest/v1/prices?select=*", "b"));
    for (const path of ["/rest/v1/goals?select=*", "/rest/v1/assets?select=*", "/rest/v1/price_alerts?select=*", "/rest/v1/rpc/my_portfolio"]) assert.notEqual(await get(path), await get(path), path);
    asked.length = 0;
    await Promise.all([1, 2, 3].map(() => get("/rest/v1/fund_details?key=eq.x")));
    assert.equal(asked.length, 1, "asked once, however many are waiting");
  } finally { globalThis.fetch = real; }
});

test("a refused sign-in is passed on and not remembered", async () => {
  const real = globalThis.fetch;
  let status = 403;
  globalThis.fetch = (async () => new Response("{}", { status })) as typeof fetch;
  try {
    const ask = () => quickFetch("http://db/auth/v1/user", { headers: { authorization: "old" } });
    assert.equal((await ask()).status, 403);
    status = 200;
    assert.equal((await ask()).status, 200);
  } finally { globalThis.fetch = real; }
});

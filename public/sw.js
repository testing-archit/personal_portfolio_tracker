// Shows notifications, and keeps the last pages seen so the app opens at once, even without a connection.
const PAGES = "pages-2", FILES = "files-1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name !== PAGES && name !== FILES) await caches.delete(name);
  await self.clients.claim();
})()));

self.addEventListener("push", (event) => {
  const { title = "Poonji", body = "", link = "/", tag, unseen } = event.data?.json() ?? {};
  event.waitUntil(Promise.all([
    self.registration.showNotification(title, { body, tag, icon: "/icon.png", badge: "/icon.png", data: { link } }),
    unseen && self.navigator.setAppBadge?.(unseen),
  ]));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = event.notification.data?.link ?? "/";
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (!open) return self.clients.openWindow(link);
    await open.focus();
    return open.navigate(link).catch(() => {});
  })());
});

const sorry = () => new Response("<!doctype html><meta name=viewport content='width=device-width'><title>Poonji</title><body style='display:grid;place-content:center;height:100vh;margin:0;background:#0e1116;color:#e8eaee;font:16px system-ui;text-align:center'><h1 style='font-size:20px'>You're offline</h1><p>This page hasn't been opened on this device yet.</p>", { headers: { "content-type": "text/html" } });

/** Fetches a page and keeps it for next time. */
async function renew(request, cache, key) {
  const response = await fetch(request);
  // The sign-in or landing page means nobody is signed in: keep nothing.
  if (response.type === "opaqueredirect" || response.headers.has("x-landing") || new URL(response.url).pathname === "/login") await caches.delete(PAGES);
  // Public pages may be kept by anyone, so they come without no-store and aren't kept here.
  else if (response.ok && /no-store/.test(response.headers.get("cache-control")) && !response.redirected && !/^\/(share|join)\//.test(key)) await cache.put(key, response.clone());
  return response;
}

async function page(event) {
  const { request } = event;
  const cache = await caches.open(PAGES);
  // These two show different things at the same address, depending on what follows it.
  const { pathname, search } = new URL(request.url);
  const key = /^\/(recap|compare)$/.test(pathname) ? pathname + search : pathname;
  const known = await cache.match(key);
  const fresh = renew(request, cache, key);
  // The saved page shows at once and then updates itself (components/worker.tsx). Reloading, or
  // coming back after three days, waits for a new one.
  const age = known ? Date.now() - Date.parse(known.headers.get("date") ?? 0) : Infinity;
  if (known && age < 259_200_000 && !/^(reload|no-cache|no-store)$/.test(request.cache)) {
    event.waitUntil(fresh.catch(() => {}));
    return known;
  }
  try {
    return await fresh;
  } catch {
    return known ?? (await cache.match("/")) ?? sorry();
  }
}

async function file(request) {
  const cache = await caches.open(FILES);
  const known = await cache.match(request);
  if (known) return known;
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    const keys = await cache.keys();
    for (const old of keys.slice(0, Math.max(0, keys.length - 250))) await cache.delete(old);
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (request.mode === "navigate") event.respondWith(page(event));
  else if (/^\/(_next\/static|amc)\//.test(url.pathname)) event.respondWith(file(request));
});

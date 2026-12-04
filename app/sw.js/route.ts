/**
 * The service worker, served from /sw.js. Its version changes with every build, so a new deploy
 * installs a fresh copy and clears the old cache.
 *  - pages: network first, cached copy when offline (any query string), else /offline
 *  - /_next/static, icons, fonts: cache first (file names change when their content does)
 *  - /api: never cached
 * On install it caches the main pages plus the scripts they load, so a paper can be taken offline.
 */
export const dynamic = "force-static";

const VERSION = (process.env.VERCEL_GIT_COMMIT_SHA || "").slice(0, 8) || Date.now().toString(36);

const script = `
const CACHE = "examace-${VERSION}";
const PAGES = ["/", "/setup", "/exam", "/results", "/dashboard", "/review", "/offline"];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const assets = new Set();
    await Promise.all(PAGES.map(async (path) => {
      try {
        const res = await fetch(path, { cache: "no-store" });
        if (!res.ok) return;
        const html = await res.clone().text();
        await cache.put(path, res);
        for (const m of html.matchAll(/\\/_next\\/static\\/[^"'\\s)]+/g)) assets.add(m[0]);
      } catch (e) {}
    }));
    await Promise.all(Array.from(assets).map((a) => cache.add(a).catch(() => {})));
    await cache.addAll(["/icons/icon-192.png", "/icons/icon-512.png", "/manifest.webmanifest"]).catch(() => {});
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
  return res;
}

async function networkFirst(req, fallbackPath) {
  try {
    const res = await fetch(req);
    if (res.ok && res.type === "basic") (await caches.open(CACHE)).put(req, res.clone());
    return res;
  } catch (e) {
    const hit = (await caches.match(req)) || (await caches.match(req, { ignoreSearch: true }));
    if (hit) return hit;
    if (fallbackPath) {
      const fb = await caches.match(fallbackPath);
      if (fb) return fb;
    }
    return new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } });
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || /\\.(?:woff2?|png|svg|ico)$/.test(url.pathname)) {
    event.respondWith(cacheFirst(req));
    return;
  }
  // In-app navigation data (React Server Components): fresh when online, cached when not.
  if (req.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) {
    event.respondWith(networkFirst(req));
    return;
  }
  if (req.mode === "navigate") {
    event.respondWith(networkFirst(req, "/offline"));
  }
});
`;

export function GET() {
  return new Response(script, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Service-Worker-Allowed": "/",
    },
  });
}

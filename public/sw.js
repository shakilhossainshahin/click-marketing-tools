// Click Marketing Tools service worker: app-shell caching so installed portals open fast and survive weak networks.
const STATIC = "cmt-static-v1";
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(STATIC).then((c) => c.addAll(["/brand/logo-192.png", "/brand/logo-512.png"]))); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== STATIC).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  if (u.pathname.startsWith("/_next/static/") || u.pathname.startsWith("/brand/")) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => { const copy = res.clone(); caches.open(STATIC).then((c) => c.put(e.request, copy)); return res; })));
  } else if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request).then((hit) => hit || new Response("<h1 style='font-family:system-ui;text-align:center;margin-top:30vh'>Offline — please reconnect</h1>", { headers: { "Content-Type": "text/html" } }))));
  }
});

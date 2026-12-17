const cacheName = "fox-v3";
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      const html = await fetch("/", { cache: "reload" });
      const text = await html.clone().text();
      await cache.addAll([
        "/theme.js","/fox.svg",
        "/hills.svg",
        ...Array.from(
          text.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g),
          (m) => m[1],
        ),
      ]);
      await cache.put("/", html);
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    u.origin !== location.origin ||
    !((u.pathname === "/" && !u.search) || ["/theme.js","/hills.svg","/fox.svg"].includes(u.pathname)||u.pathname.startsWith("/assets/"))
  )
    return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) {
          const copy = r.clone();
          caches.open(cacheName).then((c) => c.put(e.request, copy));
        }
        return r;
      })
      .catch(() => caches.open(cacheName).then((c) => c.match(e.request))),
  );
});
self.addEventListener("push", (e) =>
  e.waitUntil(
    self.registration.showNotification("FoxCalendar", {
      body: e.data.json().body,
      icon: "/fox.svg",
    }),
  ),
);
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow("/"));
});

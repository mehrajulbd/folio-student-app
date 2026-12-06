const CACHE = "folio-student-offline-v1",
  offline = "/student/offline.html";
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.add(offline))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter(
                (k) => k.startsWith("folio-student-offline-") && k !== CACHE,
              )
              .map((k) => caches.delete(k)),
          ),
        ),
    ]),
  ),
);
self.addEventListener("fetch", (event) => {
  if (
    event.request.mode === "navigate" &&
    new URL(event.request.url).pathname.startsWith("/student")
  )
    event.respondWith(fetch(event.request).catch(() => caches.match(offline)));
});

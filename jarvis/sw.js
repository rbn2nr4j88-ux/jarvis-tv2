// Trzyma całą apkę w telefonie, żeby działała bez internetu.
// Po każdej zmianie plików podnieś numer wersji.
const V = "jarvis-1";
const FILES = ["./", "style.css", "app.js", "brain.js", "font.woff2", "font-pl.woff2", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => e.waitUntil(
  caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())
));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("jarvis-") && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())
));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V)
    .then(c => c.match(e.request.mode === "navigate" ? "./" : e.request, { ignoreSearch: true }))
    .then(hit => hit || fetch(e.request)));
});

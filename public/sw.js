const CACHE = "myfinance-247-v2";
const BASE = new URL("./", self.location.href).pathname;
self.addEventListener("install", event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([BASE, BASE + "manifest.webmanifest"]))));
self.addEventListener("activate", event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))));
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request).then(response => {
    if (response.ok) { const copy=response.clone(); caches.open(CACHE).then(cache=>cache.put(event.request,copy)); }
    return response;
  }).catch(()=>caches.match(BASE))));
});

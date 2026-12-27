// Network-First：有網路抓最新版，沒網路或太慢時讀快取
const CACHE = "kyushu-2027-v1";
const FILES = ["./", "./index.html", "./manifest.json", "./icon.jpg"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("kyushu-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;

  const network = fetch(req.url, { cache: "no-cache" }).then(async res => {
    if (res.ok && !res.redirected) await (await caches.open(CACHE)).put(req, res.clone());
    return res;
  });
  e.waitUntil(network.catch(() => {}));

  e.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true })
      || (req.mode === "navigate" ? await caches.match("./index.html") : undefined);
    if (!cached) return network;
    const timeout = new Promise(r => setTimeout(() => r(cached), 4000)); // 弱網路最多等 4 秒
    return Promise.race([network.then(res => res.ok ? res : cached), timeout]).catch(() => cached);
  })());
});

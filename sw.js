// Network-First：有網路抓最新版，沒網路或太慢時讀快取
const CACHE = "kyushu-2027-v3";
const FILES = ["./", "./index.html", "./manifest.json", "./icon.jpg", "./data.json"];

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
  const url = new URL(req.url);
  const photo = url.hostname === "ja.wikipedia.org" || url.hostname === "upload.wikimedia.org"; // 介紹照片也快取
  if (req.method !== "GET" || (url.origin !== location.origin && !photo)) return;

  const network = fetch(photo ? req : req.url, photo ? undefined : { cache: "no-cache" }).then(async res => {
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

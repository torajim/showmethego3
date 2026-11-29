/* 입시노선도 서비스 워커: 오프라인에서도 마지막으로 본 화면을 열 수 있게 한다.
 * - 페이지(HTML): 네트워크 우선 → 실패하면 캐시 (새 배포가 바로 반영되도록)
 * - /assets/ (파일명에 해시가 붙은 JS·CSS): 캐시 우선
 * - 그 밖의 같은 출처 파일과 웹폰트: 캐시를 먼저 보여주고 뒤에서 갱신
 * 범위는 /showmethego3/ 아래로 한정되어 torajim.github.io의 다른 서비스에는 영향이 없다. */
const VERSION = "v2";
const PAGES = `pages-${VERSION}`;
const ASSETS = `assets-${VERSION}`;
const MISC = `misc-${VERSION}`;
const SCOPE = new URL(self.registration.scope);
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(PAGES).then((c) => c.add(SCOPE.pathname)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  const keep = new Set([PAGES, ASSETS, MISC]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// 페이지는 쿼리(?y=.. 공유 링크)를 뺀 경로별로 캐시한다. 앱(/showmethego3/)과 안내 페이지(birth/2012/ 등)가 따로 저장된다.
async function networkFirst(request) {
  const cache = await caches.open(PAGES);
  const url = new URL(request.url);
  const key = url.origin + url.pathname;
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(key, res.clone());
    return res;
  } catch {
    return (await cache.match(key)) || (await cache.match(SCOPE.pathname)) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(MISC);
  const hit = await cache.match(request);
  const update = fetch(request)
    .then((res) => {
      if (res.ok || res.type === "opaque") cache.put(request, res.clone());
      return res;
    })
    .catch(() => hit || Response.error());
  return hit || update;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin === SCOPE.origin) {
    if (!url.pathname.startsWith(SCOPE.pathname)) return;
    if (request.mode === "navigate") return event.respondWith(networkFirst(request));
    if (url.pathname.startsWith(`${SCOPE.pathname}assets/`)) return event.respondWith(cacheFirst(request));
    return event.respondWith(staleWhileRevalidate(request));
  }
  if (FONT_HOSTS.includes(url.hostname)) event.respondWith(staleWhileRevalidate(request));
});

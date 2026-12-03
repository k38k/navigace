// Paměť navigace: kousky mapy, písma a knihovna mapy se uloží v telefonu,
// takže se mapa příště ukáže hned a vydrží i krátký výpadek signálu.
// Trasy, adresy, doprava a výšky mostů se NEUKLÁDAJÍ – ty musí být vždy čerstvé.
var MAPA = "navigace-mapa-v1", STRANKA = "navigace-stranka-v1", MAX = 4000;

self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== MAPA && k !== STRANKA; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function trim() {
  return caches.open(MAPA).then(function (c) {
    return c.keys().then(function (ks) {
      if (ks.length <= MAX) return;
      return Promise.all(ks.slice(0, ks.length - MAX).map(function (k) { return c.delete(k); }));
    });
  });
}
var puts = 0;

self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET") return;
  var u = new URL(r.url);
  // samotná stránka: vždy nejdřív nová verze z internetu, bez signálu uložená
  if (u.origin === self.location.origin) {
    if (r.mode !== "navigate" && !/\.html$|\/$/.test(u.pathname)) return;
    e.respondWith(fetch(r).then(function (res) {
      if (res.ok) { var cp = res.clone(); caches.open(STRANKA).then(function (c) { c.put(r, cp); }); }
      return res;
    }).catch(function () { return caches.match(r).then(function (m) { return m || caches.match("./"); }); }));
    return;
  }
  // styl mapy (seznam vrstev): nejdřív internet, aby se mapa aktualizovala
  var styl = u.host === "tiles.openfreemap.org" && /^\/styles\//.test(u.pathname);
  // kousky mapy, písma, ikony a knihovna mapy: z paměti, když tam jsou (adresy obsahují verzi, nemění se)
  var pamet = (u.host === "tiles.openfreemap.org" && !styl) || (u.host === "unpkg.com" && /maplibre-gl@\d/.test(u.pathname)) || u.host === "fonts.gstatic.com";
  if (styl) {
    e.respondWith(fetch(r).then(function (res) {
      if (res.ok) { var cp = res.clone(); caches.open(MAPA).then(function (c) { c.put(r, cp); }); }
      return res;
    }).catch(function () { return caches.match(r); }));
    return;
  }
  if (!pamet) return;
  e.respondWith(caches.open(MAPA).then(function (c) {
    return c.match(r).then(function (hit) {
      if (hit) return hit;
      return fetch(r).then(function (res) {
        if (res.ok) { c.put(r, res.clone()); if (++puts % 200 === 0) trim(); }
        return res;
      });
    });
  }));
});

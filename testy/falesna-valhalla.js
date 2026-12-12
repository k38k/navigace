// Napodobenina serveru s trasami (Valhalla) pro testy – ať testy nezatěžují veřejný server (12. 12. 2026 nás kvůli testům zablokoval).
// Trasy jsou „rovné“ čáry: bez zakázaných oblastí přímo A→B, se zakázanými oblastmi (objížďka) přes boční body;
// s volbou shortest kratší, ale pomalejší. Použití: await ctx.route(/valhalla/, falesnaValhalla);
const R = 6371000, rad = d => d * Math.PI / 180;
const hav = (a, b) => { const x = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
function enc(pts) {
  let out = "", pl = 0, pn = 0;
  const e = v => { v = v < 0 ? ~(v << 1) : v << 1; let s = ""; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } return s + String.fromCharCode(v + 63); };
  for (const [la, lo] of pts) { const a = Math.round(la * 1e6), b = Math.round(lo * 1e6); out += e(a - pl) + e(b - pn); pl = a; pn = b; }
  return out;
}
function dec(str) { let i = 0, la = 0, lo = 0; const pts = [];
  while (i < str.length) { for (const w of [0, 1]) { let b, sh = 0, r = 0; do { b = str.charCodeAt(i++) - 63; r |= (b & 0x1f) << sh; sh += 5; } while (b >= 0x20); const d = r & 1 ? ~(r >> 1) : r >> 1; if (w) lo += d; else la += d; } pts.push([la / 1e6, lo / 1e6]); } return pts; }
// čára přes body, hustě po ~150 m
function line(way) { const pts = [way[0]];
  for (let k = 1; k < way.length; k++) { const a = way[k - 1], b = way[k], n = Math.max(1, Math.round(hav(a, b) / 150)); for (let j = 1; j <= n; j++) pts.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); }
  return pts; }
function trip(way, speed, name) {
  const pts = line(way); let L = 0; for (let i = 1; i < pts.length; i++) L += hav(pts[i - 1], pts[i]);
  const T = L / speed, n = pts.length;
  return { summary: { length: L / 1000, time: T }, legs: [{ shape: enc(pts), summary: { length: L / 1000, time: T }, maneuvers: [
    { type: 1, instruction: "Jeďte po " + name + ".", verbal_pre_transition_instruction: "Jeďte po " + name + ".", begin_shape_index: 0, end_shape_index: n - 1, length: L / 1000, time: T, street_names: [name] },
    { type: 4, instruction: "Jste v cíli.", verbal_pre_transition_instruction: "Jste v cíli.", begin_shape_index: n - 1, end_shape_index: n - 1, length: 0, time: 0 }] }] };
}
// bod v polovině A→B posunutý kolmo o off metrů
function side(a, b, off, t = 0.5) {
  const m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], dy = (b[0] - a[0]) * 111320, dx = (b[1] - a[1]) * 111320 * Math.cos(rad(m[0])), L = Math.hypot(dx, dy) || 1;
  return [m[0] + (dx / L) * off / 111320, m[1] - (dy / L) * off / (111320 * Math.cos(rad(m[0])))];
}
exports.pocet = { route: 0, trace: 0, navrat: 0 };
exports.falesnaValhalla = async (route) => {
  const req = route.request(), url = req.url(), body = JSON.parse(req.postData() || "{}");
  const ok = j => route.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(j) });
  if (/trace_attributes/.test(url)) {
    exports.pocet.trace++;
    const pts = body.encoded_polyline ? dec(body.encoded_polyline) : (body.shape || []).map(q => [q.lat, q.lon]);
    let L = 0; for (let i = 1; i < pts.length; i++) L += hav(pts[i - 1], pts[i]);
    return ok({ shape: enc(pts), edges: [{ road_class: "primary", length: L / 1000, begin_shape_index: 0, end_shape_index: Math.max(0, pts.length - 1), lane_count: 1, traversability: "both", forward: true, names: ["I/34"] }],
      matched_points: pts.map(() => ({ distance_from_trace_point: 2 })) });
  }
  if (!/\/route/.test(url)) return ok({});
  if (body.format === "osrm") return ok({ routes: [] });
  exports.pocet.route++;
  const L0 = body.locations, a = [L0[0].lat, L0[0].lon], b = [L0[L0.length - 1].lat, L0[L0.length - 1].lon];
  exports.posledni = body;
  const shortest = !!(body.costing_options && body.costing_options.auto && body.costing_options.auto.shortest);
  const obj = body.exclude_polygons && body.exclude_polygons.length;
  let trips;
  if (L0.length > 2) exports.pocet.navrat++;
  if (L0.length > 2) { // objížďka s návratem na trasu přes průjezdní bod
    if (L0.length > 3) return ok({ trip: trip(L0.map(l => [l.lat, l.lon]), 23, "II/602") });
    const v = [L0[1].lat, L0[1].lon];
    const m = [a[0] + (v[0] - a[0]) * 0.5, a[1] + (v[1] - a[1]) * 0.5]; // první polovinu jede po původní trase, pak sjede
    trips = [shortest ? trip([a, m, side(m, v, -1200), v, b], 13, "III/1311") : trip([a, m, side(m, v, 2500), v, b], 24, "II/131")];
    return ok({ trip: trips[0] });
  }
  if (!obj) trips = [trip([a, b], 25, "I/34"), trip([a, side(a, b, 3000), b], 22, "II/112")];
  else if (shortest) trips = [trip([a, side(a, b, -1500), b], 12, "III/1311")];
  else trips = [trip([a, side(a, b, 5000), b], 26, "I/38"), trip([a, side(a, b, -6500), b], 24, "II/131"), trip([a, side(a, b, 8000), b], 22, "II/602")];
  return ok({ trip: trips[0], alternates: trips.slice(1).map(t => ({ trip: t })) });
};

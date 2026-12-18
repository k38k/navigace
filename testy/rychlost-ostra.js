// OSTRÁ jízda (ne nanečisto): poloha z „GPS“ každou vteřinu podél skutečné trasy z centra Pelhřimova směr Jihlava,
// rychlost 80 km/h ve městě → značka, červené kolečko, cinknutí. node testy/rychlost-ostra.js
const { start } = require("./spolecne");
start(async ({ p, ctx, check, OUT, typ }) => {
  await p.evaluate(() => { window.__cink = 0; const C = window.AudioContext.prototype.createOscillator; window.AudioContext.prototype.createOscillator = function () { window.__cink++; return C.apply(this, arguments); };
    window.__mluvi = []; const S = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = u => { window.__mluvi.push(u.text); return S(u); }; });
  await typ("#stops .stop:last-child input", "Jihlava"); await p.waitForTimeout(1500); await p.keyboard.press("Enter");
  await p.waitForSelector("#out .summary", { timeout: 90000 });
  await p.waitForFunction(() => window.__t.state.plan && window.__t.state.plan.limState === "done", null, { timeout: 30000 }).catch(() => {});
  const lim = await p.evaluate(() => { const pl = window.__t.state.plan; return (pl.lim || []).slice(0, 8).map(x => Math.round(x.a) + "-" + Math.round(x.b) + ":" + x.v).join(" "); });
  console.log("   limity od startu:", lim);
  await p.evaluate(() => { window.__t.state.plan.hz = []; });
  await p.getByRole("button", { name: "Navigovat" }).click().catch(async () => { await p.evaluate(() => window.__t.startNav(false)); });
  await p.waitForTimeout(1000);
  check("běží ostrá navigace", await p.evaluate(() => window.__t.nav().active && !window.__t.nav().sim));
  // body trasy po ~22 m (80 km/h = 22 m/s)
  const pts = await p.evaluate(() => { const pl = window.__t.state.plan, out = []; for (let d = 0; d < 3000; d += 22) { let i = 0; while (i < pl.cum.length - 2 && pl.cum[i + 1] < d) i++; const t = (d - pl.cum[i]) / ((pl.cum[i + 1] - pl.cum[i]) || 1); const a = pl.pts[i], b = pl.pts[i + 1]; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, d]); } return out; });
  let seen = [];
  for (const q of pts) {
    await ctx.setGeolocation({ latitude: q[0], longitude: q[1], accuracy: 5 }); await p.waitForTimeout(1000);
    const s = await p.evaluate(() => ({ spd: document.getElementById("spd").textContent, lim: document.getElementById("lim").hidden ? "" : document.getElementById("lim").textContent, over: document.getElementById("speed").classList.contains("over"), cink: window.__cink, along: Math.round(window.__t.nav().along || 0) }));
    seen.push(s);
    if (seen.length % 10 === 0) console.log("   ", JSON.stringify(s));
    if (seen.length > 1 && JSON.stringify([s.lim, s.over]) !== JSON.stringify([seen[seen.length - 2].lim, seen[seen.length - 2].over])) console.log("   změna:", JSON.stringify(s));
  }
  const last = seen[seen.length - 1];
  check("ukazuje se značka s povolenou rychlostí", seen.some(s => s.lim), JSON.stringify(last));
  check("rychlost se počítá (kolem 80 km/h)", seen.some(s => +s.spd > 60));
  check("nad limitem kolečko zčervená", seen.some(s => s.over));
  check("a cinkne", last.cink > 0, "tónů " + last.cink);
  await p.screenshot({ path: OUT + "/rychlost-ostra.png" });
});

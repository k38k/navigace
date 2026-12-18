// Povolená rychlost: značka u kolečka z vlastního serveru (skutečná trasa Pelhřimov → Jihlava); nad limit + 5 km/h kolečko zčervená a jednou cinkne.
// node testy/rychlost.js
const { start } = require("./spolecne");
start(async ({ p, check, OUT, typ }) => {
  await p.evaluate(() => { window.__cink = 0; const C = window.AudioContext.prototype.createOscillator; window.AudioContext.prototype.createOscillator = function () { window.__cink++; return C.apply(this, arguments); }; });
  await typ("#stops .stop:last-child input", "Jihlava"); await p.waitForTimeout(1500); await p.keyboard.press("Enter");
  await p.waitForSelector("#out .summary", { timeout: 90000 }); 
  await p.waitForFunction(() => window.__t.state.plan && window.__t.state.plan.limState === "done", null, { timeout: 30000 }).catch(() => {});
  const L = await p.evaluate(() => { const pl = window.__t.state.plan; return { st: pl.limState, n: (pl.lim || []).length, hodnoty: [...new Set((pl.lim || []).map(x => x.v))].join(","), delka: Math.round(pl.cum[pl.cum.length - 1]), konec: Math.round(Math.max(...(pl.lim || [{ b: 0 }]).map(x => x.b))) }; });
  check("rychlosti k trase načtené ze serveru", L.st === "done" && L.n > 3, JSON.stringify(L));
  check("úseky pokrývají celou trasu (konec sedí na délku trasy)", Math.abs(L.konec - L.delka) < 300, L.konec + " / " + L.delka + " m");
  await p.getByRole("button", { name: "Jízda nanečisto" }).click(); await p.waitForTimeout(4000);
  const z = await p.evaluate(() => ({ vid: !document.getElementById("lim").hidden, t: document.getElementById("lim").textContent }));
  check("u kolečka je značka s povolenou rychlostí", z.vid && /^\d+$/.test(z.t), JSON.stringify(z));
  await p.screenshot({ path: OUT + "/rychlost-1.png" });
  // celé trase dát limit 5 → jede rychleji → červená + jedno cinknutí
  const c0 = await p.evaluate(() => window.__cink);
  await p.evaluate(() => { const pl = window.__t.state.plan; pl.lim = [{ a: 0, b: pl.cum[pl.cum.length - 1], v: 5 }]; });
  await p.waitForTimeout(2500);
  const r1 = await p.evaluate(() => ({ over: document.getElementById("speed").classList.contains("over"), spd: document.getElementById("spd").textContent, lim: document.getElementById("lim").textContent, cink: window.__cink }));
  check("překročení: kolečko zčervená", r1.over, JSON.stringify(r1));
  check("překročení: cinkne (jednou)", r1.cink - c0 === 2, "tónů " + (r1.cink - c0));
  await p.screenshot({ path: OUT + "/rychlost-2.png" });
  await p.waitForTimeout(4000);
  check("dál už necinká, dokud nezpomalí", (await p.evaluate(() => window.__cink)) - c0 === 2);
  await p.evaluate(() => { const pl = window.__t.state.plan; pl.lim = [{ a: 0, b: pl.cum[pl.cum.length - 1], v: 130 }]; });
  await p.waitForTimeout(2000);
  check("pod limitem: kolečko zase normální", !(await p.evaluate(() => document.getElementById("speed").classList.contains("over"))));
});

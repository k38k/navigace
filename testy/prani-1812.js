// Přání z 18. 12. 2026: (1) kolona, kde se objížďka nevyplatí → nic nenabízet; (2) velká značka jen u mostů těsných pro vozidlo;
// (3) dlaždice menu.   node testy/prani-1812.js   (podvržený TomTom i server s trasami)
const { start } = require("./spolecne");
let incident = null;
start(async ({ p, ctx, check, OUT, typ }) => {
  await ctx.route("https://api.tomtom.com/**", r => r.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify({ incidents: incident ? [incident] : [] }) }));
  await p.evaluate(() => localStorage.setItem("navigace-doprava", JSON.stringify({ key: "TEST" })));
  await p.reload(); await p.waitForTimeout(3500);
  console.log("3) Menu");
  await p.click("#menu-open"); await p.waitForTimeout(300);
  check("menu má 6 velkých dlaždic", await p.locator("#menu-home .tile").count() === 6);
  await p.click("#menu-home .tile[data-sec=voice-box]"); await p.waitForTimeout(500);
  check("dlaždice Hlas otevře jen hlasové pokyny", await p.evaluate(() => !document.getElementById("menu").hidden && document.getElementById("voice-box").open && !document.getElementById("veh-box").open));
  await p.click("#menu-close"); await p.waitForTimeout(300);
  await typ("#stops .stop:last-child input", "Jihlava"); await p.waitForTimeout(1800); await p.keyboard.press("Enter");
  await p.waitForSelector("#out .summary", { timeout: 90000 }); await p.waitForTimeout(2000);
  check("hlavní okno v rámečcích (Kam jedeš, Trasa, Možnosti trasy)", await p.evaluate(() => ["c-kam", "c-jak"].every(id => document.getElementById(id)) && !!document.querySelector("#out .card.go-card .summary")));
  console.log("1) Kolona, objížďka by byla pomalejší");
  incident = await p.evaluate(() => {
    const pl = window.__t.state.plan, c = [], L = pl.cum[pl.cum.length - 1];
    for (let i = 0; i < pl.pts.length; i++) if (pl.cum[i] > L * 0.4 && pl.cum[i] < L * 0.5) c.push([pl.pts[i][1], pl.pts[i][0]]);
    return { type: "Feature", geometry: { type: "LineString", coordinates: c }, properties: { id: "kolona2", iconCategory: 6, magnitudeOfDelay: 3, delay: 120, length: 3000, from: "A", to: "B", roadNumbers: ["D1"], events: [{ description: "Stojící kolona" }] } };
  });
  await p.evaluate(() => { window.__t.state.plan.trAt = 0; window.__t.state.plan.tr = null; });
  await p.getByRole("button", { name: "Jízda nanečisto" }).click();
  let toasty = new Set(), okno = false;
  for (let i = 0; i < 60; i++) {
    await p.waitForTimeout(500);
    const t = await p.locator("#toast").innerText().catch(() => ""); if (t) toasty.add(t);
    if (await p.locator("#tr-ask").isVisible()) okno = true;
    if ([...toasty].some(x => /nebyla rychlejší/.test(x))) break;
  }
  check("okno s objížďkou se neukáže", !okno);
  check("jen krátká zpráva „Objížďka by nebyla rychlejší“", [...toasty].some(x => /nebyla rychlejší/.test(x)), [...toasty].join(" | "));
  console.log("2) Mosty");
  const big = async (h) => p.evaluate((h) => {
    const n = window.__t.nav(), pl = window.__t.state.plan, a = n.along + 150;
    let i = 0; while (i < pl.cum.length - 1 && pl.cum[i] < a) i++;
    pl.hz = [{ along: a, pos: pl.pts[i], kind: "bridge", over: "železnice", name: "", h: h, none: false, wd: null }];
    return new Promise(res => setTimeout(() => res(!document.getElementById("hz-big").hidden), 1200));
  }, h);
  const vh = await p.evaluate(() => +document.getElementById("h").value);
  check("most 5 m: žádná velká značka", !(await big(5)));
  check("most 4,5 m: žádná velká značka", !(await big(4.5)));
  check("most těsný (vozidlo + 0,3 m): velká značka", await big(Math.round((vh + 0.3) * 10) / 10), "vozidlo " + vh + " m");
  await p.screenshot({ path: OUT + "/prani-most.png" });
}, { falesna: true });

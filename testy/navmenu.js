// Za jízdy: tlačítko ☰ otevře Menu, navigace jede dál; změna vozidla přepočítá trasu od místa, kde auto je (ne od startu).
// Větší boční panel (rychlost, do cíle, zbývá, příjezd). node testy/navmenu.js
const { start } = require("./spolecne");
start(async ({ p, check, OUT, typ }) => {
  await p.evaluate(() => setInterval(() => { const pl = window.__t.state.plan; if (pl) pl.hz = []; document.getElementById("hzstop").hidden = true; }, 200));
  await typ("#stops .stop:last-child input", "Jihlava"); await p.waitForTimeout(1500); await p.keyboard.press("Enter");
  await p.waitForSelector("#out .summary", { timeout: 60000 }); await p.waitForTimeout(1500);
  await p.getByRole("button", { name: "Jízda nanečisto" }).click(); await p.waitForTimeout(1500);
  await p.evaluate(() => { window.__t.nav().simX = 20; });
  await p.waitForTimeout(8000);
  await p.screenshot({ path: OUT + "/navmenu-1-jizda.png" });
  const box = await p.evaluate(() => { const r = document.querySelector(".ns b").getBoundingClientRect(); return { fs: parseFloat(getComputedStyle(document.querySelector(".ns b")).fontSize), w: document.getElementById("navside").getBoundingClientRect().width }; });
  check("boční panel je větší (písmo ≥ 23 px)", box.fs >= 23, JSON.stringify(box));
  const nb = await p.evaluate(() => { const bar = document.getElementById("navbar").getBoundingClientRect(); return [...document.querySelectorAll("#navbar button")].filter(b => !b.hidden).map(b => { const r = b.getBoundingClientRect(); return r.left >= bar.left - 1 && r.right <= bar.right + 1 && r.width >= 40; }).every(Boolean); });
  check("tlačítka dole se vejdou do lišty", nb);
  check("je tam tlačítko ☰ Menu", await p.locator("#nav-menu").isVisible());
  const along0 = await p.evaluate(() => window.__t.nav().along);
  await p.click("#nav-menu"); await p.waitForTimeout(800);
  check("Menu se otevře", await p.locator("#menu").isVisible());
  await p.screenshot({ path: OUT + "/navmenu-2-menu.png" });
  await p.waitForTimeout(3000);
  const s = await p.evaluate(() => ({ act: window.__t.nav().active, along: window.__t.nav().along }));
  check("navigace pod Menu jede dál", s.act && s.along > along0, JSON.stringify({ along0, ...s }));
  const start0 = await p.evaluate(() => JSON.stringify(window.__t.state.stops[0]));
  await p.evaluate(() => { window.__t.nav().simX = 1; });
  // změna vozidla v Menu
  await p.locator('.tile[data-sec="veh-box"]').click(); await p.waitForTimeout(500);
  const opts = await p.evaluate(() => [...document.getElementById("profile").options].map(o => o.value));
  const cur = await p.evaluate(() => document.getElementById("profile").value);
  await p.selectOption("#profile", opts.find(v => v !== cur)); await p.waitForTimeout(500);
  await p.click("#menu-close"); await p.waitForTimeout(6000);
  const r = await p.evaluate(() => { const n = window.__t.nav(), pl = window.__t.state.plan; const d = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * 0.65);
    return { act: n.active, start: JSON.stringify(window.__t.state.stops[0]), d0: pl ? Math.round(d(pl.pts[0], n.curPos)) : -1 }; });
  check("po změně vozidla navigace pořád jede", r.act);
  check("trasa přepočítaná od místa, kde auto je", r.d0 >= 0 && r.d0 < 300, r.d0 + " m");
  check("start ani cíl se nezměnily", r.start === start0);
  await p.selectOption("#profile", cur).catch(() => {});
}, { falesna: true });

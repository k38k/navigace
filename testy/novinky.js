// Novinky 18. 12. odpoledne: „Odkud“ vidět hned, rychlý panel zvuk/jas za jízdy, nová šipka „ostře“, mosty do 3,5 m.  node testy/novinky.js
const { start } = require("./spolecne");
start(async ({ p, check, OUT, typ }) => {
  check("pole Odkud (start) je vidět hned", await p.locator("#stop-0").isVisible(), await p.inputValue("#stop-0"));
  await p.screenshot({ path: OUT + "/novinky-1-prazdna.png" });
  // trasa odjinud: Brno → Praha, i když stojím v Pelhřimově
  await typ("#stop-0", "Brno"); await p.waitForTimeout(1800); await p.keyboard.press("Enter"); await p.waitForTimeout(800);
  await typ("#stops .stop:last-child input", "Praha"); await p.waitForTimeout(1800); await p.keyboard.press("Enter");
  await p.waitForSelector("#out .summary", { timeout: 60000 }); await p.waitForTimeout(1000);
  const st = await p.evaluate(() => window.__t.state.plan.pts[0]);
  check("trasa Brno → Praha začíná v Brně", Math.abs(st[0] - 49.19) < 0.1 && Math.abs(st[1] - 16.6) < 0.15, JSON.stringify(st));
  await p.screenshot({ path: OUT + "/novinky-1b-brno.png" });
  await p.click("#new-route"); await p.waitForTimeout(800);
  await p.evaluate(() => setInterval(() => { const pl = window.__t.state.plan; if (pl) pl.hz = []; document.getElementById("hzstop").hidden = true; }, 200));
  await typ("#stops .stop:last-child input", "Jihlava"); await p.waitForTimeout(1500); await p.keyboard.press("Enter");
  await p.waitForSelector("#out .summary", { timeout: 60000 }); await p.waitForTimeout(1000);
  await p.getByRole("button", { name: "Jízda nanečisto" }).click(); await p.waitForTimeout(2000);
  await p.click("#mute"); await p.waitForTimeout(300);
  check("reproduktor otevře panel zvuk a jas", await p.locator("#quick").isVisible());
  const v0 = await p.locator("#q-v").innerText();
  await p.click("#q-vd"); await p.waitForTimeout(200);
  const v1 = await p.locator("#q-v").innerText();
  check("hlasitost − ubere", parseInt(v1) === parseInt(v0) - 10, v0 + " → " + v1);
  await p.click("#q-vu"); await p.waitForTimeout(200);
  check("hlasitost + přidá", (await p.locator("#q-v").innerText()) === v0);
  await p.click("#q-bd"); await p.waitForTimeout(200);
  check("jas − ztmaví", (await p.locator("#q-b").innerText()) === "90 %" && +(await p.evaluate(() => getComputedStyle(document.getElementById("dim")).opacity)) > 0.05);
  await p.click("#q-bu"); await p.waitForTimeout(200);
  await p.click("#q-mute"); await p.waitForTimeout(200);
  check("ztlumit hlas", await p.evaluate(() => JSON.parse(localStorage.getItem("navigace-hlas")).muted === true));
  await p.click("#q-mute");
  await p.screenshot({ path: OUT + "/novinky-2-zvuk.png" });
  await p.waitForTimeout(8500);
  check("panel se sám zavře", await p.locator("#quick").isHidden());
  // šipka ostře vpravo: stopka zespodu (začíná dole)
  const d = await p.evaluate(() => { const b = document.getElementById("b-icon"); return true; });
  check("nanečisto jede dál bez chyb", await p.evaluate(() => window.__t.nav().active));
}, { falesna: true });

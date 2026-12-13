// Stanice AS24 na trase (skutečná Valhalla + seznam z k38k.pinas.cz/hledani/as24): seznam, strana dálnice, zastávka při plánování i za jízdy
const { start } = require("./spolecne");
start(async ({ p, check, typ, OUT }) => {
  await typ("#stops .stop:last-child input", "Praha Chodov"); await p.waitForTimeout(3000); await p.keyboard.press("Enter");
  await p.waitForFunction(() => __t.state.plan && document.querySelector("#out .summary"), null, { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.locator("#out button", { hasText: "Karta AS24" }).click();
  await p.waitForFunction(() => !/Hledám/.test(document.getElementById("as-sub").textContent), null, { timeout: 30000 });
  const rows = await p.locator("#as-list .as-row").allInnerTexts();
  console.log(rows.map(r => r.replace(/\n/g, " ")).join("\n"));
  check("při plánování ukáže stanice AS24 u trasy", rows.length >= 3, rows.length + " stanic");
  check("na dálnici jen stanice na mé straně (Střechov i Průhonice jen jednou)", rows.filter(r => /Trhový Štěpánov/.test(r)).length === 1 && rows.filter(r => /ORLEN Praha/.test(r)).length === 1, rows.filter(r => /Štěpánov|ORLEN Praha/.test(r)).join(" | ").replace(/\n/g, " "));
  check("značka a obec s diakritikou", rows.some(r => /ORLEN Humpolec/.test(r)), rows[0]);
  check("na mapě oranžové značky", await p.locator(".as-mk").count() === rows.length);
  await p.screenshot({ path: OUT + "/as24-plan.png" });
  const i = rows.findIndex(r => /Trhový Štěpánov/.test(r));
  await p.locator("#as-list .as-row").nth(i).click(); await p.waitForTimeout(600);
  await p.click("#as-go");
  await p.waitForFunction(() => __t.state.stops.length === 3 && __t.state.plan && __t.state.plan.legEnds.length === 2, null, { timeout: 90000 }).catch(() => {});
  const st = await p.evaluate(() => __t.state.stops.map(s => s && s.label));
  check("„Zajet tam“ přidá stanici jako zastávku před cíl", st.length === 3 && /⛽ ORLEN Trhový Štěpánov/.test(st[1]), JSON.stringify(st));
  // za jízdy
  await p.evaluate(() => __t.startNav(true)); await p.waitForTimeout(1500);
  check("za jízdy je vidět tlačítko AS24", await p.locator("#as-btn").isVisible());
  await p.evaluate(() => { const n = __t.nav(); n.simAlong = 20000; n.simIdx = 0; n.lastIdx = 0; n.simX = 0.01; }); await p.waitForTimeout(3000);
  await p.click("#as-btn");
  await p.waitForFunction(() => !/Hledám/.test(document.getElementById("as-sub").textContent), null, { timeout: 30000 });
  const rows2 = await p.locator("#as-list .as-row").allInnerTexts();
  check("za jízdy jen stanice před námi (Humpolec už ne) a ne ta, co už je zastávkou", rows2.length && !rows2.some(r => /Humpolec|Štěpánov/.test(r)), rows2.map(r => r.split("\n")[1]).join(" | "));
  await p.waitForTimeout(1200);
  await p.screenshot({ path: OUT + "/as24-jizda.png" });
  const n0 = await p.evaluate(() => __t.state.stops.length);
  await p.locator("#as-list .as-row").last().click(); await p.click("#as-go");
  await p.waitForFunction(n0 => __t.state.stops.length === n0 + 1 && !__t.nav().rerouting, n0, { timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(2000);
  const r = await p.evaluate(() => ({ st: __t.state.stops.map(s => s && s.label), legs: __t.state.plan.legEnds.length, act: __t.nav().active }));
  check("za jízdy přidá zastávku a navigace jede dál", r.st.length === n0 + 1 && r.act && r.legs === r.st.length - 1, JSON.stringify(r));
  await p.keyboard.press("Escape");
});

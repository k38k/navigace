// Objížďka kolony: až 3 varianty (nejrychlejší, nejkratší, jiná cesta), výběr ťuknutím; „Silnice je zavřená“ s nabídkou dalších.
// node testy/objizdka.js   (TomTom i server s trasami jsou podvržené – testy/falesna-valhalla.js; kolona ve 40–50 % trasy)
const { start } = require("./spolecne");
let incident = null;
start(async ({ p, ctx, check, OUT, typ }) => {
  await ctx.route("https://api.tomtom.com/**", r => r.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify({ incidents: incident ? [incident] : [] }) }));
  await p.evaluate(() => localStorage.setItem("navigace-doprava", JSON.stringify({ key: "TEST" })));
  await p.reload(); await p.waitForTimeout(3500);
  await p.evaluate(() => { const s = window.__t.state; s.stops[1] = null; });
  await typ("#stops .stop:last-child input", "Jihlava"); await p.waitForTimeout(1800); await p.keyboard.press("Enter");
  await p.waitForSelector("#out .summary", { timeout: 90000 }); await p.waitForTimeout(2000);
  incident = await p.evaluate(() => {
    const pl = window.__t.state.plan, c = [];
    const L = pl.cum[pl.cum.length - 1];
    for (let i = 0; i < pl.pts.length; i++) if (pl.cum[i] > L * 0.4 && pl.cum[i] < L * 0.5) c.push([pl.pts[i][1], pl.pts[i][0]]);
    return { type: "Feature", geometry: { type: "LineString", coordinates: c }, properties: { id: "kolona1", iconCategory: 6, magnitudeOfDelay: 3, delay: 1500, length: 3000, from: "Humpolec", to: "Větrný Jeníkov", roadNumbers: ["D1"], events: [{ description: "Stojící doprava", code: 101, iconCategory: 6 }] } };
  });
  await p.evaluate(() => { window.__t.state.plan.trAt = 0; window.__t.state.plan.tr = null; });
  check("kolona připravená na trase", incident.geometry.coordinates.length > 3, incident.geometry.coordinates.length + " bodů");
  await p.getByRole("button", { name: "Jízda nanečisto" }).click();
  await p.waitForSelector("#tr-ask .vrow", { timeout: 120000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const rows = await p.locator("#tr-ask button.vrow").allInnerTexts();
  check("nabídne víc variant objížďky", rows.length >= 2, rows.map(x => x.replace(/\n/g, " ")).join(" | "));
  check("objížďka se vrací na trasu hned za kolonou (průjezdní bod)", require("./falesna-valhalla").pocet.navrat >= 2, "dotazů s návratem: " + require("./falesna-valhalla").pocet.navrat);
  check("v okně jen rozdíl času a km (+/−)", rows.every(x => /[+−±]\s?\d+ min/.test(x) && /km/.test(x)), rows.join(" | "));
  const zac = await p.evaluate(() => { const m = window.__t.map, f = m.querySourceFeatures("prev").filter(x => x.properties.sel === 1)[0], car = window.__t.nav().curPos;
    if (!f) return null; const c = f.geometry.coordinates[0]; return Math.round(Math.hypot((c[1] - car[0]) * 111320, (c[0] - car[1]) * 111320 * Math.cos(car[0] * Math.PI / 180))); });
  check("barevně jen kus objížďky (ne celá trasa od auta)", zac > 1000, "začátek barevné čáry " + zac + " m od auta");
  check("první je nejrychlejší a je vybraná", /Nejrychlejší/.test(rows[0] || "") && await p.locator("#tr-ask button.vrow.on").count() === 1);
  const h = await p.evaluate(() => { const r = document.getElementById("tr-ask").getBoundingClientRect(); return { vyska: Math.round(r.height), podil: Math.round(r.height / innerHeight * 100) + " %" }; });
  check("okno zůstane menší než polovina obrazovky", parseInt(h.podil) < 50, JSON.stringify(h));
  await p.screenshot({ path: OUT + "/objizdka-1-varianty.png" });
  if (rows.length >= 2) {
    await p.locator("#tr-ask button.vrow").nth(1).click(); await p.waitForTimeout(500);
    const yes = await p.locator("#tr-yes").innerText();
    check("ťuknutí vybere jinou variantu", /Jet: /.test(yes) && await p.locator("#tr-ask button.vrow").nth(1).evaluate(e => e.classList.contains("on")), yes);
    if (rows.length >= 3) {
      const pt = await p.evaluate(() => { // bod oranžové čáry nejdál od ostatních
        const m = window.__t.map, fs = m.querySourceFeatures("prev"), mine = fs.filter(x => x.properties.vi === 2), other = fs.filter(x => x.properties.vi !== 2);
        const pr = f => f.geometry.coordinates.map(c => m.project(c)); const op = [].concat(...other.map(pr));
        let best = null, bd = -1;
        for (const q of [].concat(...mine.map(pr))) { if (q.y > innerHeight * 0.45 || q.y < 120) continue; const d = Math.min(...op.map(o => Math.hypot(o.x - q.x, o.y - q.y))); if (d > bd) { bd = d; best = q; } }
        return best && { x: best.x, y: best.y, od: Math.round(bd) }; });
      if (pt) { await p.mouse.click(pt.x, pt.y); await p.waitForTimeout(500); }
      check("ťuknutí na čáru v mapě vybere variantu", await p.locator("#tr-ask button.vrow").nth(2).evaluate(e => e.classList.contains("on")), JSON.stringify(pt));
      await p.locator("#tr-ask button.vrow").nth(1).click(); await p.waitForTimeout(300);
    }
    await p.screenshot({ path: OUT + "/objizdka-2-vyber.png" });
    await p.click("#tr-yes"); await p.waitForTimeout(1500);
    const t = await p.locator("#toast").innerText().catch(() => "");
    check("jede vybranou objížďkou", /Jedeš objížďkou \(nejkratší\)/.test(t), t);
    check("navigace dál běží", await p.evaluate(() => window.__t.nav().active));
  }
  console.log("„Silnice je zavřená“");
  await p.waitForTimeout(7000);
  await p.click("#block-btn"); await p.waitForTimeout(2500);
  await p.click('#blk button[data-d="2000"]');
  await p.waitForFunction(() => /možnost/.test(document.getElementById("tr-ask-t").innerText) && !document.getElementById("tr-ask").hidden || /nepodařilo/.test(document.getElementById("toast").innerText), null, { timeout: 60000 }).catch(() => {});
  const tt = await p.locator("#tr-ask-t").innerText().catch(() => ""), toastT = await p.locator("#toast").innerText().catch(() => "");
  check("po zablokování jede objížďkou a nabídne další (pokud jsou)", /možnost/.test(tt) || /Objížďka:/.test(toastT), tt + " | " + toastT);
  await p.screenshot({ path: OUT + "/objizdka-3-zavreno.png" });
  if (/možnost/.test(tt)) {
    check("tlačítko „Ponechat“ a bez „Jet“ dokud nevybere jinou", (await p.locator("#tr-no").innerText()) === "Ponechat" && await p.locator("#tr-yes").isHidden());
    await p.click("#tr-no"); await p.waitForTimeout(400);
    check("Ponechat zavře nabídku", await p.locator("#tr-ask").isHidden());
  }
}, { falesna: true });

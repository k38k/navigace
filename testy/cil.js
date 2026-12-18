// V cíli: po 10 s se navigace sama ukončí a trasa zmizí (jen ostrá jízda; nanečisto trasa zůstane).   node testy/cil.js
const { start } = require("./spolecne");
start(async ({ p, check, OUT, typ }) => {
  // zkušební trasa je přímka a kříží skutečný nízký most → výstrahy mostů v tomhle testu vypnout
  await p.evaluate(() => setInterval(() => { const pl = window.__t.state.plan; if (pl) pl.hz = []; document.getElementById("hzstop").hidden = true; }, 200));
  await typ("#stops .stop:last-child input", "Jihlava"); await p.waitForTimeout(1500); await p.keyboard.press("Enter");
  await p.waitForSelector("#out .summary", { timeout: 60000 }); await p.waitForTimeout(1500);
  console.log("Nanečisto");
  await p.evaluate(() => { window.__t.state.plan.hz = []; }); await p.getByRole("button", { name: "Jízda nanečisto" }).click(); await p.waitForTimeout(1500);
  await p.evaluate(() => { window.__t.nav().simX = 60; });
  await p.waitForFunction(() => window.__t.nav().arrived, null, { timeout: 120000 }).catch(() => {});
  await p.waitForTimeout(12000);
  check("nanečisto: po dojetí trasa zůstane", await p.evaluate(() => !!window.__t.state.plan && window.__t.nav().active));
  await p.click("#stop-nav", { timeout: 5000 }).catch(e => console.log("   ", e.message.split("\n").slice(0, 12).join(" / "))); await p.waitForTimeout(800);
  check("nanečisto: Ukončit vrátí plánování s trasou", await p.evaluate(() => !!window.__t.state.plan && !!document.querySelector("#out .summary")));
  console.log("Ostrá jízda (podvržená jako nanečisto s nav.sim = false)");
  await p.evaluate(() => { window.__t.state.plan.hz = []; }); await p.getByRole("button", { name: "Jízda nanečisto" }).click(); await p.waitForTimeout(1500);
  await p.evaluate(() => { const n = window.__t.nav(); n.simX = 60; n.sim = false; });
  await p.waitForFunction(() => window.__t.nav().arrived, null, { timeout: 120000 }).catch(() => {});
  check("dojede do cíle", await p.evaluate(() => window.__t.nav().arrived));
  check("hned po dojetí ještě ukazuje „Jste v cíli“", await p.evaluate(() => window.__t.nav().active && /cíli/.test(document.getElementById("b-text").innerText)));
  let toast = "";
  for (let i = 0; i < 30; i++) { await p.waitForTimeout(500); const t = await p.locator("#toast").innerText().catch(() => ""); if (/smazaná/.test(t)) { toast = t; break; } }
  await p.waitForTimeout(1000);
  const r = await p.evaluate(() => ({ plan: !!window.__t.state.plan, nav: window.__t.nav().active, empty: document.body.classList.contains("empty"),
    route: (window.__t.map.getSource("route")._data || {}).features, dest: document.getElementById("stop-1").value }));
  check("po 10 s se navigace ukončí a trasa zmizí", !r.plan && !r.nav && r.empty && r.dest === "", JSON.stringify({ plan: r.plan, nav: r.nav, empty: r.empty, dest: r.dest }));
  check("na mapě žádná čára trasy", !r.route || r.route.length === 0);
  check("zpráva „Jsi v cíli. Trasa je smazaná.“", /Jsi v cíli/.test(toast), toast);
  check("Jihlava je v nedávných cílech", /Jihlava/.test(await p.locator("#recent").innerText()));
  await p.screenshot({ path: OUT + "/cil.png" });
}, { falesna: true });

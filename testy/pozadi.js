// Návrat z pozadí: zdravá mapa se nesmí obnovovat; mapa bez grafiky (WebGL ztracené) se sama obnoví i s trasou.   node testy/pozadi.js
const { start } = require("./spolecne");
start(async ({ p, check, OUT, typ }) => {
  await typ("#stops .stop:last-child input", "Jihlava"); await p.waitForTimeout(1500); await p.keyboard.press("Enter");
  await p.waitForSelector("#out .summary", { timeout: 60000 }); await p.waitForTimeout(2000);
  const vis = async (v) => p.evaluate(v => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange")); }, v);
  await p.evaluate(() => { window.__znacka = 1; });
  await vis("hidden"); await p.waitForTimeout(500); await vis("visible"); await p.waitForTimeout(5000);
  check("zdravá mapa: po návratu se stránka neobnovuje", await p.evaluate(() => window.__znacka === 1));
  console.log("Telefon mapě sebere grafiku");
  await vis("hidden");
  await p.evaluate(() => { const gl = window.__t.map.painter.context.gl; gl.getExtension("WEBGL_lose_context").loseContext(); });
  await p.waitForTimeout(800);
  await vis("visible");
  await p.waitForFunction(() => window.__znacka !== 1, null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(500);
  check("stránka se sama obnovila", await p.evaluate(() => window.__znacka !== 1).catch(() => true));
  await p.waitForFunction(() => window.__t && window.__t.state.plan, null, { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(3000);
  const r = await p.evaluate(() => ({ plan: !!window.__t.state.plan, cil: document.getElementById("stop-1").value, lost: window.__t.map.painter.context.gl.isContextLost() }));
  check("trasa zůstala", r.plan && /Jihlava/.test(r.cil), JSON.stringify(r));
  check("mapa zase kreslí", !r.lost && await p.evaluate(() => new Promise(res => { let ok = false; window.__t.map.once("render", () => ok = true); window.__t.map.triggerRepaint(); setTimeout(() => res(ok), 1500); })));
  console.log("Totéž za jízdy");
  await p.evaluate(() => { window.__znacka = 2; sessionStorage.removeItem("navigace-obnoveno"); });
  await p.getByRole("button", { name: "Jízda nanečisto" }).click(); await p.waitForTimeout(2000);
  await p.evaluate(() => { window.__t.nav().sim = false; }); // jako ostrá jízda
  await vis("hidden");
  await p.evaluate(() => { window.__t.map.painter.context.gl.getExtension("WEBGL_lose_context").loseContext(); });
  await p.waitForTimeout(800); await vis("visible");
  await p.waitForFunction(() => window.__znacka !== 2, null, { timeout: 40000 }).catch(() => {});
  await p.waitForFunction(() => window.__t && window.__t.nav().active, null, { timeout: 60000 }).catch(() => {});
  check("za jízdy: po obnovení navigace jede dál", await p.evaluate(() => window.__znacka !== 2 && window.__t.nav().active).catch(() => false));
  await p.screenshot({ path: OUT + "/pozadi.png" });
}, { falesna: true });

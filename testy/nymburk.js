// Pelhřimov → Nymburk: žádná nabízená trasa nesmí vést přes Prahu (skutečný server s trasami).   node testy/nymburk.js
const { start } = require("./spolecne");
start(async ({ p, check, OUT, typ }) => {
  let surove = null;
  p.on("response", async r => { if (/valhalla.*\/route/.test(r.url()) && !surove) { try { const j = await r.json(); surove = [j.trip].concat((j.alternates || []).map(x => x.trip)).map(t => Math.round(t.summary.length) + " km/" + Math.round(t.summary.time / 60) + " min"); } catch (e) {} } });
  await typ("#stops .stop:last-child input", "Nymburk"); await p.waitForTimeout(1800); await p.keyboard.press("Enter");
  await p.waitForSelector("#out .summary", { timeout: 90000 }); await p.waitForTimeout(3000);
  const r = await p.evaluate(() => {
    const leg = window.__t.state.legs[0];
    return leg.trips.map(t => ({ km: Math.round(t.summary.length), min: Math.round(t.summary.time / 60),
      praha: t.pts.some(q => q[0] > 49.97 && q[0] < 50.16 && q[1] > 14.3 && q[1] < 14.62) }));
  });
  console.log("   server našel:", (surove || []).join(", "), "| navigace nabízí:", JSON.stringify(r));
  check("žádná nabízená trasa nevede přes Prahu", r.every(t => !t.praha));
  await p.screenshot({ path: OUT + "/nymburk.png" });
});

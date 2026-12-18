// Výšky podjezdů z evidence ŘSD (náš server): podjezd 10-069 u Tanvaldu má 3,6 m, OpenStreetMap jen značku 4 m.
// Skutečný Valhalla, jedna trasa Tanvald → Harrachov.   node testy/rsd.js
const { start } = require("./spolecne");
start(async ({ p, check, OUT, typ }) => {
  await p.click("#veh-chip"); await p.waitForTimeout(500);
  await p.selectOption("#profile", "van"); await p.click("#pedit"); await p.fill("#h", "3.7"); await p.dispatchEvent("#h", "change");
  await p.fill("#pname", "Test 3,7"); await p.click("#psave"); await p.waitForTimeout(500); await p.click("#menu-close");
  const cil = "#stops .stop:last-child input";
  await typ(cil, "Harrachov"); await p.waitForTimeout(1800); await p.keyboard.press("Enter");
  await p.waitForSelector("#out .summary", { timeout: 90000 }).catch(() => {});
  await p.waitForFunction(() => { const pl = window.__t.state.plan; return pl && pl.hz; }, null, { timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(4000);
  const r = await p.evaluate(() => {
    const pl = window.__t.state.plan, hz = (pl && pl.hz) || [];
    const u = hz.filter(x => Math.abs(x.pos[0] - 50.7394) < 0.001 && Math.abs(x.pos[1] - 15.3083) < 0.0015);
    return { u: u.map(x => x.kind + " " + x.h), avoid: (window.__t.avoid() || []).length, hz: hz.length, text: (document.getElementById("out").innerText || "").slice(0, 400) };
  });
  console.log("  ", JSON.stringify(r));
  check("podjezd 3,6 m se pozná (nebo se mu trasa vyhne)", r.u.some(x => / 3\.6$/.test(x)) || r.avoid > 0, r.u.join(", "));
  await p.screenshot({ path: OUT + "/rsd.png" });
}, { geo: { latitude: 50.7366, longitude: 15.2986, accuracy: 10 } });

// Z centra (Pelhřimov, Masarykovo nám.) k nemocnici: vyjet hned na hlavní I/34 a odbočit až na křižovatce pod nemocnicí,
// ne uličkami přes Václava Petrů (uživatel 18. 12. 2026). Skutečná Valhalla. node testy/centrum.js
const { start } = require("./spolecne");
start(async ({ p, check, typ }) => {
  await typ("#stops .stop:last-child input", "Nemocnice Pelhřimov"); await p.waitForTimeout(2000); await p.keyboard.press("Enter");
  await p.waitForSelector("#out .summary", { timeout: 90000 }); await p.waitForTimeout(2000);
  const m = await p.evaluate(() => window.__t.state.plan.mans.map(x => x.instruction).join(" / "));
  check("jede po hlavní I/34 (Průběžná)", /Průběžná\/34/.test(m), m);
  check("nezkracuje si to uličkou Václava Petrů", !/Václava Petrů/.test(m), m);
}, { geo: { latitude: 49.4308, longitude: 15.2230, accuracy: 10 } });

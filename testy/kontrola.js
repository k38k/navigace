// Celková kontrola navigace (telefon 390×844, Pelhřimov):  node testy/kontrola.js
// hledání (obce, adresy, firmy, pobočky), trasa, vozidlo po reloadu, menu, Zpět, jízda nanečisto až do cíle, počítač.
const { start } = require("./spolecne");
start(async ({ p, check, OUT, sugg, typ }) => {
  console.log("1) Start a hledání");
  check("start se vyplní podle polohy", /Moje poloha · .+/.test(await p.inputValue("#stop-0")), await p.inputValue("#stop-0"));
  const cil = "#stops .stop:last-child input";
  const zkus = async (q, re, popis) => { await typ(cil, q); await p.waitForTimeout(1800); const s = await sugg(); check(popis, s.some(x => re.test(x)), s.slice(0, 3).join(" | ")); return s; };
  let s = await zkus("Ji", /^Jihlava/, "„Ji“ → Jihlava");
  s = await zkus("Jič", /^Jičín/, "„Jič“ → Jičín"); check("Jičín první", /^Jičín/.test(s[0] || ""));
  s = await zkus("Palackého 61 Pelhřimov", /^Palackého 61/, "adresa s číslem");
  s = await zkus("Kaufland", /Kaufland/, "firma (Kaufland)");
  s = await zkus("izomat jihlava", /Pobočka · Znojemská 4959\/119, Jihlava/, "pobočka firmy (Izomat Jihlava)");
  s = await zkus("modus česká lípa", /Pobočka · .*Česká Lípa/, "pobočka firmy (Modus Česká Lípa)");
  await p.screenshot({ path: OUT + "/k-pobocka.png" });
  await typ(cil, "Jihlava"); await p.waitForTimeout(1800); await p.keyboard.press("Enter");
  await p.waitForSelector("#out .summary", { timeout: 90000 }).catch(() => {}); await p.waitForTimeout(2000);
  const sum = await p.locator("#out .summary").innerText().catch(() => "");
  check("Enter vybere Jihlavu a spočítá trasu", /min/.test(sum), sum.split("\n")[0]);

  console.log("2) Vozidlo a menu");
  await p.click("#veh-chip"); await p.waitForTimeout(500);
  check("vozidlo se otevře v menu", await p.locator("#menu").isVisible() && await p.locator("#h").isVisible());
  await p.selectOption("#profile", "van"); await p.click("#pedit"); await p.fill("#h", "3.1"); await p.dispatchEvent("#h", "change"); await p.waitForTimeout(300);
  await p.fill("#w", "2.2"); await p.dispatchEvent("#w", "change"); await p.waitForTimeout(300);
  p.once("dialog", d => d.accept()); // „Uložit změny vozidla?“ → Ano
  await p.click("#menu-close"); await p.waitForTimeout(800); await p.reload(); await p.waitForTimeout(4000);
  const dims = await p.evaluate(() => [document.getElementById("profile").selectedOptions[0].text, document.getElementById("h").value, document.getElementById("w").value].join(" / "));
  check("rozměry zůstanou po zavření", dims === "Moje dodávka / 3.1 / 2.2", dims);
  check("cíl zůstane po zavření", /Jihlava/.test(await p.inputValue(cil)), await p.inputValue(cil));

  console.log("3) Tlačítko Zpět");
  await p.click("#help-btn"); await p.waitForTimeout(300);
  await p.goBack({ waitUntil: "commit" }).catch(() => {}); await p.waitForTimeout(600);
  check("Zpět zavře nápovědu", p.url().startsWith("file:") && await p.locator("#help").isHidden());
  await p.click("#menu-open"); await p.waitForTimeout(300);
  await p.goBack({ waitUntil: "commit" }).catch(() => {}); await p.waitForTimeout(600);
  check("Zpět zavře menu", p.url().startsWith("file:") && await p.locator("#menu").isHidden());

  console.log("4) Jízda nanečisto");
  await p.waitForSelector("#out .summary", { timeout: 90000 }).catch(() => {});
  await p.getByRole("button", { name: "Jízda nanečisto" }).click(); await p.waitForTimeout(3000);
  check("navigace běží", await p.evaluate(() => window.__t.nav().active));
  await p.goBack({ waitUntil: "commit" }).catch(() => {}); await p.waitForTimeout(800);
  check("Zpět za jízdy navigaci nezavře", p.url().startsWith("file:") && await p.evaluate(() => window.__t.nav().active));
  await p.screenshot({ path: OUT + "/k-jizda.png" });
  await p.evaluate(() => { const n = window.__t.nav(); n.simX = 40; });
  await p.waitForFunction(() => window.__t.nav().arrived || /cíli/i.test(document.getElementById("toast").innerText), null, { timeout: 150000 }).catch(() => {});
  check("dojede do cíle", await p.evaluate(() => window.__t.nav().arrived || /cíli/i.test(document.getElementById("toast").innerText)));
  await p.click("#stop-nav").catch(() => {}); await p.waitForTimeout(800);
  check("Ukončit vrátí plánování", await p.locator("#panel").isVisible());
});

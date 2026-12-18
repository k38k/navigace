// „Je nová verze – Aktualizovat“: stránka z webového serveru, index.html s jiným číslem verze.  node testy/aktualizace.js
const { chromium } = require("/home/k38k/server/video/node_modules/playwright-core");
const R = "/home/k38k/.local/chromium/root";
(async () => {
  let ok = 0, bad = 0; const check = (n, c, i) => { c ? ok++ : bad++; console.log((c ? "  OK  " : "  CHYBA  ") + n + (i ? "  (" + i + ")" : "")); };
  const b = await chromium.launch({ executablePath: R + "/usr/lib/chromium/chromium", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"], env: { ...process.env, LD_LIBRARY_PATH: [R + "/usr/lib/aarch64-linux-gnu/pulseaudio", R + "/usr/lib/aarch64-linux-gnu", R + "/lib/aarch64-linux-gnu", R + "/usr/lib/chromium", R + "/usr/lib/aarch64-linux-gnu/nss"].join(":"), FONTCONFIG_PATH: R + "/etc/fonts" } });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
  const soubor = process.env.NAVI || "index.html";
  let nova = false;
  await ctx.route(/\/navigace\/index\.html$/, async r => { if (!nova) return r.continue(); let t = require("fs").readFileSync("/home/k38k/server/navigace/" + soubor, "utf8"); t = t.replace(/var VERZE = "[^"]+"/, 'var VERZE = "9999-test"'); r.fulfill({ status: 200, contentType: "text/html", body: t }); });
  const p = await ctx.newPage();
  await p.goto("http://127.0.0.1/navigace/" + soubor); await p.waitForTimeout(6000);
  check("stejná verze: žádná výzva", await p.locator("#upd").isHidden());
  const ver = await p.evaluate(() => document.getElementById("menu-ver").textContent);
  check("v Menu je číslo verze", /Verze navigace \d/.test(ver), ver);
  nova = true;
  await p.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange")); });
  await p.waitForTimeout(4000);
  check("nová verze na serveru: ukáže „Je nová verze“", await p.locator("#upd").isVisible());
  await p.screenshot({ path: "/home/k38k/server/snimky/kontrola/aktualizace.png" });
  await p.click("#upd-no"); await p.waitForTimeout(300);
  check("✕ výzvu schová", await p.locator("#upd").isHidden());
  console.log(`\nVÝSLEDEK: ${ok} v pořádku, ${bad} chyb`); await b.close(); process.exitCode = bad ? 1 : 0;
})();

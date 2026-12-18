// Společný začátek testů navigace: Chromium ze serveru, telefon 390×844, poloha Pelhřimov.
// Použití: const { start } = require("./spolecne"); start(async ({ p, check, OUT }) => { ... });
const { chromium } = require("/home/k38k/server/video/node_modules/playwright-core");
const R = "/home/k38k/.local/chromium/root";
const APP = "file:///home/k38k/server/navigace/" + (process.env.NAVI || "index.html"), OUT = "/home/k38k/server/snimky/kontrola";
require("fs").mkdirSync(OUT, { recursive: true });
exports.APP = APP;
exports.start = async (fn, opt = {}) => {
  let ok = 0, bad = 0;
  const check = (name, cond, info) => { if (cond) { ok++; console.log("  OK  " + name + (info ? "  (" + info + ")" : "")); } else { bad++; console.log("  CHYBA  " + name + (info ? "  (" + info + ")" : "")); } };
  const b = await chromium.launch({ executablePath: R + "/usr/lib/chromium/chromium", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
    env: { ...process.env, LD_LIBRARY_PATH: [R + "/usr/lib/aarch64-linux-gnu/pulseaudio", R + "/usr/lib/aarch64-linux-gnu", R + "/lib/aarch64-linux-gnu", R + "/usr/lib/chromium", R + "/usr/lib/aarch64-linux-gnu/nss"].join(":"), FONTCONFIG_PATH: R + "/etc/fonts" } });
  const ctx = await b.newContext({ viewport: opt.viewport || { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: !opt.viewport, hasTouch: !opt.viewport, locale: "cs-CZ", timezoneId: "Europe/Prague",
    geolocation: opt.geo || { latitude: 49.4314, longitude: 15.2234, accuracy: 10 }, permissions: ["geolocation"] });
  await ctx.route(/overpass|maps\.mail\.ru|kumi\.systems|private\.coffee/, r => r.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: '{"elements":[]}' }));
  if (opt.init) await ctx.addInitScript(opt.init);
  if (opt.falesna) await ctx.route(/valhalla[12]?\.openstreetmap\.de/, require("./falesna-valhalla").falesnaValhalla); // bez veřejného serveru s trasami
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
  p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::|CORS|overpass|nominatim|photon/i.test(m.text())) errs.push("konzole: " + m.text().slice(0, 160)); });
  const sugg = async () => (await p.locator(".suggest:not([hidden]) li").allInnerTexts()).map(x => x.replace(/\n/g, " – "));
  const typ = async (sel, text) => { const i = p.locator(sel); await i.click(); await i.fill(""); await i.pressSequentially(text, { delay: 60 }); };
  await p.goto(APP);
  await p.waitForFunction(() => /·/.test((document.getElementById("stop-0") || {}).value || ""), null, { timeout: 20000 }).catch(() => {});
  try { await fn({ p, ctx, check, OUT, sugg, typ, errs }); } catch (e) { bad++; console.log("  CHYBA  test spadl: " + e.message.split("\n")[0]); }
  check("žádné chyby na stránce", errs.length === 0, errs.join("; "));
  console.log(`\nVÝSLEDEK: ${ok} v pořádku, ${bad} chyb`); await b.close(); process.exitCode = bad ? 1 : 0;
};

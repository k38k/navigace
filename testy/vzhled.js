// Kontrola vzhledu nového uspořádání: překrývání tlačítek/polí a vyčnívání z obrazovky na všech obrazovkách (telefon, na šířku, tablet, PC).
// node testy/vzhled.js
const { start } = require("./spolecne");
const SIZES = [[390, 844], [844, 390], [800, 1280], [1366, 768]];
(async () => {
  for (const [w, h] of SIZES) {
    console.log(`== ${w}×${h}`);
    await start(async ({ p, check, OUT, typ }) => {
      const zkontroluj = async (kdy, koren) => {
        const r = await p.evaluate((koren) => {
          const root = document.querySelector(koren);
          const vis = el => { if (el.closest("[hidden]")) return false; const s = getComputedStyle(el); if (s.display === "none" || s.visibility === "hidden") return false; for (let e = el; e; e = e.parentElement) { if (getComputedStyle(e).display === "none") return false; if (e.tagName === "DETAILS" && !e.open && !el.closest("summary") && e !== el && !e.querySelector(":scope > summary").contains(el)) return false; } const b = el.getBoundingClientRect(); return b.width > 2 && b.height > 2; };
          const els = [...root.querySelectorAll("button, input:not([type=radio]):not([type=checkbox]), select, a, .tile, label, summary")].filter(vis).filter(e => !e.closest(".suggest"));
          const top = els.filter(e => !els.some(o => o !== e && o.contains(e)));
          const B = top.map(e => ({ e, b: e.getBoundingClientRect(), n: (e.id ? "#" + e.id : e.tagName.toLowerCase() + (e.className ? "." + String(e.className).split(" ")[0] : "")) + " „" + (e.innerText || e.value || e.placeholder || "").trim().slice(0, 18) + "“" }));
          const over = [], out = [];
          const cl = root.getBoundingClientRect();
          for (let i = 0; i < B.length; i++) {
            const a = B[i].b;
            if (a.left < Math.max(0, cl.left) - 1 || a.right > Math.min(innerWidth, cl.right) + 1) out.push(B[i].n + " " + Math.round(a.left) + "–" + Math.round(a.right));
            for (let j = i + 1; j < B.length; j++) {
              const c = B[j].b, x = Math.min(a.right, c.right) - Math.max(a.left, c.left), y = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
              const mic = (B[i].e.closest(".field") && B[i].e.closest(".field") === B[j].e.closest(".field")); // mikrofon je schválně v poli
              if (x > 2 && y > 2 && !mic) over.push(B[i].n + " × " + B[j].n);
            }
          }
          // vodorovné posouvání = něco je širší než okno
          const sc = [...root.querySelectorAll("*")].filter(e => vis(e) && e.scrollWidth > e.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(e).overflowX)).map(e => e.id || e.className);
          const pod = [...root.querySelectorAll(".field.has-mic input")].filter(vis).filter(i => parseFloat(getComputedStyle(i).paddingRight) < 44).map(i => i.id);
          over.push(...pod.map(x => x + ": text by šel pod mikrofon"));
          return { n: B.length, over, out, sc };
        }, koren);
        check(`${kdy}: nic se nepřekrývá (${r.n} prvků)`, r.over.length === 0, r.over.slice(0, 5).join("; "));
        check(`${kdy}: nic nevyčnívá`, r.out.length === 0 && r.sc.length === 0, r.out.slice(0, 5).concat(r.sc).join("; "));
      };
      const full = async () => p.evaluate(() => { document.getElementById("panel").classList.remove("short", "min"); });
      await full(); await zkontroluj("začátek (Kam jedeš?)", "#panel");
      await p.screenshot({ path: OUT + `/vzhled-0-${w}x${h}.png` });
      await typ("#stops .stop:last-child input", "Jihlava"); await p.waitForTimeout(1500); await p.keyboard.press("Enter");
      await p.waitForSelector("#out .summary", { timeout: 60000 }); await p.waitForTimeout(3000);
      await p.evaluate(() => { document.getElementById("c-jak").open = true; document.querySelectorAll("#out2 details").forEach(d => d.open = true); });
      await full(); await p.waitForTimeout(400); await zkontroluj("trasa (vše rozbalené)", "#panel");
      await p.screenshot({ path: OUT + `/vzhled-1-${w}x${h}.png` });
      await p.click("#menu-open"); await p.waitForTimeout(400);
      await zkontroluj("menu – dlaždice", "#menu");
      for (const sec of ["veh-box", "voice-box", "sound-box", "look-box"]) {
        await p.click(`#menu-home .tile[data-sec=${sec}]`); await p.waitForTimeout(400);
        await p.evaluate(s => document.querySelectorAll("#" + s + " details").forEach(d => d.open = true), sec); await p.waitForTimeout(200);
        await zkontroluj("menu – " + sec, "#menu");
        await p.screenshot({ path: OUT + `/vzhled-m-${sec}-${w}x${h}.png`, fullPage: false });
        await p.click("#menu-back"); await p.waitForTimeout(300);
      }
      await p.click("#tile-help"); await p.waitForTimeout(400);
      check("dlaždice Nápověda otevře nápovědu", await p.locator("#help").isVisible());
      await zkontroluj("nápověda", "#help");
    }, { falesna: true, viewport: w > 420 ? { width: w, height: h } : undefined });
  }
})();

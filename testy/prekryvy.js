// Překrývání tlačítek a cedulí za jízdy (telefon na výšku / na šířku, tablet, PC).  node testy/prekryvy.js
const { start } = require("./spolecne");
const SIZES = [[390, 844], [844, 390], [800, 1280], [1366, 768]];
(async () => {
  for (const [w, h] of SIZES) {
    console.log(`== ${w}×${h}`);
    await start(async ({ p, check, OUT, typ }) => {
      const cil = "#stops .stop:last-child input";
      await typ(cil, "Jihlava"); await p.waitForTimeout(1500); await p.keyboard.press("Enter");
      await p.waitForSelector("#out .summary", { timeout: 60000 }); await p.waitForTimeout(1500);
      const zkontroluj = async (kdy) => {
        const r = await p.evaluate(() => {
          const vis = el => { const s = getComputedStyle(el); if (s.display === "none" || s.visibility === "hidden" || +s.opacity === 0 || el.closest("[hidden]")) return false; const b = el.getBoundingClientRect(); return b.width > 4 && b.height > 4 && b.bottom > 0 && b.right > 0 && b.top < innerHeight && b.left < innerWidth; };
          // ovládací prvky nad mapou: pevně umístěné prvky a tlačítka v nich (mimo otevřený panel)
          const els = [...document.querySelectorAll("body *")].filter(el => { const s = getComputedStyle(el); return (s.position === "fixed" || s.position === "absolute") && vis(el) && !el.closest(".maplibregl-map") && el.id && el.id !== "toast"; }); // toast = krátká zpráva, smí být navrch
          const top = els.filter(el => !els.some(o => o !== el && o.contains(el)));
          const box = top.map(el => ({ id: el.id, b: el.getBoundingClientRect() }));
          const out = [], off = [];
          for (let i = 0; i < box.length; i++) {
            const a = box[i].b;
            if (a.left < -1 || a.top < -1 || a.right > innerWidth + 1 || a.bottom > innerHeight + 1) off.push(box[i].id);
            for (let j = i + 1; j < box.length; j++) {
              const c = box[j].b, x = Math.min(a.right, c.right) - Math.max(a.left, c.left), y = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
              const okno = /^(as-panel|tr-ask)$/, podnim = /^(banner|navside)$/; // okno smí zakrýt horní pruh a boční údaje
              if ((okno.test(box[i].id) && podnim.test(box[j].id)) || (okno.test(box[j].id) && podnim.test(box[i].id))) continue;
              if (x > 2 && y > 2) out.push(box[i].id + " × " + box[j].id + " (" + Math.round(x) + "×" + Math.round(y) + ")");
            }
          }
          return { ids: box.map(x => x.id), out, off };
        });
        console.log("   " + kdy + ": " + r.ids.join(", "));
        check(kdy + ": nic se nepřekrývá", r.out.length === 0, r.out.join("; "));
        check(kdy + ": nic neleze mimo obrazovku", r.off.length === 0, r.off.join(", "));
      };
      await zkontroluj("plánování");
      await p.getByRole("button", { name: "Jízda nanečisto" }).click(); await p.waitForTimeout(4000);
      await zkontroluj("jízda");
      await p.screenshot({ path: OUT + `/prekryv-${w}x${h}.png` });
      await p.click("#as-btn").catch(() => {}); await p.waitForTimeout(3000);
      await zkontroluj("jízda + AS24");
      await p.screenshot({ path: OUT + `/prekryv-as24-${w}x${h}.png` });
    }, { falesna: true, viewport: w > 420 ? { width: w, height: h } : undefined });
  }
})();

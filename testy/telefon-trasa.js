const { chromium } = require(process.argv[2] + '/node_modules/playwright-core');
const R = '/home/k38k/.local/chromium/root', out = process.argv[3];
const env = Object.assign({}, process.env, { LD_LIBRARY_PATH: [R + '/usr/lib/aarch64-linux-gnu/pulseaudio', R + '/usr/lib/aarch64-linux-gnu', R + '/lib/aarch64-linux-gnu', R + '/usr/lib/chromium'].join(':'), FONTCONFIG_PATH: R + '/etc/fonts' });
(async () => {
  const b = await chromium.launch({ executablePath: R + '/usr/lib/chromium/chromium', env, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, geolocation: { latitude: 49.4314, longitude: 15.2234 }, permissions: ['geolocation'], locale: 'cs-CZ' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://k38k.pinas.cz/navigace/', { waitUntil: 'load' });
  await p.waitForTimeout(4000);
  const last = p.locator('#stops input').last();
  await last.fill('Jihlava'); await p.waitForTimeout(2500);
  await p.keyboard.press('Enter');
  await p.waitForSelector('#out .summary', { timeout: 60000 });
  await p.waitForTimeout(4000);
  await p.screenshot({ path: out + '/1-trasa.png' });
  const info = await p.evaluate(() => {
    const s = [...document.querySelectorAll('#out > details > summary, #panel .collapsible > details > summary')].map(x => x.textContent.trim());
    return s;
  });
  console.log('Sekce v panelu:', JSON.stringify(info));
  await p.evaluate(() => { const sc = document.querySelector('#panel .scroll'); document.getElementById('panel').classList.remove('short'); sc.scrollTop = sc.scrollHeight; });
  await p.waitForTimeout(800);
  await p.screenshot({ path: out + '/2-dole.png' });
  console.log('Chyby na stránce:', errs.length ? errs : 'žádné');
  await b.close();
})().catch(e => { console.error('CHYBA', e.message); process.exit(1); });

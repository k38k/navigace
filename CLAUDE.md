# Poznámky pro Clauda – navigace

Uživatel: Olda. Piš česky, tykej, oslovuj „Oldo“. Není programátor: vysvětluj jednoduše, bez technických výrazů, a výsledky ukazuj (screenshoty).
Přehled pro uživatele je v `README.md`. Po každé úpravě do něj doplň funkci a řádek do „Historie úprav“.

## Nasazení
- Celá aplikace je jeden soubor `index.html` (HTML + CSS + JS, bez build kroku) + `sw.js` (paměť mapy: kousky mapy, písma a MapLibre z paměti, styl a stránka nejdřív z internetu; trasy, adresy, doprava a Overpass se neukládají). Registrace jen na https / localhost.
- Od 4. 12. 2026 běží **jen na serveru uživatele**: složka `~/server/navigace` (Raspberry Pi, kontejner k38k), web **https://k38k.pinas.cz/navigace/** (na `/` je úvodní stránka s dlaždicemi ze `~/server/web/index.html`; Caddy na portu 80 – `handle_path /navigace/*`, `~/.config/caddy/Caddyfile`, služba `systemctl --user … caddy`; https dělá Cloudflare Tunnel).
- V aplikaci používej jen relativní cesty (`sw.js`, `icon-192.png`, `./`), protože běží v podsložce.
- **GitHub (k38k/navigace) je jen záloha** (od 4. 12. 2026): web se z něj nestahuje a nic se tam ručně nepushuje. Zálohu dělá jednou denně ve 3:17 `~/.local/bin/zaloha-github` (user timer `zaloha-github.timer`, klíč `~/.ssh/navigace_zaloha` jako deploy key, remote `zaloha` přes ssh host `github-zaloha`): tahle složka → větev `main`, úvodní stránka `~/server/web` → větev `uvodni-stranka`. Úpravy dělej přímo v `~/server/navigace` a commitni; projeví se hned (stačí obnovit stránku).
- Commity česky.

## Struktura `index.html`
- Heslo bylo 1. 12. 2026 na přání uživatele zrušeno (stránku sdílí s kamarády); `startApp()` se volá rovnou na konci skriptu.
- `startApp()` obsahuje sekce označené komentáři `// ---------- … ----------`:
  ikony manévrů, třídy silnic, formáty, geometrie, den / noc, mapa, zastávky, ťuknutí do mapy, hledání adres, vozidla, možnosti trasy, hlas, výpočet trasy, výšky mostů a podjezdů, dopravní informace (TomTom Traffic), vykreslení, navigace.
- Stav: `state = { stops, legs, plan, showAlts, exclude }`; `state.plan` má `pts` ([lat, lon]), `cum` (metry od startu), `mans` (manévry s `at`, `lanes`), `hz` (podjezdy/tonáž), `tr` (dopravní omezení), `trState`, `trAt`.
- Mapové vrstvy se zakládají v `setupLayers()` při každém `style.load` (přepnutí den/noc mění styl). `setStyle` volej vždy s `{ diff: false }`, jinak `style.load` nepřijde a trasa zmizí. Po `webglcontextrestored` se styl načítá znovu; když se kontext nevrátí do 3 s, ukáže se `#map-fix` (reload se stavem v `sessionStorage["navigace-obnova"]`). Data zdrojů nastavuj vždy přes `setSrc(id, data)`, ne `map.getSource().setData()`, jinak se po přepnutí stylu ztratí.

## Externí služby
| Služba | K čemu |
|---|---|
| `valhalla1.openstreetmap.de` | výpočet trasy (`/route`, `costing` vždy `auto` (s `height`/`width` u dodávky), `alternates: 3`, `exclude_polygons`), třídy silnic (`/trace_attributes`), jízdní pruhy (stejný dotaz s `format: "osrm"`, `intersections[0].lanes`) |
| `photon.komoot.io` | hledání adres a reverzní geokódování (timeout 4 s; po chybě `photonBad` = 3 min jen záloha) |
| `k38k.pinas.cz/hledani/` | **hlavní hledání adres a firem (9. 12. 2026)**: firmy od 3 písmen (`properties.druh = "firma"` → v seznamu 🏢), `ownSearch` limit 8; vlastní server `~/server/hledani` (README tam), data RÚIAN, `ownSearch` od 2 písmen, `geoReverse` → `/zpet`. Výsledky mají `label`/`detail`/`short` (`fmtPlace` je bere přímo). Photon se přidává jen jako doplněk (firmy, zahraničí, do 300 m od našich se zahodí) |
| `nominatim.openstreetmap.org` | ZÁLOHA za Photon (9. 12. 2026): `nomiSearch` jen po Enter/Hledat (pravidla Nominatimu zakazují našeptávání), `geoReverse`, max 1 dotaz/s (`nomiGet`), `nomiFeat` převádí na tvar Photonu |
| `tiles.openfreemap.org` | mapové styly `liberty` (den) a `dark` (noc) |
| `unpkg.com` | MapLibre GL 4.7.1 |
| Overpass (`overpass-api.de`, `maps.mail.ru`, `overpass.private.coffee`, `overpass.kumi.systems`) | výšky podjezdů, mosty, `maxweight`; bývají přetížené |
| `api.tomtom.com` | Traffic Incident Details v5 (`/traffic/services/5/incidentDetails`, bbox po ~35 km úsecích, `categoryFilter=1,6,7,8,9,14`). Klíč zadává uživatel v aplikaci (`localStorage["navigace-doprava"]`), **nikdy ho nedávej do kódu ani do repozitáře**. |

Síla omezení: `sevOf` (light/medium/heavy podle `magnitudeOfDelay` 1/2/3, closed, lane, accident, works), barvy v `SEV`; zavřené pruhy z popisů událostí (`blockedLanes`), počet pruhů silnice z `edge.lane_count` (jen dálnice/rychlostní, `lanesAt`).

TomTom Routing (traffic, cs-CZ, lanes) funguje s klíčem uživatele, ale neumí vynechat II./III. třídy → zatím nepoužito (rozhodnuto s uživatelem 1. 12. 2026). Uživatel nechce nic platit; bezplatný limit ~2 500 dotazů/den.

## Nastavená pravidla (uživatel je chtěl takhle)
- Doprava při jízdě: kontrola každé **3 min** (`180000` v `onFix`), **30 km** před omezením se objížďka spočítá nanečisto (`offerDetour` → `findRoute({ dry: true, exclude })`) a dialog ukáže rozdíl km a času proti zbytku trasy + zdržení (`timeLeft`); přijetí `acceptDetour` → `takeNewPlan`. opakování po **5 min** s aktuální vzdáleností (`nav.trAsked[id] = čas`). Navigace nikdy nepřepočítá trasu kvůli provozu sama.
- Jízda v protisměru (zpřísněno 9. 12. 2026 – uživatel měl planý poplach u rozdělení do pruhů; simulace ukázala příčinu: body ze stání/poskakování GPS): `wwAdd` bere jen body s přesností ≤ 20 m a rychlostí ≥ 3 m/s, zahodí skok (> 1,8× ujetá vzdálenost + 25 m) a bod proti GPS směru (> 70°), otočka (> 110°) nebo pauza > 12 s dráhu začne znovu. Poplach jen `a.avg ≤ 9 && b.avg ≥ 9 && b − a ≥ 6`, vždy 2 potvrzení (kromě bad ≥ 250 m) a nikdy když dráha leží do 5 m na naplánované trase a postupuje po ní dopředu (`wwRouteDist`). Každý zobrazený poplach se pošle `POST k38k.pinas.cz/hledani/protismer` → `~/server/hledani/protismer.jsonl` (dráha + a/b) – při stížnosti tam hledej. Simulace: scratchpad `ww/sim.js` (REV=1 obráceně = skutečný protisměr, JIT=8 stání). Původně: `wwTrail` (z `onFix`, jen GPS) sbírá body po 8 m; každých 5 s `wrongWayCheck` = `trace_attributes` posledních ~200 m s `ignore_oneways: true` (protisměr = `edge.forward` × `traversability` nesouhlasí, ≥ 60 m) a kontrola `ignore_oneways: false` (povolená cesta musí sedět o ≥ 4 m hůř, jinak planý poplach z GPS). Poplach `#wrongway` po 2 potvrzeních nebo ≥ 120 m; výjimka `contraflowNear` (TomTom hlášení protisměrný provoz / práce do 3 km) jen pro `motorway`/`trunk`.
- Rychlost za jízdy: `findRoute({ fast: true })` → `routeLeg(..., fast)` nečeká na pruhy (`refreshLanes` je doplní, volá se i v `takeNewPlan`) a na třídy silnic max 2,5 s. Ruční uzavírka počítá obě varianty hned při otevření `#blk` (`blockPrep`, `blkPrep`).
- Ruční uzavírka: `#block-btn` → dialog `#blk` → `blockAhead(500|2000)` přidá čtverce 80×80 m po 120 m do `state.exclude` (celkový obvod hlídá `trimExcl` ≤ 9,5 km), přepočet bez `heading` (jde se otočit), `#blk-undo` vrátí `nav.blockUndo.exclude`.
- Grafika pokynu: `manIcon` (kruhový objezd `roundaboutSvg` podle `m.rb` z `bearing_before`/`bearing_after`), `signHtml` (tabule z `m.sign`), barva zelená/modrá podle `isMotorwayMan` (`m.mw` = úsek před pokynem je `motorway`), předstih `leadDist` (2 km dálnice/sjezdy, 1 km > 47 km/h, jinak 400 m), pruh do hlasu `laneHint`.
- Pruhy bez textu (4. 12. 2026): `#b-sign` se neukazuje vůbec, popisek `.lc` zrušen; zvýrazněný pruh `span.on` = bílé pole se šipkou jen `vi` (`valid_indication`); `LANE_AHEAD` 300 m pro `lchg` (zúžení: krajní pravý pruh `end left`, rozšíření `new right`) a míjené sjezdy (jen s pruhem `!v`). Text pokynu u typů 17–25 zkracuje `shortText(m)` (banner i „Potom“; hlas beze změny).
- Dálnice: `plan.passes` (míjené sjezdy s pruhy z OSRM `intersections[k>0]`, `laneData` → `pass`) a `plan.lchg` (změny `lane_count`); `renderLanes(m, dist, along)` ukáže nejdřív pruhy pokynu v předstihu, jinak míjený sjezd do 2 km (`passCap`), jinak rozšíření/zúžení do 1,5 km.
- Náhled objížďky: zdroj `prev` (vrstvy `prev-casing`/`prev-line`, fialová čárkovaná), `showWhole(ptsList, backMs)`, `clearPreview()`; po přijetí se nová trasa ukáže 6 s, pak zpět do jízdy.
- Plánování: `fitRoute` zahrne i alternativy, na mobilu přidá `#panel.short` (44 %) a **před `fitBounds` vynuluje `map.setPadding`** (jinak se starý okraj z `panelPad` přičte a trasa se „nevejde“ → mapa zůstane přiblížená).
- Popisky: `labelFg` (noc bílá, den černá, halo opačně); popisky podkladové mapy ×1,25 přes `scaleSize`.
- Podjezdy: Overpass bere i `maxwidth`/`maxwidth:physical` (< 3,6 m) → `it.wd` (k mostu do 60 m, jinak `kind: "width"`); třída `hzClass` = horší z `hClass` (výška) a `wClass` (šířka, `vehWidth`). `#hz-big` (velká značka `limitSign`/`hzSigns`, verdikt `hzVerdict`) se ukáže `max(300 m, v·15 s)` před místem.
- Uživatel nechce na mapě obtažený (halo) text: omezení jen jako „!“ (vrstva `tr-text` zrušena), popisky objížďky jsou HTML štítky `.ptag` (`prevTags`, maže `clearPreview`). Kritické místo (`hzVerdict().cls === "low"`) → `#hz-big.low` červené přes celou šířku, `head` „NEPODJEDEŠ!“, už `max(800 m, v·30 s)` předem, vibrace.
- Nízký most / úzké místo / slabý most na trase: `avoidLow(plan)` (po `checkHazards`) přidá do `lowAvoid` bod 15 m před místem se směrem jízdy (`ptAt`) a trasa se přepočítá (`findRoute()` / za jízdy `reroute`); `routeLeg` posílá `exclude_locations` přes `avoidFor(costing())` (jen pro vozidla, která se nevejdou; heading ± 45°, aby se nevynechala silnice nahoře na mostě). Za jízdy `#hzstop` (STŮJ přes celou obrazovku) `max(120 m, v·8 s)` před místem, jednou na místo (`nav.hsDone`). Pojistka `lowRuns`: nejvýš 3 automatické přepočty na jeden cíl, pak už jen varování. Vzdálenosti u mostů a uzavírek `fmtNear` (po 10 m).
- Uzavírka: `closer(t)` v `trafficAsk` – znovu dotaz po přiblížení na 10/3/1 km (`nav.trAskList[].d`); `#b-tr` červená cedulka do 5 km. Podjezdy za jízdy: při `hzState` error znovu každých 90 s.
- Test přesnosti a bezpečnosti: scratchpad `t210.js` (podvržený Overpass s mostem 2,6 m, TomTom uzavírka).
- Přesnost polohy: `onFix(p, v, acc, gpsHeading, age)` – stáří polohy `age` se přičte (`guideAt(along + speed·age)`), `predTick` (každých 250 ms, jen skutečná GPS) dopočítá polohu podle rychlosti z `nav.predBase` (max 5 s), `guideAt` nedovolí odpočtu skákat zpět o < 40 m. Rychlost > 70 m/s = skok GPS (ignorovat), polohy s nepřesností > 150 m se ignorují. `snap(p, hd)` dává přirážku úsekům proti směru jízdy (+45) a skokům dozadu (+30) → zpáteční cesta po stejné silnici se nepřichytí špatně. Test `t220.js` (GPS 1×/s, 90 km/h: odchylka ≤ 10 m), `t221.js` (paměť mapy, offline, přes `python3 -m http.server 8765`).
- Příjem GPS (9. 12. 2026): `gpsStart()` (watchPosition bez `timeout`, při chybě jen kód 1 = zakázáno), `gpsWatchdog` každé 2 s: 8 s bez polohy → `gpsStart()` znovu, 12 s → toast „Slabý signál GPS“ (`nav.gpsLost`, po návratu „Signál GPS je zpátky“); `visibilitychange` → `gpsStart()`. `predTick` odhaduje polohu max. 5 s. Test: scratchpad `gps.js` (podvržené `watchPosition` s `__ticho`).
- Tlačítko Zpět (9. 12. 2026): `armBack` (pushState `{navZpet:1}`, znovu při ťuknutí, Chrome přeskakuje záznamy bez gesta), `popstate` → `closeTop()` (hzstop, wrongway, help, info, blk, tr-ask, inst, fokus pole, návrhy, nejvnitřnější `#panel details[open]`, přehled za jízdy); za jízdy jen toast; jinak zavření až 2× Zpět do 2,5 s.
- Vozidlo: `keepDims()` ukládá rozměry hned při změně (předvolba van → vlastní „Moje dodávka“). `navigator.storage.persist()`.
- Poslední trasa: `saveStops()` (v `autoRoute` a Nová trasa) → `navigace-body`, obnova při startu (≤ 3 dny, auto start znovu z GPS).
- Jízda nanečisto: `takeNewPlan` nuluje `simAlong`/`simIdx`; `simTick` rychlost min. 3 m/s a pokyn s nulovou délkou = 14 m/s (jinak se zasekla před cílem).
- Hlasové zadání (9. 12. 2026): `addMic(input, done)` v `setupSearch` (jen když existuje `SpeechRecognition`/`webkitSpeechRecognition`, `cs-CZ`, průběžný text do pole, tlačítko nebere fokus → nevyjede klávesnice). Po výsledku `voice = true` + událost `input`; v `show()` `voiceClear(q, items)` rozhodne o automatickém výběru (jediný návrh / přesná shoda obce bez dvojníka / ulice s číslem domu), jinak seznam, bez výsledků `searchNow()`. `micStop()` volá `closeTop` (Zpět). Test scratchpad `hlas.js` (podvržené rozpoznávání `__rekni`, `__chyba`).
- Celková kontrola: scratchpad `kontrola.js` (33 bodů: hledání, vozidlo po reloadu, Zpět, nastavení, zastávky, jízda, objížďka, cíl, počítač).
- Ťuknutí do mapy: `tapInfo` (vrstvy `tr-*`, `hz-*`, vlastnost `i` = index v `plan.tr`/`plan.hz`) → `#info` (`showTrInfo`/`showHzInfo`), funguje i za jízdy, za jízdy se zavře po 20 s.
- Dotaz na objížďku: `detour.ttl()` přepisuje vzdálenost v `#tr-ask-t` při každé poloze; nezodpovězená nabídka se po 4 km přepočítá (`offerDetour(items, true)`, `detour.token`); `trafficAsk` pozná už hlášené omezení i podle místa (`nav.trAskList`, ±2 km), protože TomTom mění `id`. Porovnání `detourCmp` (#tr-ask-c, jen čas + km, bez příjezdu); `#tr-ask` je kompaktní (9. 12. 2026: info max 2 řádky, na mobilu ~29 % výšky – uživatel nechce velké okno, test scratchpad `kolona.js`), popisky na mapě ve zdroji `prev` (body s `t`, `c`, `o`, vrstva `prev-label`).
- Za jízdy tlačítko `#overview` ukáže celou zbývající trasu (`follow=false`, `setPadding` na 0), `#recenter` vrací do jízdy.
- Ťuknutí na trasu ji jen vybere (tolerance 32 px dotyk / 18 px myš), start a cíl se nemění. Ťuknutí do mapy zadá jen chybějící bod.
- Start se vyplní z GPS (`useMyLocation(true)`), ručně zadaný start se nepřepisuje (`stops[0].auto`).
- Den/noc automaticky podle východu a západu slunce (`sunTimes`), přepínač Auto/Den/Noc.
- Náklaďáky a kamiony uživatel nechce (3. 12. 2026): předvolby jen `car` a `van`, vlastní vozidla mají `h`, `w`, `t` (hmotnost max 5 t, délka zrušena). Trasa vždy `auto`; rozměry pro podjezdy a tonáž z `costing().dims`. Zákazy pro nákladní auta se nehlídají, uživatel jako dodávka smí projet.
- Musí zůstat: vynechání II./III. tříd a nezpevněných cest, rozměry vozidla.

- Instalace jako aplikace (4. 12. 2026): `manifest.webmanifest`, ikony `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` (zelený čtverec s bílou šipkou, i maskable). `beforeinstallprompt` se zachytí už v `<head>` (`window.__instal`, událost `instal-ok`), lišta `#inst` (sekce „instalace jako aplikace“) nabídne „Nainstalovat“; na iPhonu jen návod Sdílet → Přidat na plochu. V nainstalované aplikaci a za jízdy se lišta neukazuje.
- Klid v panelu (4. 12. 2026): změna rozměru vozidla přepočítá trasu až 1,2 s po poslední změně (`dimT`); `editing()` = fokus v poli panelu → `fitRoute` nepřidá `#panel.short` a `focusin` ho sundá; `ResizeObserver` na `#out` posune `.scroll` o změnu výšky, když se píše do pole pod `#out` (`overflow-anchor: none`, ať se to nesčítá s prohlížečem).
- Nastavení (4. 12. 2026): `#veh-box`, `#sound-box`, `#look-box`, `#voice-box` jsou uvnitř `details#set-box` („⚙️ Nastavení“, pod `#out`). Kdo otvírá vnitřní sekci kódem, musí otevřít i `#set-box` (`veh-chip`, `openLook`).
- Nápověda: tlačítko `#help-btn` („?“ v `.head`) → `#help` (celá obrazovka, `details` sekce, `#help-close`); návody `#veh-help` (ve `#veh-box`) a `#tt-help` (ve `#look-box`). Při změně ovládání uprav i texty nápovědy.

## localStorage
`navigace-vozidla`, `navigace-jas` (ztmavení přes `#dim`), `navigace-trasa`, `navigace-hlas`, `navigace-vzhled`, `navigace-poloha`, `navigace-doprava` (TomTom klíč), `navigace-instalace` (kdy uživatel zavřel lištu instalace, znovu za 7 dní), `navigace-body` (poslední body trasy).

## Testování
- Prohlížeč na serveru (bez sudo): Chromium rozbalený z .deb balíčků do `~/.local/chromium/root` (spouštěč `~/.local/bin/chromium-local`). Playwright: `playwright-core` (nainstaluj do scratchpadu) + `executablePath` a `LD_LIBRARY_PATH` jako v `testy/telefon-trasa.js` (`node testy/telefon-trasa.js <složka s node_modules> <kam snímky>`: telefon 390×844, poloha Pelhřimov, cíl Jihlava). Snímky pro uživatele ukládej do `~/server/snimky/`.
- Playwright (předinstalovaný): otevři `file:///…/index.html`; na `file:` je k dispozici `window.__t = { state, map, startNav, stopNav, nav() }`.
  Polohu nastav přes `geolocation` + `permissions: ['geolocation']` v kontextu.
- Dopravu jde testovat podvrženou odpovědí (`page.route('https://api.tomtom.com/**')`) s incidentem z bodů `state.plan.pts`.
- Jízda nanečisto: `__t.startNav(true)`, posun přes `__t.nav().simAlong`.
- Z `file:` Overpass hází CORS chyby; to je jen kvůli testu z disku, na webu funguje.
- Před pushem: `node --check` na vytažený `<script>` a test v prohlížeči (mobil 390×844 i počítač 1280×800).

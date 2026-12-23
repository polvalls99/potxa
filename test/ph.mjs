// Captures d'estats concrets: pantalla estreta, calaix de la tele, regles, mirar, codi dolent, correccions.
import { createRequire } from 'node:module'; const { chromium } = createRequire(process.env.DEPS + '/')('playwright-core');
const S = process.env.OUT || '/tmp/s4/', U = 'http://localhost:8100/?broker=ws://localhost:8101,ws://localhost:8102', errs = [];
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const pg = async (w, h, m) => { const p = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m, deviceScaleFactor: m ? 2 : 1 })).newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(e.message)); p.on('console', c => c.type() === 'error' && errs.push(c.text())); return p; };
const tv = await pg(1920, 1080), ph = await pg(320, 568, true);
await ph.goto(U + '#ZZZZZ'); await ph.waitForSelector('text=No trobo la sala', { timeout: 12000 }); await ph.screenshot({ path: S + 'a.png' });
await tv.goto(U); await tv.click('text=Obre una sala'); await tv.waitForSelector('.lob'); const code = await tv.textContent('.sala strong');
await ph.click('text=Posa un altre codi'); await ph.fill('#cd', code.toLowerCase()); await ph.click('text="Entra"'); await ph.waitForSelector('text=Qui ets?'); await ph.fill('#nn', 'Pol'); await ph.click('text="Entra"'); await ph.waitForSelector('text=Jugadors'); await ph.screenshot({ path: S + 'b.png' });
for (const n of ['Laia', 'Avi']) { await ph.fill('.add input', n); await ph.click('text="Afegeix"'); await ph.waitForTimeout(150); }
await ph.click('.pl >> nth=1'); await ph.waitForTimeout(300); await ph.screenshot({ path: S + 'c.png' }); await ph.click('.ems button >> nth=8'); await ph.click('.over >> text="Fet"');
await ph.click('text=Regles i rondes'); await ph.waitForTimeout(300); await ph.screenshot({ path: S + 'd.png' }); await ph.click('.over >> text="Fet"');
await tv.click('.rl'); await tv.waitForTimeout(400); await tv.click('text="La meva"'); await tv.fill('textarea', '3 13 12 2'); await tv.press('textarea', 'Tab'); await tv.click('.over >> text="Doble" >> nth=1'); await tv.waitForTimeout(300); await tv.screenshot({ path: S + 'rules.png' }); await tv.click('.over >> text="Fet"');
await tv.screenshot({ path: S + 'lobby.png' }); await tv.click('text="Comença"'); await tv.keyboard.press('a'); await tv.waitForSelector('.drawer');
const bid = async v => { await tv.click(`.drawer .pad button:nth-child(${v + 1})`); await tv.waitForTimeout(250); };
await bid(1); await bid(2); await tv.waitForTimeout(200); await tv.screenshot({ path: S + 'drawer.png' }); await bid(1);
for (const i of [0, 1, 1]) { await tv.click(`.drawer .wl li:nth-child(${i + 1}) .add1`); await tv.waitForTimeout(80); }
await ph.waitForTimeout(300); await ph.screenshot({ path: S + 'e.png' });
const no = await tv.isVisible('.drawer .go'); await tv.click('.drawer .trump button:nth-child(2)'); await tv.waitForSelector('.drawer .go'); await tv.click('.drawer .go'); await tv.waitForTimeout(600); await tv.keyboard.press('Escape'); await tv.waitForTimeout(300);
await ph.waitForTimeout(4000); console.log('tancar sense trumfo quan compta doble:', no, 'punts', await ph.evaluate(() => Object.values(window.__potxa.room.G.totals)));
for (const v of [7, 4]) { const w = await ph.evaluate(() => { const r = window.__potxa.room, R = r.G.round; return R.next; }); await ph.evaluate(([p, v]) => window.__potxa.room.bid(p, v), [w, v]); } await tv.waitForTimeout(300);
const w = await ph.evaluate(() => window.__potxa.room.G.round.next); await ph.evaluate(p => window.__potxa.room.bid(p, 6), w); await ph.waitForTimeout(300);
await ph.evaluate(() => { const r = window.__potxa.room, o = r.G.round.turn; r.won(o[0], 6); r.won(o[1], 5); r.won(o[2], 1); }); await ph.waitForTimeout(500); await tv.screenshot({ path: S + 'many.png' }); await ph.screenshot({ path: S + 'f.png' });
await ph.click('.wl .cam >> nth=0'); await ph.waitForTimeout(1500); await ph.screenshot({ path: S + 'g.png' });
console.log(errs); await b.close();

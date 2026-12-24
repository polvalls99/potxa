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
await tv.click('.rl'); await tv.waitForTimeout(400); await tv.click('text="La meva"'); await tv.fill('textarea', '3 13 12 2'); await tv.press('textarea', 'Tab'); await tv.click('.over [aria-label="Més"] >> nth=0'); await tv.waitForTimeout(300); await tv.screenshot({ path: S + 'rules.png' }); await tv.click('.over >> text="Fet"');
await tv.screenshot({ path: S + 'lobby.png' }); await tv.click('text="Comença"'); await ph.waitForSelector('.pas');
// El mòbil d'en Pol porta en Pol i també la Laia i l'Avi, que no en tenen: tot seguit, sense triar ningú
for (const [q, v] of [['Quantes en fa Laia?', 1], ['Quantes en fa Avi?', 2], ['Quantes en fas?', 1]]) { await ph.waitForSelector('text=' + q); await ph.click(`.pad button:nth-child(${v + 1})`); await ph.waitForTimeout(120); }
await ph.click("text=Ja l'hem jugada"); await ph.waitForSelector('text=Quantes bases has fet?'); await ph.click('.pad button >> nth=0'); await ph.waitForSelector('text=Quantes bases ha fet Laia?'); await ph.click('.pad button >> nth=1');
await ph.waitForSelector("text=Laia l'ha clavada!"); await ph.click('.tally button >> nth=0'); await ph.click('.tally button >> nth=2'); await ph.waitForTimeout(150); await ph.screenshot({ path: S + 'f.png' }); await ph.click('text=Suma 15 punts');
await ph.waitForSelector("text=Avi l'ha clavada!"); await ph.fill('#kp', '99'); await ph.click('.pas .btn.xl'); await ph.waitForSelector('.toast.bad'); await ph.screenshot({ path: S + 'g.png' }); await ph.fill('#kp', '5'); await ph.click('text=Suma 5 punts'); await ph.waitForTimeout(500);
console.log('punts (clavar-la a 11):', await ph.evaluate(() => Object.values(window.__potxa.room.G.totals)), 'esperat -5,31,26');
await ph.click('.dock'); await ph.click('.fixable'); await ph.waitForTimeout(300); await ph.screenshot({ path: S + 'h.png' }); await ph.click('.over .shut');
// El calaix de la tele no s'obre mai sol: amb el llapis o la A
const t2 = await pg(1600, 900); await t2.goto(U); await t2.click('text=Obre una sala'); await t2.waitForSelector('.lob'); for (const n of ['A', 'B', 'C']) { await t2.fill('#tvn', n); await t2.press('#tvn', 'Enter'); await t2.waitForTimeout(120); } await t2.waitForTimeout(2600); await t2.click('text="Comença"'); await t2.waitForTimeout(3000); if (await t2.locator('.drawer').count()) throw new Error('el calaix no s\'ha d\'obrir sol'); await t2.keyboard.press('a'); await t2.waitForSelector('.drawer'); await t2.click('.drawer .pad button >> nth=1'); await t2.click('.drawer .pad button >> nth=1'); await t2.waitForTimeout(500); await t2.screenshot({ path: S + 'drawer.png' });
// Una sala nova surt amb les regles de l'última, també al mòbil que no les va canviar
for (const [n, p] of [['tele', tv], ['mòbil', ph]]) console.log('regles desades a', n, await p.evaluate(() => { const r = JSON.parse(localStorage['potxa.regles4']); return [r.hit, r.custom, r.deck, r.trump].join(' | '); }));
await tv.goto(U + '#'); await tv.reload(); await tv.click('text=Obre una sala'); await tv.waitForSelector('.lob'); console.log('sala nova:', await tv.evaluate(() => { const c = window.__potxa.room.cfg; return [c.hit, c.custom, c.deck].join(' | '); }));
console.log(errs); await b.close();

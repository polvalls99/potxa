import { createRequire } from 'node:module'; const { chromium } = createRequire(process.env.DEPS + '/')('playwright-core');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }).catch(() => chromium.launch({ executablePath: process.env.CH }));
const U = 'http://localhost:8100/?broker=ws://localhost:8101,ws://localhost:8102', S = process.env.OUT || '/tmp/shots/';
const tv = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage(), errs = [];
const watch = (p, n) => { p.on('pageerror', e => errs.push(n + ': ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push(n + ': ' + m.text())); }; watch(tv, 'tv');
await tv.goto(U); await tv.waitForTimeout(600); await tv.screenshot({ path: S + 'home.png' });
await tv.click('text=Obre una sala'); await tv.waitForSelector('.lob'); const code = await tv.textContent('.sala strong');
for (const n of ['Àvia', 'Pol', 'Mare', 'Pare', 'Tieta Rosa']) { await tv.fill('#tvn', n); await tv.press('#tvn', 'Enter'); await tv.waitForTimeout(150); }
const ph = await (await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage(); watch(ph, 'ph');
await ph.goto(U); await ph.waitForTimeout(500); await ph.screenshot({ path: S + 'p0.png' });
await ph.goto(U + '#' + code); await ph.waitForSelector('text=Qui ets?'); await ph.waitForTimeout(800); await ph.screenshot({ path: S + 'p1.png' });
await ph.click('.pick:has-text("Pol")'); await ph.waitForTimeout(500); await ph.screenshot({ path: S + 'p2.png' }); await tv.screenshot({ path: S + 't1.png' });
await tv.click('text=Comença'); await tv.waitForTimeout(900); await tv.screenshot({ path: S + 't2.png' }); await ph.screenshot({ path: S + 'p3.png' });
console.log(code, errs); await b.close();

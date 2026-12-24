// Qui apunta per a uns quants tria l'ordre, i pot corregir fins que es tanca la ronda. Qui només porta el seu, guiat.
import { createRequire } from 'node:module'; import assert from 'node:assert/strict';
const { chromium } = createRequire(process.env.DEPS + '/')('playwright-core'); const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const U = 'http://localhost:8100/?broker=ws://localhost:8101', c = Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRTUVWXY346789'[Math.random() * 28 | 0]).join(''), mob = { viewport: { width: 390, height: 655 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, errs = [], OUT = process.env.OUT;
const pg = async o => { const p = await (await b.newContext(o)).newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); return p; };
const T = await pg({ viewport: { width: 1280, height: 720 } }), A = await pg(mob), B = await pg(mob);
await T.goto(U + '#tv/' + c); await T.waitForSelector('.lob'); await T.evaluate(() => { const r = window.__potxa.room; for (const n of ['Pol', 'Irene', 'Nil', 'Laia']) r.addPlayer(n); r.store.set({ cfg: { ...r.cfg, shape: 'mida', custom: '4 4' } }); });
await A.goto(U + '#' + c); await A.click('text=Un sol mòbil per a tots'); await B.goto(U + '#' + c); await B.click('.pick:has-text("Laia")');
await T.evaluate(() => window.__potxa.room.start()); await A.waitForSelector('.rail');
const st = p => p.evaluate(() => { const { room } = window.__potxa, R = room.G.round, n = q => room.P[q].n, o = {}; for (const q of R.turn) o[n(q)] = [R.won[q], R.kp[q]]; return { o, r: R.r, phase: R.phase }; }), shot = async n => OUT && A.screenshot({ path: `${OUT}/nav-${n}.png` });
await A.evaluate(() => { const { room } = window.__potxa; const d = { Pol: 1, Irene: 1, Nil: 1, Laia: 0 }; for (let i = 0; i < 4; i++) { const p = room.G.round.next; room.bid(p, d[room.P[p].n]); } room.finish(); }); await A.waitForSelector('.nv');
assert.equal(await A.locator('.nv').count(), 3, 'els tres sense mòbil, i no la Laia'); assert.equal(await B.locator('.nv').count(), 0, 'la Laia, guiada');
const ves = async n => { await A.click(`.rail li:has-text("${n}") .nv`); await A.waitForTimeout(120); }, pad = v => A.click(`.pad button >> nth=${v}`), h1 = () => A.textContent('.pas h1');
await ves('Nil'); assert.match(await h1(), /ha fet Nil/); await shot('bases'); await pad(1); await A.waitForSelector('.tally'); assert.match(await h1(), /Nil l'ha clavada/);
await A.click('.tally button >> nth=1'); await A.click('.tally button >> nth=2'); await shot('mig'); // deixa'l a mitges
await ves('Irene'); assert.match(await h1(), /ha fet Irene/); await pad(1); await A.click('.tally button >> nth=0'); await A.click('.pas .pri'); await A.waitForTimeout(200); console.log('  ✓ ordre lliure');
await ves('Nil'); assert.equal(await A.inputValue('#kp'), '14'); await A.click('.pas .pri'); await A.waitForTimeout(200); console.log('  ✓ el recompte a mitges no es perd');
await ves('Irene'); assert.equal(await A.inputValue('#kp'), '11'); await shot('corregeix'); await A.click('.tally button >> nth=4'); await A.waitForTimeout(120); assert.match(await A.textContent('.pas .pri'), /Canvia-ho a 13/); await A.click('.pas .pri'); await A.waitForTimeout(200); let s = await st(A); assert.deepEqual([s.o.Irene, s.o.Nil], [[1, 13], [1, 14]]); console.log('  ✓ es corregeix');
await ves('Irene'); await A.click('text=/fet 1 base/'); await A.waitForTimeout(120); await pad(2); await A.waitForTimeout(200); s = await st(A); assert.deepEqual(s.o.Irene, [2, null]); assert.match(await h1(), /Pol/);
await ves('Irene'); assert.match(await h1(), /Irene n'ha fet 2/); await shot('fallada'); await A.click('text=Corregeix les bases'); await A.waitForTimeout(120); await pad(1); await A.waitForSelector('.tally'); await A.click('.pas .pri'); await A.waitForTimeout(200); console.log('  ✓ les bases també');
await B.waitForSelector('.pad'); await B.click('.pad button >> nth=0'); await A.waitForTimeout(600); s = await st(T); assert.equal(s.r, 1); // en Pol té les que queden: es tanca sola
assert.equal(await A.evaluate(() => { const { room } = window.__potxa, R = room.G.rounds[0]; return R.won[R.turn.find(q => room.P[q].n === 'Pol')]; }), 2); assert.deepEqual(errs, []); console.log('OK'); await b.close(); process.exit(0);

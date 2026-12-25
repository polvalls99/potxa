// Cadascú edita només el seu: ni el recompte ni el que ha demanat un altre es poden tocar en tirar enrere
import { createRequire } from 'node:module'; import assert from 'node:assert/strict';
const { chromium } = createRequire(process.env.DEPS + '/')('playwright-core'); const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const U = 'http://localhost:8100/?broker=ws://localhost:8101,ws://localhost:8102', c = Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRTUVWXY346789'[Math.random() * 28 | 0]).join(''), mob = { viewport: { width: 390, height: 655 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, errs = [], OUT = process.env.OUT;
const pg = async o => { const p = await (await b.newContext(o)).newPage(); p.setDefaultTimeout(7000); p.on('pageerror', e => errs.push(e.message)); return p; }, t = 350;
const T = await pg({ viewport: { width: 1280, height: 720 } }), A = await pg(mob), B = await pg(mob), C = await pg(mob);
await T.goto(U + '#tv/' + c); await T.waitForSelector('.lob'); await T.evaluate(() => { const r = window.__potxa.room; for (const n of ['Pol', 'Irene', 'Nil']) r.addPlayer(n); r.setCfg({ shape: 'mida', custom: '4 4 4' }); r.setDealer?.(r.players[2].id); });
for (const [p, n] of [[A, 'Pol'], [B, 'Irene'], [C, 'Nil']]) { await p.goto(U + '#' + c); await p.click(`.pick:has-text("${n}")`); await p.waitForSelector('.plist'); }
await T.evaluate(() => window.__potxa.room.start()); await A.waitForSelector('.rail');
const st = () => T.evaluate(() => { const { room } = window.__potxa, R = room.G.round, o = {}; for (const q of R.turn) o[room.P[q].n] = [R.bids[q], R.won[q], R.kp[q]]; return { ...o, r: R.r, ph: R.phase, seg: room.P[R.next]?.n, ord: R.turn.map(q => room.P[q].n) }; });
const pad = async (p, v) => { await p.click(`.pad button >> nth=${v}`); await p.waitForTimeout(t); }, pri = async p => { await p.click('.pas .pri'); await p.waitForTimeout(t); }, De = { Pol: A, Irene: B, Nil: C }, te = (p, s) => p.locator(s).count();
// — demanar: el primer canvia el seu quan el segon ja ha demanat
let s = await st(); const [x, y, z] = s.ord, X = De[x], Y = De[y], Z = De[z]; await pad(X, 1); await pad(Y, 1); assert.equal(await te(Z, '.lnk'), 0, "qui no ha demanat no pot desfer el d'un altre");
await X.click('text=Canvia el que he demanat'); await X.waitForTimeout(t); s = await st(); assert.deepEqual([s[x][0], s[y][0], s.seg], [null, 1, x]); await pad(X, 2); s = await st(); assert.deepEqual([s[x][0], s[y][0], s.seg], [2, 1, z]); await pad(Z, 2); console.log('  ✓ canviar el que has demanat, sense tocar el dels altres');
await X.click('text=Ja l'+"'"+'hem jugada'); await X.waitForTimeout(t);
// — comptar: X la clava i s'equivoca de punts; Y compta després; X edita el seu
await pad(X, 2); await X.waitForSelector('.tally'); await X.click('.tally button >> nth=0'); await X.click('.tally button >> nth=2'); await pri(X); await pad(Y, 0); s = await st(); assert.deepEqual([s[x], s[y][1], s[z][1]], [[2, 2, 15], 0, 2]);
assert.ok(await te(X, '.fetj')); assert.equal(await te(X, 'text=/Desfés|recompte/'), 0); if (OUT) await X.screenshot({ path: `${OUT}/ed-1.png` });
await X.click('.fetj .btn'); await X.waitForTimeout(t); s = await st(); assert.deepEqual([s[x][2], s[y][1], s.ph], [null, 0, 'count']); assert.equal(await X.inputValue('#kp'), '15', 'surt com estava'); assert.equal(await te(X, '.tally i'), 2, 'amb les cartes tocades'); if (OUT) await X.screenshot({ path: `${OUT}/ed-2.png` });
// mentre X edita, l'últim compta: la ronda no es tanca a mig canvi. 
await Z.click('.tally button >> nth=1'); await pri(Z); s = await st(); assert.deepEqual([s.r, s[z][2]], [0, 10]); await X.click('.tally button >> nth=4'); await pri(X); await X.waitForTimeout(300); s = await st(); assert.equal(s.r, 1, 'ara sí que es tanca'); let R0 = await T.evaluate(() => { const { room } = window.__potxa, R = room.G.rounds[0]; return Object.fromEntries(R.turn.map(q => [room.P[q].n, [R.won[q], R.kp[q]]])); }); assert.deepEqual([R0[x], R0[y]], [[2, 17], [0, null]]); console.log('  ✓ editar el meu recompte, i la ronda espera');
// — la ronda s'ha tancat amb la meva dada: encara la puc editar; els altres, no
assert.equal(await te(X, 'text=Edita el meu recompte'), 1); assert.equal(await te(Y, 'text=Edita el meu recompte'), 0); assert.equal(await te(Y, 'text=/Desfés/'), 0); await X.click('text=Edita el meu recompte'); await X.waitForTimeout(t); s = await st(); assert.equal(s.r, 0); assert.equal(await X.inputValue('#kp'), '17'); await pri(X); s = await st(); assert.equal(s.r, 1);
await Y.click('text=Corregeix la ronda anterior'); await Y.waitForSelector('text=Desa la correcció'); await Y.click('.shut'); console.log('  ✓ ronda tancada');
// — segona ronda: qui falla corregeix les bases
s = await st(); const [x2, y2, z2] = s.ord, X2 = De[x2], Y2 = De[y2], Z2 = De[z2]; await pad(X2, 1); await pad(Y2, 1); await pad(Z2, 1); assert.equal(await te(X2, 'text=Corregeix la ronda anterior'), 0); await X2.click("text=Ja l'hem jugada"); await X2.waitForTimeout(t); await pad(X2, 2); s = await st(); assert.deepEqual(s[x2], [1, 2, null]); await X2.click('.fetj .btn'); await X2.waitForTimeout(t); assert.match(await X2.textContent('.pas h1'), /Quantes bases has fet/); await X2.click('text=Deixa-ho com estava'); await X2.waitForSelector('.fetj'); await X2.click('.fetj .btn'); await X2.waitForTimeout(t); await pad(X2, 1); await X2.waitForSelector('.tally'); await X2.click('.tally button >> nth=0'); await pri(X2); s = await st(); assert.deepEqual([s[x2], s[y2][1]], [[1, 1, 11], null]); console.log('  ✓ corregir les bases');
// Y2 no ha comptat: no pot tocar res d'X2
assert.equal(await te(Y2, '.pas .lnk'), 0);
assert.deepEqual(errs, []); console.log('OK'); await b.close(); process.exit(0);

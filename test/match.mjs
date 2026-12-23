// Una partida sencera amb pantalla, tres mòbils de jugador i un d'anotador, tocant botons de debò.
// Es comparen els punts que ensenya cada aparell amb un càlcul fet a part.
import { createRequire } from 'node:module'; import assert from 'node:assert/strict';
const { chromium } = createRequire(process.env.DEPS + '/')('playwright-core');
const S = process.env.OUT || '/tmp/shots/', seed = +(process.env.SEED || 5), SHAPE = process.env.SHAPE || '';
let x = seed * 7919; const R = k => (x = (x * 48271) % 2147483647) % k;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const Q = '?broker=ws://localhost:8101,ws://localhost:8102', U = 'http://localhost:8100/' + Q, errs = [];
const page = async (n, o) => { const p = await (await b.newContext(o)).newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(n + ': ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push(n + ': ' + m.text())); return p; };
const tv = await page('tv', { viewport: { width: +(process.env.W || 1920), height: +(process.env.H || 1080) } });
await tv.goto(U); await tv.click('text=Obre una sala'); await tv.waitForSelector('.lob'); const code = await tv.textContent('.sala strong');
const names = (process.env.NAMES || 'Àvia,Pol,Mare,Pare,Tieta Rosa').split(','); const nPh = Math.min(3, names.length - 1);
for (const n of names) { await tv.fill('#tvn', n); await tv.press('#tvn', 'Enter'); await tv.waitForFunction(c => document.querySelectorAll('.card.in').length === c, names.indexOf(n) + 1); }
const mob = { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, ph = {};
for (const n of names.slice(0, nPh)) { const p = ph[n] = await page(n, mob); await p.goto(U + '#' + code); await p.click(`.pick:has-text("${n}")`); }
const an = await page('anotador', mob); await an.goto(U + '#' + code); await an.click('text=Apunto per tothom');
if (SHAPE) { await an.click('text=Regles i rondes'); await an.click(`.over >> text=${SHAPE}`); await an.click('.over >> text="Fet"'); await tv.waitForTimeout(300); }
await an.click('text=Comença la partida'); await tv.waitForSelector('.bd');
const st = () => tv.evaluate(() => { const { room } = window.__potxa, G = room.G, R = G.round; return { names: G.order.map(p => room.P[p].n), order: G.order, N: G.rounds.length, played: G.played, tot: G.order.map(p => G.totals[p]), R: R && { cards: R.cards, turn: R.turn.map(p => room.P[p].n), r: R.r } }; });
const until = async (f, w) => { for (let i = 0; i < 100; i++) { if (await f()) return; await tv.waitForTimeout(60); } throw new Error('no arriba: ' + w); };
const exp = Object.fromEntries(names.map(n => [n, 0])); let s = await st(); const N = Math.min(s.N, +(process.env.MAX || 99));
for (let r = 0; r < N; r++) {
  s = await st(); assert.equal(s.R.r, r); const C = s.R.cards, bids = {}; let sum = 0;
  for (const [i, n] of s.R.turn.entries()) {
    const last = i === s.R.turn.length - 1, no = last ? C - sum : -1, p = ph[n] || an; let v; do v = R(Math.min(C, Math.ceil(C / 2) + 1) + 1); while (v === no);
    await p.waitForSelector(ph[n] ? 'text=Quantes en fas?' : `text=Quantes en fa ${n}?`);
    if (last && no >= 0 && no <= C) { assert.equal(await p.textContent('.pad .no'), String(no)); if (r === 2) { await p.click('.pad .no'); await p.waitForSelector('.toast.bad', { timeout: 2000 }).catch(async e => { console.log(n, no, await p.evaluate(() => document.querySelector('#app').innerText.slice(0, 600))); await p.screenshot({ path: S + 'bad.png' }); throw e; }); if (ph[n]) await p.screenshot({ path: S + 'm-no.png' }); } }
    await p.click(`.pad button:nth-child(${v + 1})`); bids[n] = v; sum += v; await until(async () => (await tv.evaluate(() => { const R = window.__potxa.room.G.round; return R.phase === 'play' ? 99 : R.nb; })) > i, 'demanada ' + n);
    if (r === 7 && i === 2) { await tv.waitForTimeout(500); await tv.screenshot({ path: S + 'tv-bid.png' }); await ph[names[0]].screenshot({ path: S + 'm-wait.png' }); }
  }
  if (r % 3 === 0) await an.click(`.trump button:nth-child(${2 + R(5)})`);
  const won = Object.fromEntries(names.map(n => [n, 0])); await an.waitForSelector('.wl');
  for (let k = 0; k < C; k++) { // les bases tendeixen a caure a qui en vol
    const want = names.filter(n => won[n] < bids[n]), n = want.length && R(4) ? want[R(want.length)] : names[R(names.length)]; won[n]++;
    if (ph[n]) await ph[n].click('.plus1'); else await an.click(`.wl li:has-text("${n}") .add1`);
    if (r === 7 && k === 2) { await tv.waitForTimeout(600); await tv.screenshot({ path: S + 'tv-play.png' }); await ph[names[1]].screenshot({ path: S + 'm-play.png' }); await an.screenshot({ path: S + 'm-an.png' }); }
  }
  const closer = r % 2 ? an : ph[names[r % nPh]]; await closer.waitForSelector('text=Tanca la ronda');
  if (r === 5) { await ph[names[0]].waitForSelector('text=Tanca la ronda'); await ph[names[0]].click('.plus1'); await ph[names[0]].waitForSelector('.toast.bad', { timeout: 2000 }).catch(async e => { const p = ph[names[0]]; console.log(await p.evaluate(() => document.querySelector('#app').innerText.slice(0, 400)), errs); await p.screenshot({ path: S + 'bad.png' }); throw e; }); }
  await closer.click('text=Tanca la ronda'); for (const n of names) exp[n] += won[n] === bids[n] ? 10 + 5 * won[n] : -5 * Math.abs(won[n] - bids[n]);
  await until(async () => (await st()).played === r + 1, 'tancar'); s = await st(); assert.deepEqual(Object.fromEntries(s.names.map((n, i) => [n, s.tot[i]])), exp, 'ronda ' + r);
  if (r === 7) { await tv.waitForTimeout(2200); await tv.screenshot({ path: S + 'tv-reveal.png' }); await ph[names[0]].screenshot({ path: S + 'm-res.png' }); }
  if (r === 9) { // recarregar la tele i un mòbil a mitja partida
    await tv.reload(); await ph[names[0]].reload(); await tv.waitForSelector('.bd'); assert.deepEqual((await st()).tot, s.tot);
    for (const [k, t] of [['marcador', 'Marcador'], ['full', 'Full'], ['sala', 'Sala']]) { await an.click(`nav >> text=${t}`); await an.waitForTimeout(300); await an.screenshot({ path: S + `m-${k}.png` }); if (k === 'full') { await an.click('.sheet tr.fixable >> nth=3'); await an.waitForSelector('.fix'); await an.screenshot({ path: S + 'm-fix.png' }); await an.click('.over .shut'); } }
    for (const [v, t] of [['grafic', 'Gràfic gran'], ['full', 'Full sencer'], ['', 'Tot']]) { await an.click(`.seg >> text="${t}"`); await tv.waitForTimeout(500); if (v) await tv.screenshot({ path: S + `tv-${v}.png` }); } await an.click('nav >> text=Jugar');
  }
  if (r === 11) { // un mòbil perd la xarxa, es perd dues accions i torna
    const p = ph[names[2 % nPh]]; await p.context().setOffline(true); await p.evaluate(() => window.__potxa.room.net.clients.forEach(c => c.stream.destroy())); await p.waitForTimeout(400); await p.context().setOffline(false); await p.evaluate(() => window.__potxa.room.net.wake()); await p.waitForTimeout(1500);
  }
}
if (N === s.N) { await tv.waitForSelector('.pod', { timeout: 12000 }); await tv.waitForTimeout(1500); await tv.screenshot({ path: S + 'tv-end.png' }); await an.screenshot({ path: S + 'm-end.png' });
  const h = await Promise.all([tv, an, ...Object.values(ph)].map(p => p.evaluate(() => window.__potxa.room.store.hash()))); assert.equal(new Set(h).size, 1, 'tots iguals ' + h);
  await an.click('text=Revenja'); await tv.waitForSelector('.bd'); assert.equal((await st()).played, 0); }
assert.deepEqual(errs, []); console.log('OK', code, N, 'rondes', JSON.stringify(exp)); await b.close();

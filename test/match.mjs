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
const an = await page('anotador', mob); await an.goto(U + '#' + code); await an.click('text=Un sol mòbil per a tots'); await tv.evaluate(() => window.__potxa.room.setCfg({ max: 0 }));
if (SHAPE) { await an.click('text=Regles i rondes'); await an.click(`.over >> text=${SHAPE}`); await an.click('.over >> text="Fet"'); await tv.waitForTimeout(300); }
await an.click('text=Comença la partida'); await tv.waitForSelector('.bd');
const st = () => tv.evaluate(() => { const { room } = window.__potxa, G = room.G, R = G.round; return { names: G.order.map(p => room.P[p].n), order: G.order, N: G.rounds.length, played: G.played, tot: G.order.map(p => G.totals[p]), R: R && { cards: R.cards, turn: R.turn.map(p => room.P[p].n), r: R.r } }; });
const until = async (f, w) => { for (let i = 0; i < 100; i++) { if (await f()) return; await tv.waitForTimeout(60); } throw new Error('no arriba: ' + w); };
const exp = Object.fromEntries(names.map(n => [n, 0])); let s = await st(); const N = Math.min(s.N, +(process.env.MAX || 99)); let taps = 0; const VAL = { 1: 11, 3: 10, 12: 4, 11: 3, 10: 2 };
const other = names.filter(n => !ph[n]);
for (let r = 0; r < N; r++) {
  s = await st(); assert.equal(s.R.r, r); const C = s.R.cards, bids = {}; let sum = 0;
  for (const [i, n] of s.R.turn.entries()) {
    const last = i === s.R.turn.length - 1, no = last ? C - sum : -1; let v; do v = R(Math.min(C, Math.ceil(C / names.length) + 1) + 1); while (v === no);
    // qui no té mòbil: li ho pregunta l'anotador o, de tant en tant, el mòbil d'un altre
    const p = ph[n] || an; await p.waitForSelector(ph[n] ? 'text=Quantes en fas?' : `text=Quantes en fa ${n}?`);
    if (last && no >= 0 && no <= C) { assert.equal(await p.textContent('.pad .no'), String(no)); if (r === 2) { await p.click('.pad .no'); await p.waitForSelector('.toast.bad'); await p.screenshot({ path: S + 'm-no.png' }); } }
    await p.click(`.pad button:nth-child(${v + 1})`); taps++; bids[n] = v; sum += v; await until(async () => (await tv.evaluate(() => { const R = window.__potxa.room.G.round; return R.phase === 'play' ? 99 : R.nb; })) > i, 'demanada ' + n);
    if (r === 7 && i === 2) { await tv.waitForTimeout(500); await tv.screenshot({ path: S + 'tv-bid.png' }); await ph[names[0]].screenshot({ path: S + 'm-wait.png' }); await an.screenshot({ path: S + 'm-an.png' }); }
  }
  const starter = r % 2 ? an : ph[names[r % nPh]]; await starter.waitForSelector("text=Ja l'hem jugada"); if (r === 7) { await tv.waitForTimeout(400); await tv.screenshot({ path: S + 'tv-play.png' }); await starter.screenshot({ path: S + 'm-play.png' }); }
  await starter.click("text=Ja l'hem jugada"); taps++;
  // bases i cartes repartides de debò: baralla de 48
  const deck = []; for (let v = 1; v <= 12; v++) deck.push(v, v, v, v); for (let i = deck.length - 1; i > 0; i--) { const j = R(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  const won = Object.fromEntries(names.map(n => [n, 0])), cards = Object.fromEntries(names.map(n => [n, []]));
  for (let k = 0; k < C; k++) { const want = names.filter(n => won[n] < bids[n]), n = want.length && R(5) ? want[R(want.length)] : names[R(names.length)]; won[n]++; cards[n].push(...deck.splice(0, names.length)); }
  const todo = new Set(names), pts = {};
  const shot = async p => { if (r === 7 && !shot.done) { shot.done = 1; await p.screenshot({ path: S + 'm-count.png' }); } };
  for (let guard = 0; guard < 60; guard++) { // contesta el que cada pantalla pregunti, fins que la ronda es tanqui sola
    if ((await st()).played > r) break; let did = false;
    for (const [who, p] of [...Object.entries(ph), ['', an]]) {
      if ((await st()).played > r) break;
      const h = await p.evaluate(() => document.querySelector('.pas h1')?.textContent || ''); let m, n = null, q = null;
      if (h === 'Quantes bases has fet?') { n = who; q = 'w'; } else if ((m = /^Quantes bases ha fet (.+)\?$/.exec(h))) { n = m[1]; q = 'w'; } else if (h === "L'has clavada!") { n = who; q = 'k'; } else if ((m = /^(.+) l'ha clavada!$/.exec(h))) { n = m[1]; q = 'k'; }
      if (!q) continue; did = true;
      const seen = () => tv.evaluate(n => { const { room } = window.__potxa, R = room.G.rounds[room.G.played] || room.G.rounds.at(-1), p = room.G.order.find(p => room.P[p].n === n); return [R.r, R.won[p], R.kp[p], room.G.played]; }, n);
      if (q === 'w') { await shot(p); await p.click(`.pad button:nth-child(${won[n] + 1})`, { timeout: 1500 }).catch(() => {}); taps++; await until(async () => { const z = await seen(); return z[3] > r || z[1] === won[n]; }, 'bases ' + n); }
      else { const v = pts[n] = cards[n].reduce((s, c) => s + (VAL[c] || 0), 0);
        if (R(2)) { for (const c of cards[n]) if (VAL[c]) await p.click(`.tally button:has(b:text-is("${c}"))`); await until(async () => await p.inputValue('#kp') === String(v), 'suma de cartes ' + v); } else await p.fill('#kp', String(v));
        if (!shot.k) { shot.k = 1; await p.screenshot({ path: S + 'm-cards.png' }); await tv.screenshot({ path: S + 'tv-count.png' }); } await p.click(v ? `text=Suma ${v} punts` : 'text=No té cap carta amb punts'); taps++; await until(async () => { const z = await seen(); return z[3] > r || z[2] === v; }, 'cartes ' + n); }
      await p.waitForTimeout(40);
    }
    if (!did) await tv.waitForTimeout(60);
  }
  await until(async () => (await st()).played === r + 1, 'tancar sola la ronda ' + r);
  for (const n of names) exp[n] += won[n] === bids[n] ? 10 + 5 * won[n] + cards[n].reduce((s, c) => s + (VAL[c] || 0), 0) : -5 * Math.abs(won[n] - bids[n]);
  s = await st(); assert.deepEqual(Object.fromEntries(s.names.map((n, i) => [n, s.tot[i]])), exp, 'ronda ' + r);
  if (r === 7) { await tv.waitForTimeout(2200); await tv.screenshot({ path: S + 'tv-reveal.png' }); await ph[names[0]].screenshot({ path: S + 'm-res.png' }); await an.screenshot({ path: S + 'm-res2.png' }); }
  if (r === 4) { // desfer: reobre la ronda i es torna a tancar igual
    const before = s.tot; const UN = 'text=/^\\s*(Desfés:|Edita el meu recompte|Canvia les meves bases)/', qui = []; for (const p of [an, ...Object.values(ph)]) if (await p.locator(UN).count()) qui.push(p); assert.equal(qui.length, 1, 'només pot tirar enrere qui ha posat l\'última dada'); await qui[0].click(UN); await until(async () => (await st()).played === r, 'reobrir'); const l = await an.evaluate(() => { const R = window.__potxa.room.G.round; return R.todo.map(p => window.__potxa.room.P[p].n); }); assert.ok(l.length >= 1);
    for (let i = 0; i < 6 && (await st()).played === r; i++) for (const [who, p] of [...Object.entries(ph), ['', an]]) { const h = await p.evaluate(() => document.querySelector('.pas h1')?.textContent || ''); const n = /has/.test(h) ? who : (/ha fet (.+)\?$/.exec(h) || /^(.+) l'ha clavada/.exec(h) || [])[1]; if (!n || (await st()).played > r) continue; if (/bases/.test(h)) await p.click(`.pad button:nth-child(${won[n] + 1})`); else if (/clavada/.test(h)) { const v = cards[n].reduce((s, c) => s + (VAL[c] || 0), 0); await p.fill('#kp', String(v)); await p.click('.pas .btn.xl'); } await tv.waitForTimeout(150); }
    assert.deepEqual((await st()).tot, before);
  }
  if (r === 9) { // recarregar la tele i un mòbil a mitja partida
    await tv.reload(); await ph[names[0]].reload(); await tv.waitForSelector('.bd'); assert.deepEqual((await st()).tot, s.tot);
    await an.click('.dock'); await an.waitForTimeout(400); await an.screenshot({ path: S + 'm-marcador.png' }); await an.click('.sheet tr.fixable >> nth=3'); await an.waitForSelector('.fix'); await an.waitForTimeout(300); await an.screenshot({ path: S + 'm-fix.png' }); await an.click('.over .shut'); await an.waitForSelector('.stand'); await an.click('.over .shut'); await an.click('.codi'); await an.waitForTimeout(400); await an.screenshot({ path: S + 'm-sala.png' });
    for (const [v, t] of [['grafic', 'Gràfic gran'], ['full', 'Full sencer'], ['', 'Tot']]) { await an.click(`.seg >> text="${t}"`); await tv.waitForTimeout(500); if (v) await tv.screenshot({ path: S + `tv-${v}.png` }); } await an.click('.over .shut');
  }
  if (r === 11) { // un mòbil perd la xarxa, es perd dues accions i torna
    const p = ph[names[2 % nPh]]; await p.context().setOffline(true); await p.evaluate(() => window.__potxa.room.net.clients.forEach(c => c.stream.destroy())); await p.waitForTimeout(400); await p.context().setOffline(false); await p.evaluate(() => window.__potxa.room.net.wake()); await p.waitForTimeout(1500);
  }
}
if (N === s.N) { await tv.waitForSelector('.pod, .cine', { timeout: 12000 }); for (let i = 0; i < 6 && await tv.$('.cine'); i++) { await tv.keyboard.press('Space'); await tv.waitForTimeout(150); } await tv.waitForSelector('.pod', { timeout: 3000 }); await tv.waitForTimeout(1500); await tv.screenshot({ path: S + 'tv-end.png' }); await an.screenshot({ path: S + 'm-end.png' });
  const h = await Promise.all([tv, an, ...Object.values(ph)].map(p => p.evaluate(() => window.__potxa.room.store.hash()))); assert.equal(new Set(h).size, 1, 'tots iguals ' + h);
  await an.click('text=Revenja'); await tv.waitForSelector('.bd'); assert.equal((await st()).played, 0); }
assert.deepEqual(errs, []); console.log('OK', code, N, 'rondes,', (taps / N).toFixed(1), 'tocs per ronda', JSON.stringify(exp)); await b.close();

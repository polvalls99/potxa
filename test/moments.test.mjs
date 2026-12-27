import test from 'node:test'; import assert from 'node:assert/strict';
import * as g from '../js/game.js'; import { sentencia, opcions } from '../js/sentencia.js'; import { final, anunci, relleu, resum } from '../js/moments.js'; import { entrada, resumeix, clau, bona } from '../js/historial.js';
const nom = p => p.toUpperCase();
// Una partida a l'atzar jugada fins a la ronda k
export function partida(seed, n = 4, k = 99) {
  let x = seed * 48271 % 2147483647; const R = m => (x = x * 48271 % 2147483647) % m, order = ['a', 'b', 'c', 'd', 'e', 'f'].slice(0, n), S = {}, cfg = { ...g.DEFAULT_CFG, max: 0 }, game = { id: 'x' + seed, order, dealer: 0, seq: g.buildRounds(cfg, n), cfg };
  for (let r = 0; r < Math.min(k, game.seq.length); r++) { const c = game.seq[r], t = order.map((_, i) => order[(r + 1 + i) % n]); let s = 0, l = c; t.forEach((p, i) => { let b = R(Math.min(c, 3) + 1); if (i === n - 1 && s + b === c) b = b ? b - 1 : b + 1; s += b; S[`b:${game.id}:${r}:${p}`] = b; const w = i === n - 1 ? l : R(2) ? Math.min(b, l) : R(l + 1); l -= w; S[`w:${game.id}:${r}:${p}`] = w; S[`k:${game.id}:${r}:${p}`] = R(20); }); }
  return g.deriveGame(game, q => S[q]);
}
test('els avisos: pocs, al final, i amb els números bons', () => {
  for (let s = 1; s <= 150; s++) {
    const N = partida(s).rounds.length; let v = 0, dit = null;
    for (let k = 0; k <= N; k++) {
      const G = partida(s, 4, k), a = anunci(G, nom, dit); if (!a) continue; if (a.sentencia) { assert.notEqual(a.sentencia, dit); dit = a.sentencia; continue; } v++; assert.ok(N - k === 3 || N - k === 1);
      if (a.k === 'final') { const top = Math.max(...Object.values(G.totals)); for (const q of a.l) assert.equal(q.d, top - G.totals[q.p]); for (const q of final(G).l) if (q.facil) assert.ok(q.d < 15); }
    }
    assert.ok(v <= 2, 'com a molt dos');
  }
});
test('qui surt com a atrapable ho és de debò, i qui no, no', () => {
  const G = partida(7, 4, 23), F = final(G); assert.ok(F); const max = 10 + 5 + 44 + 5; for (const p of G.order) { const d = F.top - G.totals[p]; assert.equal(F.l.some(q => q.p === p), d > 0 && d <= max); }
});
test('el resum diu la veritat', () => {
  for (let s = 1; s <= 200; s++) {
    const G = partida(s, 3 + s % 4), l = resum(G, nom), R = G.rounds; assert.ok(l.length <= 4);
    for (const q of l) {
      if (q.k === 'cop') assert.equal(+q.gran.slice(1), Math.max(...R.flatMap(r => Object.values(r.pts))));
      if (q.k === 'aposta') assert.ok(+q.gran.replace('−', '-') <= -10);
      if (q.k === 'decisiva' && q.gran.endsWith('a')) { const r = parseInt(q.gran) - 1; for (let i = r; i < G.played; i++) assert.ok(G.order.every(p => p === q.p || R[i].tot[q.p] > R[i].tot[p])); assert.ok(G.order.some(p => p !== q.p && R[r - 1].tot[p] >= R[r - 1].tot[q.p])); }
      if (q.k === 'remuntada') { const [a, b] = q.gran.split('→').map(Number); assert.ok(a - b >= 2); assert.equal(b, G.ranks[q.p]); }
    }
  }
});
test('relleu: només al darrer terç i amb un primer nou', () => { let n = 0; for (let s = 1; s < 60; s++) for (let k = 1; k < 24; k++) { const G = partida(s, 4, k), p = relleu(G); if (p) { n++; assert.ok(k > 24 * 2 / 3); assert.equal(G.ranks[p], 1); } } assert.ok(n > 5); });
test('historial: suma per nom, sense accents, i no compta les proves', () => {
  const P = { a: { n: 'Àvia' }, b: { n: 'Pol' }, c: { n: 'Mare' }, d: { n: 'Pare' } }, l = [];
  for (let s = 1; s <= 12; s++) { P.a.n = s % 2 ? 'Àvia' : 'avia '; const G = partida(s), e = entrada(G, P, s, G.rounds.length); assert.ok(bona(e)); l.push(e); }
  const r = resumeix(l); assert.equal(r.n, 12); assert.equal(r.j.length, 4); assert.ok(r.j.every(q => q.g === 12)); assert.ok(r.j.reduce((a, q) => a + q.w, 0) >= 12); assert.equal(r.rec.punts.v, Math.max(...l.flatMap(e => e.j.map(q => q.s))));
  assert.equal(clau(' ÀVIA'), 'avia'); const S = {}, curta = g.deriveGame({ id: 'y', order: ['a', 'b'], dealer: 0, seq: [1], cfg: g.DEFAULT_CFG }, k => ({ 'b:y:0:a': 0, 'b:y:0:b': 0, 'w:y:0:a': 1, 'w:y:0:b': 0 })[k]); assert.ok(curta.over); assert.equal(entrada(curta, P, 1, 1), null);
  assert.ok(!bona({ id: 'x', t: 1, r: 1, j: [{ n: 'x' }] }));
});

const amb = (T, queden, cfg = g.DEFAULT_CFG) => { const order = Object.keys(T), seq = g.buildRounds({ ...cfg }, order.length); return { cfg, order, totals: T, rounds: seq.map(cards => ({ cards })), played: seq.length - queden, current: seq.length - queden, round: { cards: seq.at(-queden) }, over: false }; };
test('sentenciada: quan passa de debò, no sempre a l\'última', () => {
  const T = { a: 262, b: 134, c: 79, d: 64 }; assert.equal(sentencia(amb(T, 8)), null); assert.equal(sentencia(amb(T, 5)), null); const X = sentencia(amb(T, 3)); assert.equal(X.p, 'a'); assert.equal(X.d, 128); assert.ok(!X.segur);
  const a = anunci(amb(T, 3), nom); assert.equal(a.text, 'A va 128 punts per davant i només queden 3 rondes'); assert.equal(anunci(amb(T, 3), nom, 'a'), null, 'un sol cop'); assert.equal(anunci(amb(T, 1), nom).text, 'A ja no es pot atrapar');
  assert.equal(sentencia(amb({ a: 100, b: 80, c: 10, d: 0 }, 1)), null); assert.equal(sentencia(amb({ a: 200, b: 200, c: 10, d: 0 }, 1)), null, 'empat'); assert.equal(anunci(amb({ a: 100, b: 80, c: 10, d: 0 }, 1), nom).titol, 'Ronda decisiva');
  let ant = 1; for (const d of [0, 20, 60, 100, 140, 200]) { const v = opcions(amb({ a: 100 + d, b: 100, c: 60, d: 0 }, 3)); assert.ok(v <= ant); ant = v; }
});

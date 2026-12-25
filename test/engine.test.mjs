import test from 'node:test'; import assert from 'node:assert/strict';
import * as g from '../js/game.js'; import { Store } from '../js/store.js';
const cfg = o => ({ ...g.DEFAULT_CFG, deck: 40, max: 0, ...o });
test('rondes segons jugadors i baralla', () => {
  assert.deepEqual(g.buildRounds(cfg({ shape: 'classica' }), 5), [1,1,1,1,1,2,3,4,5,6,7,8,8,8,8,8,7,6,5,4,3,2,1]);
  assert.deepEqual(g.buildRounds(cfg({ shape: 'tornada' }), 4), [1,2,3,4,5,6,7,8,9,10,10,9,8,7,6,5,4,3,2,1]);
  assert.deepEqual(g.buildRounds(cfg(), 5), [1,2,3,4,5,6,7,8,8,7,6,5,4,3,2,1], 'la de casa');
  assert.deepEqual(g.buildRounds(cfg(), 6), [1,2,3,4,5,6,6,5,4,3,2,1]); assert.deepEqual(g.buildRounds(cfg(), 8), [1,2,3,4,5,5,4,3,2,1]);
  const D = { ...g.DEFAULT_CFG, max: 0 }, max = [2,3,4,5,6,7,8].map(n => Math.max(...g.buildRounds(D, n))); assert.deepEqual(max, [24,16,12,9,8,6,6], 'amb 48 cartes');
  const u = g.upgrade({ shape: 'classica', v12: 10, deck: 40, trump: true, oros: 2 }); assert.deepEqual([u.v12, u.shape, u.deck, u.trump, u.oros], [4, 'tornada', 48, false, 1]);
  assert.equal(g.upgrade({ shape: 'classica', ver: 3, hit: 7 }).shape, 'classica'); assert.equal(g.upgrade({ ver: 3, hit: 7 }).hit, 7); assert.equal(g.upgrade({ ver: 4, deck: 40 }).deck, 40);
  assert.deepEqual(g.buildRounds(cfg({ shape: 'anada', deck: 36 }), 6), [1,2,3,4,5,6]);
  assert.deepEqual(g.buildRounds(cfg({ shape: 'mida', custom: '1, 3 5-9 99' }), 4), [1,3,5,9]);
  for (let n = 2; n <= 8; n++) for (const deck of [36,40,48]) for (const shape of ['classica','anada','tornada']) for (const max of [0,1,2,5])
    for (const c of g.buildRounds(cfg({ deck, shape, max }), n)) assert.ok(c >= 1 && c * n <= deck);
});
test("per defecte, d'1 a 8 i tornar a 1; i canviar-ho a mitja partida", () => {
  const D = g.DEFAULT_CFG; for (const n of [2, 3, 4, 5, 6]) assert.deepEqual(g.buildRounds(D, n), [1,2,3,4,5,6,7,8,8,7,6,5,4,3,2,1]);
  for (const n of [7, 8]) assert.deepEqual(g.buildRounds(D, n), [1,2,3,4,5,6,6,5,4,3,2,1], 'amb 48 cartes no arriba a 8');
  assert.deepEqual(g.buildRounds({ ...D, shape: 'anada' }, 4), [1,2,3,4,5,6,7,8]); assert.deepEqual(g.buildRounds({ ...D, rondes: 7 }, 3), [1,2,3,4,3,2,1]);
  for (const v of [{ ver: 4 }, { ver: 4, max: 5 }, { ver: 5, rondes: 8, max: 0 }, { ver: 3 }]) { const u = g.upgrade(v); assert.deepEqual([u.rondes, u.max], [0, 8]); } assert.equal(g.upgrade({ ver: 7, max: 5 }).max, 5);
  assert.deepEqual(g.reparteix([1,2,3], 8, 16, 'tornada'), [1,2,3,4,4,3,2,1]); assert.deepEqual(g.reparteix([1,2,3,4,5], 7, 16, 'tornada'), [1,2,3,4,5,2,1]); assert.deepEqual(g.reparteix([1,2], 2, 16, 'tornada'), [1,2]); assert.deepEqual(g.reparteix([1,2,3], 6, 5, 'anada'), [1,2,3,4,5,5]);
  for (let c = 1; c <= 8; c++) for (let N = c; N < 24; N++) { const s = g.reparteix(Array.from({ length: c }, (_, i) => i + 1), N, 8, 'tornada'); assert.equal(s.length, N); assert.ok(s.every(v => v >= 1 && v <= 8)); if (N > c) assert.equal(s.at(-1), 1); }
});
test("la partida del 25 de desembre: 1, 1 i 2 de 5, i l'1 ha de quedar barrat", () => {
  const order = ['j', 'm', 'n', 'p'], m = new Map(), get = k => m.get(k) ?? null, game = { id: 'x', order, dealer: 3, seq: [5, 5], cfg: { ...g.DEFAULT_CFG, ver: 6 } };
  for (const [p, v] of [['j', 1], ['m', 1], ['n', 2]]) m.set(`b:x:0:${p}`, v);
  let R = g.deriveGame(game, get).round; assert.equal(R.next, 'p'); assert.equal(g.forbidden(R, 'p'), 1);
  // una ronda que ja s'havia jugat quadrant no es reobre
  m.set('b:x:0:p', 1); assert.equal(g.deriveGame(game, get).round.clash, true); m.set('f:x:0', true); for (const [p, v] of [['j', 0], ['m', 0], ['n', 3], ['p', 2]]) m.set(`w:x:0:${p}`, v); assert.equal(g.deriveGame(game, get).played, 1);
});
test('a mitja partida, pujar fins a 10 cartes', () => {
  const R = (f, M, h = 'tornada') => g.rampa(f, M, h).join(' ');
  assert.equal(R([1,2,3,4,5], 10), '1 2 3 4 5 6 7 8 9 10 10 9 8 7 6 5 4 3 2 1'); assert.equal(R([1,2,3], 3), '1 2 3 3 2 1'); assert.equal(R([1,2,3,3], 3), '1 2 3 3 2 1'); assert.equal(R([1,2,3,3,2], 2), '1 2 3 3 2 1'); assert.equal(R([1,2,3,3,2], 4), '1 2 3 3 2 3 4 4 3 2 1'); assert.equal(R([1,2,3,4,5], 3), '1 2 3 4 5 3 2 1'); assert.equal(R([1,2,3], 6, 'anada'), '1 2 3 4 5 6'); assert.equal(R([1,2,3,3,2,1], 1), '1 2 3 3 2 1');
  for (let M = 2; M <= 12; M++) assert.deepEqual(g.rampa([1], M, 'tornada'), g.buildRounds({ ...g.DEFAULT_CFG, max: M }, 4));
});
test('puntuació', () => {
  const s = (o, ...a) => g.score(cfg(o), ...a);
  assert.equal(s({}, 5, 2, 2), 20); assert.equal(s({}, 5, 0, 0), 10); assert.equal(s({}, 5, 3, 1), -10); assert.equal(s({}, 5, 0, 2), -10);
  assert.equal(s({ full: 2 }, 5, 5, 5), 70); assert.equal(s({ full: 100 }, 6, 6, 6), 100); assert.equal(s({ full: 100 }, 4, 4, 4), 30);
  assert.equal(s({ oros: 2 }, 5, 1, 1, 'oros'), 30); assert.equal(s({ oros: 2 }, 5, 1, 2, 'oros'), -10); assert.equal(s({ oros: 2 }, 5, 1, 1, 'copa'), 15);
  assert.ok(Object.is(s({ miss: 0 }, 5, 1, 2), 0));
});
test('els punts de la família de Pol', () => {
  const c = cfg(), s = (...a) => g.score(c, 9, ...a);
  assert.equal(s(0, 0, null, 0), 10); assert.equal(s(1, 1, null, 0), 15); assert.equal(s(2, 2, null, 0), 20); assert.equal(s(3, 3, null, 0), 25);
  assert.equal(s(2, 1, null, 0), -5); assert.equal(s(1, 3, null, 0), -10);
  assert.equal(s(2, 2, null, 11 + 4 + 3 + 2), 40, 'as, rei, cavall i sota'); assert.equal(s(1, 2, null, 40), -5, 'qui falla no suma cartes');
  assert.equal(g.score(cfg({ cp: 'sempre' }), 9, 1, 2, null, 40), 35); assert.equal(g.score(cfg({ cp: 'no' }), 9, 1, 1, null, 40), 15);
  assert.equal(g.maxPoints(c, 40), 120); assert.equal(g.maxPoints(c, 5), 54);
});
function play(seed, n, c) { // partida sencera a l'atzar comparada amb un càlcul a part
  let x = seed; const R = k => (x = (x * 48271) % 2147483647) % k;
  const st = new Store('a'), order = Array.from({ length: n }, (_, i) => 'p' + i), seq = g.buildRounds(c, n);
  st.set({ game: { id: 'G', order, seq, cfg: c, dealer: R(n) } });
  const D = () => g.deriveGame(st.get('game'), st.get), exp = Object.fromEntries(order.map(p => [p, 0]));
  for (let r = 0; r < seq.length; r++) {
    let G = D(); assert.equal(G.current, r); const bid = {};
    if (c.trump) { assert.equal(G.round.phase, 'trump'); st.set({ [`t:G:${r}`]: 'basto' }); }
    for (let i = 0; i < n; i++) {
      G = D(); assert.equal(G.round.phase, 'bid'); const p = G.round.next; assert.equal(p, G.round.turn[i]); const f = g.forbidden(G.round, p);
      if (i < n - 1) assert.equal(f, null); else assert.equal(p, G.round.dealer);
      let b; do b = R(seq[r] + 1); while (b === f); bid[p] = b; st.set({ [`b:G:${r}:${p}`]: b });
    }
    G = D(); assert.equal(G.round.phase, 'play'); assert.notEqual(G.round.sumB, seq[r]);
    st.set({ [`f:G:${r}`]: true }); const won = Object.fromEntries(order.map(p => [p, 0])); for (let k = 0; k < seq[r]; k++) won[order[R(n)]]++;
    const who = order.map(p => [R(999), p]).sort((a, b) => a[0] - b[0]).map(q => q[1]), kp = {};
    who.slice(0, -1).forEach((p, i) => { assert.equal(D().round.phase, 'count'); st.set({ [`w:G:${r}:${p}`]: won[p] }); });
    G = D(); const R2 = G.rounds[r]; assert.equal(R2.inferred, who.at(-1)); assert.deepEqual(R2.won, won, "l'últim es dedueix");
    for (const p of order) { const need = c.cp !== 'no' && won[p] > 0 && (c.cp === 'sempre' || won[p] === bid[p]); assert.equal(R2.askK[p], need); if (need) { assert.equal(D().round.r, r); kp[p] = R(30); st.set({ [`k:G:${r}:${p}`]: kp[p] }); } }
    for (const p of order) exp[p] += (won[p] === bid[p] ? c.hit + c.per * won[p] : -c.miss * Math.abs(won[p] - bid[p])) + (kp[p] || 0);
    G = D(); assert.equal(G.played, r + 1, 'es tanca sola'); assert.deepEqual(G.totals, exp);
  }
  const G = D(); assert.ok(G.over); g.awards(G); assert.equal(Math.min(...Object.values(G.ranks)), 1); return [st, D];
}
test('300 partides senceres a l’atzar', () => { for (let i = 1; i <= 300; i++) play(i * 7919, 2 + i % 7, cfg({ shape: ['classica','anada','tornada'][i % 3], cp: ['encert','sempre','no'][(i >> 2) % 3], trump: i % 5 === 0 })); });
test('treure una dada d’una ronda antiga la reobre i es pot refer', () => {
  const [st, D] = play(77, 4, cfg()); const t = D().totals, k = st.keys('w:G:3:')[0], v = st.get(k), k2 = st.keys('w:G:3:')[1];
  const v2 = st.get(k2); st.set({ [k]: null, [k2]: null }); assert.equal(D().current, 3); assert.equal(D().over, false);
  st.set({ [k]: v, [k2]: v2 }); assert.deepEqual(D().totals, t);
});
test('dos mòbils alhora: demanades que quadren i bases que no sumen', () => {
  const st = new Store('a'), D = () => g.deriveGame(st.get('game'), st.get).round; st.set({ game: { id: 'G', order: ['a','b'], seq: [3], cfg: cfg(), dealer: 1 }, 'b:G:0:a': 1, 'b:G:0:b': 2 });
  assert.ok(D().clash); assert.equal(D().next, 'b'); assert.equal(D().phase, 'bid'); assert.equal(g.forbidden(D(), 'b'), 2);
  st.set({ 'b:G:0:b': 1, 'w:G:0:a': 2, 'w:G:0:b': 2 }); assert.ok(D().mismatch); assert.equal(D().phase, 'count'); assert.equal(D().closed, false);
});
test('el magatzem convergeix amb missatges desordenats, repetits i perduts', () => {
  for (let s = 1; s < 60; s++) {
    let x = s * 991; const R = k => (x = (x * 48271) % 2147483647) % k;
    const D = ['a','b','c','d'].map(i => new Store(i)), msgs = []; D.forEach(d => (d.onLocal = m => msgs.push(m)));
    for (let i = 0; i < 80; i++) { D[R(4)].set({ ['k' + R(9)]: R(5) }); if (msgs.length && R(2)) D[R(4)].merge(msgs[R(msgs.length)]); }
    D.forEach(a => D.forEach(b => a.merge(b.dump())));
    for (const d of D) { assert.equal(d.hash(), D[0].hash()); assert.deepEqual([...d.m].sort(), [...D[0].m].sort()); }
  }
});

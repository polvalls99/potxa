import test from 'node:test'; import assert from 'node:assert/strict';
import * as g from '../js/game.js'; import { Store } from '../js/store.js';
const cfg = o => ({ ...g.DEFAULT_CFG, ...o });
test('rondes segons jugadors i baralla', () => {
  assert.deepEqual(g.buildRounds(cfg(), 5), [1,1,1,1,1,2,3,4,5,6,7,8,8,8,8,8,7,6,5,4,3,2,1]);
  assert.deepEqual(g.buildRounds(cfg({ shape: 'tornada' }), 4), [1,2,3,4,5,6,7,8,9,10,9,8,7,6,5,4,3,2,1]);
  assert.deepEqual(g.buildRounds(cfg({ shape: 'anada', deck: 36 }), 6), [1,2,3,4,5,6]);
  assert.deepEqual(g.buildRounds(cfg({ shape: 'mida', custom: '1, 3 5-9 99' }), 4), [1,3,5,9]);
  for (let n = 2; n <= 8; n++) for (const deck of [36,40,48]) for (const shape of ['classica','anada','tornada']) for (const max of [0,1,2,5])
    for (const c of g.buildRounds(cfg({ deck, shape, max }), n)) assert.ok(c >= 1 && c * n <= deck);
});
test('puntuació', () => {
  const s = (o, ...a) => g.score(cfg(o), ...a);
  assert.equal(s({}, 5, 2, 2), 20); assert.equal(s({}, 5, 0, 0), 10); assert.equal(s({}, 5, 3, 1), -10); assert.equal(s({}, 5, 0, 2), -10);
  assert.equal(s({ full: 2 }, 5, 5, 5), 70); assert.equal(s({ full: 100 }, 6, 6, 6), 100); assert.equal(s({ full: 100 }, 4, 4, 4), 30);
  assert.equal(s({ oros: 2 }, 5, 1, 1, 'oros'), 30); assert.equal(s({ oros: 2 }, 5, 1, 2, 'oros'), -10); assert.equal(s({ oros: 2 }, 5, 1, 1, 'copa'), 15);
  assert.ok(Object.is(s({ miss: 0 }, 5, 1, 2), 0));
});
function play(seed, n, c) { // partida sencera a l'atzar comparada amb un càlcul a part
  let x = seed; const R = k => (x = (x * 48271) % 2147483647) % k;
  const st = new Store('a'), order = Array.from({ length: n }, (_, i) => 'p' + i), seq = g.buildRounds(c, n);
  st.set({ game: { id: 'G', order, seq, cfg: c, dealer: R(n) } });
  const D = () => g.deriveGame(st.get('game'), st.get), exp = Object.fromEntries(order.map(p => [p, 0]));
  for (let r = 0; r < seq.length; r++) {
    let G = D(); assert.equal(G.current, r); assert.equal(G.round.phase, 'bid'); const bid = {};
    for (let i = 0; i < n; i++) {
      G = D(); const p = G.round.next; assert.equal(p, G.round.turn[i]); const f = g.forbidden(G.round, p);
      if (i < n - 1) assert.equal(f, null); else assert.equal(p, G.round.dealer);
      let b; do b = R(seq[r] + 1); while (b === f); bid[p] = b; st.set({ [`b:G:${r}:${p}`]: b });
    }
    G = D(); assert.equal(G.round.phase, 'play'); if (g.hookOn(c, seq[r])) assert.notEqual(G.round.sumB, seq[r]);
    const won = Object.fromEntries(order.map(p => [p, 0]));
    for (let k = 0; k < seq[r]; k++) { assert.equal(D().round.canClose, false); const p = order[R(n)]; won[p]++; st.set({ [`w:G:${r}:${p}`]: won[p] }); }
    assert.equal(D().round.canClose, true); st.set({ [`c:G:${r}`]: true });
    for (const p of order) exp[p] += won[p] === bid[p] ? c.hit + c.per * won[p] : -c.miss * Math.abs(won[p] - bid[p]);
    assert.deepEqual(D().totals, exp);
  }
  const G = D(); assert.ok(G.over); g.awards(G); assert.equal(Math.min(...Object.values(G.ranks)), 1); return [st, D];
}
test('300 partides senceres a l’atzar', () => { for (let i = 1; i <= 300; i++) play(i * 7919, 2 + i % 7, cfg({ shape: ['classica','anada','tornada'][i % 3], hook: ['sempre','mes1','mai'][i % 3] })); });
test('reobrir una ronda antiga i corregir-la', () => {
  const [st, D] = play(77, 4, cfg()); const t = D().totals;
  st.set({ 'c:G:3': false }); assert.equal(D().current, 3); assert.equal(D().over, false);
  st.set({ 'c:G:3': true }); assert.deepEqual(D().totals, t);
});
test('dos mòbils alhora fan quadrar la suma: torna a demanar qui reparteix', () => {
  const st = new Store('a'); st.set({ game: { id: 'G', order: ['a','b'], seq: [3], cfg: cfg(), dealer: 1 }, 'b:G:0:a': 1, 'b:G:0:b': 2 });
  const R = g.deriveGame(st.get('game'), st.get).round; assert.ok(R.clash); assert.equal(R.next, 'b'); assert.equal(R.phase, 'bid'); assert.equal(g.forbidden(R, 'b'), 2);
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

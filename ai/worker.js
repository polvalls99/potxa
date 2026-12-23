import { loadNet, find, read, match, patch, fit, pack, unpack, N } from './core.js';
const get = async f => { const r = await fetch(new URL(f, import.meta.url)); if (!r.ok) throw new Error(f); return r.arrayBuffer(); };
const net = Promise.all([get('cards.wasm'), get('cards.bin')]).then(([a, b]) => loadNet(a, b));
let deck = [];
net.then(() => postMessage({ ready: true }), e => postMessage({ error: String(e) }));
const tpl = l => l.map((t, i) => ({ i, r: t.r, d: unpack(t.d) }));
// d: imatge petita per trobar les cartes; big: la mateixa en gran per mirar-se-les de prop
onmessage = async e => {
  const m = e.data; if (m.deck) { deck = tpl(m.deck); return; }
  const n = await net, img = m.big || m.d, S = m.big ? m.S : N; let pts;
  if (m.learn) { // aprenent la baralla: mostra de cada carta i si ja la tenia
    const had = tpl(m.learn); pts = find(n, m.d); for (const p of pts) { const f = fit(img, S, p); p.f = { x: f.x, y: f.y, a: f.a, l: f.l }; p.d = pack(patch(img, S, f)); p.q = had.length ? match(img, S, { ...f, c: undefined }, had) : { s: 0 }; }
  } else pts = read(n, m.d, img, S, deck, m.seen, { turn: false });
  for (const p of pts) delete p.alt;
  postMessage({ id: m.id, pts });
};

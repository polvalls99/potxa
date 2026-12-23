import { loadNet, match, patch, pack, unpack, N } from './core.js';
const get = async f => { const r = await fetch(new URL(f, import.meta.url)); if (!r.ok) throw new Error(f); return r.arrayBuffer(); };
const net = Promise.all([get('cards.wasm'), get('cards.bin')]).then(([a, b]) => loadNet(a, b));
let deck = [];
net.then(() => postMessage({ ready: true }), e => postMessage({ error: String(e) }));
// d: imatge petita per trobar les cartes; big: la mateixa en gran per comparar-les amb la baralla de casa
onmessage = async e => {
  const m = e.data; if (m.deck) { deck = m.deck.map(t => ({ r: t.r, d: unpack(t.d) })); return; }
  const n = await net, pts = n(m.d, m.fine), img = m.big || m.d, S = m.big ? m.S : N;
  if (m.learn) { for (const p of pts) p.d = pack(patch(img, S, p)); } // de moment, només la mostra; la carta la diu qui fa la foto
  else if (deck.length) for (const p of pts) {
    const q = match(img, S, p, deck, !m.fine), lim = m.fine ? .7 : .62;
    if (q.s > lim) { p.c = q.r; p.s = q.s < lim + .08 || q.gap < .05 ? .5 : 1; } else { p.s = q.s > lim - .08 ? .5 : 1; p.c = 0; } // no s'assembla a cap de les que valen punts
  }
  postMessage({ id: m.id, pts });
};

import { loadNet, match, patch, fit, pack, unpack, N } from './core.js';
const get = async f => { const r = await fetch(new URL(f, import.meta.url)); if (!r.ok) throw new Error(f); return r.arrayBuffer(); };
const net = Promise.all([get('cards.wasm'), get('cards.bin')]).then(([a, b]) => loadNet(a, b));
let deck = [];
net.then(() => postMessage({ ready: true }), e => postMessage({ error: String(e) }));
// d: imatge petita per trobar les cartes; big: la mateixa en gran per comparar-les amb la baralla de casa
onmessage = async e => {
  const m = e.data; if (m.deck) { deck = m.deck.map((t, i) => ({ i, r: t.r, d: unpack(t.d) })); return; }
  const n = await net, pts = n(m.d, m.fine || deck.length > 0), img = m.big || m.d, S = m.big ? m.S : N;
  if (m.learn) { for (const p of pts) p.d = pack(patch(img, S, fit(img, S, p))); } // de moment, només la mostra; la carta la diu qui fa la foto
  else if (deck.length) {
    for (const p of pts) {
      const f = fit(img, S, p); let q = match(img, S, f, deck, true); if (m.fine || q.s > .5) q = match(img, S, f, deck); // primer una ullada, i a fons si s'hi assembla
      if (q.s > .7) { p.c = q.r; p.i = q.i; p.m = q.s; p.s = (q.s > .78 && q.gap > .05) || q.gap > .15 ? 1 : .5; } else { p.s = q.s > .62 ? .5 : 1; p.c = 0; } // no s'assembla a cap de les que valen punts
    }
    // cada carta és única a la baralla: si en surten dues d'iguals, la bona és la que s'hi assembla més
    for (const p of pts) if (p.i !== undefined && pts.some(q => q !== p && q.i === p.i && q.m > p.m)) { p.c = 0; p.s = .5; p.i = undefined; }
  }
  postMessage({ id: m.id, pts });
};

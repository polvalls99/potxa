import { loadNet } from './core.js';
const get = async f => { const r = await fetch(new URL(f, import.meta.url)); if (!r.ok) throw new Error(f); return r.arrayBuffer(); };
const net = Promise.all([get('cards.wasm'), get('cards.bin')]).then(([a, b]) => loadNet(a, b));
net.then(() => postMessage({ ready: true }), e => postMessage({ error: String(e) }));
// d: imatge petita per trobar les cartes; big: la mateixa en gran per mirar-se-les de prop
onmessage = async e => { const m = e.data, n = await net; postMessage({ id: m.id, pts: n.read(new Uint8Array(m.d), new Uint8Array(m.big)) }); };

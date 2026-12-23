import { loadNet } from './core.js';
const get = async f => { const r = await fetch(new URL(f, import.meta.url)); if (!r.ok) throw new Error(f); return r.arrayBuffer(); };
const net = Promise.all([get('cards.wasm'), get('cards.bin')]).then(([a, b]) => loadNet(a, b));
net.then(() => postMessage({ ready: true }), e => postMessage({ error: String(e) }));
onmessage = async e => { const t = performance.now(), n = await net; postMessage({ id: e.data.id, pts: n(e.data.d, e.data.fine), ms: performance.now() - t }); };

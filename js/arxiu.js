// Desa l'historial en aquest aparell i el posa en comú amb els altres de la sala. Només es passen partides on surten com a mínim dos dels qui juguen ara:
// així a casa tothom acaba amb el mateix historial i, jugant amb una altra colla, no s'hi barreja el d'uns amb el dels altres.
import { mem } from './net.js';
import { bona, clau, entrada } from './historial.js';
const MAX = 600;
let l = mem.get('historial', []).filter(bona), fora = new Set(mem.get('historial.fora', []));
const desa = () => { l.sort((a, b) => a.t - b.t); l = l.slice(-MAX); mem.set('historial', l); };
export const partides = () => l;
export function apunta(e) { const i = l.findIndex(q => q.id === e.id); if (fora.has(e.id) || (i >= 0 && JSON.stringify(l[i]) === JSON.stringify(e))) return; if (i >= 0) l[i] = e; else l.push(e); desa(); }
export function desapunta(id) { if (l.some(q => q.id === id)) { l = l.filter(q => q.id !== id); desa(); } }
let avisa = null; // a la sala oberta, si n'hi ha
export function esborra(ids) { let c = false; for (const id of ids) if (typeof id === 'string' && !fora.has(id)) { fora.add(id); c = true; } if (!c) return; l = l.filter(q => !fora.has(q.id)); mem.set('historial.fora', [...fora].slice(-300)); desa(); avisa?.(); dispatchEvent(new Event('potxa:draw')); }

// La partida d'aquesta sala: s'apunta quan acaba i, si es desfà o es continua, es treu fins que torni a acabar.
export function segueix(room) { const G = room.G; if (!G) return; const g = room.store.get('game'), e = entrada(G, room.P, g.t || 0, g.seq.length); if (e) apunta(e); else desapunta(G.id); }

export function lligaHist(room) {
  let k = '', tm; const net = room.net, vistes = new Map(), nostres = () => { const N = new Set(room.players.map(p => clau(p.n))); return l.filter(e => e.id !== room.G?.id && e.j.filter(q => N.has(clau(q.n))).length > 1); };
  const demana = () => net.send({ k: 'gq', i: l.map(e => e.id), x: [...fora].slice(-300) });
  const mira = () => { const q = [...net.peers.keys()].sort().join() + '|' + room.players.map(p => p.n).join(); if (q === k) return; k = q; clearTimeout(tm); if (net.peers.size && room.players.length > 1) tm = setTimeout(demana, 1500); };
  net.onHist = o => {
    if (Array.isArray(o.x)) esborra(o.x.slice(0, 300));
    if (o.k === 'gq' && Array.isArray(o.i)) { const T = new Set(o.i); setTimeout(() => { const m = nostres().filter(e => !T.has(e.id) && Date.now() - (vistes.get(e.id) ?? 0) > 4000); for (let i = 0; i < m.length; i += 50) { const c = m.slice(i, i + 50); c.forEach(e => vistes.set(e.id, Date.now())); net.send({ k: 'g', l: c }); } }, Math.random() * 700); }
    if (o.k === 'g' && Array.isArray(o.l)) { let c = false; for (const e of o.l.slice(0, 50)) if (bona(e)) { vistes.set(e.id, Date.now()); if (e.id !== room.G?.id && !l.some(q => q.id === e.id)) { apunta(e); c = true; } } if (c) dispatchEvent(new Event('potxa:draw')); }
  };
  avisa = demana; const a = net.sub(mira), b = room.store.sub(() => { segueix(room); mira(); }); segueix(room); mira();
  return () => { a(); b(); clearTimeout(tm); if (avisa === demana) avisa = null; };
}

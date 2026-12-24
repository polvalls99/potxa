// Les baralles que coneix la càmera. Cada aparell guarda les que ha vist, i cada partida en fa servir una, la mateixa per a tothom.
// Una baralla: { v: versió del lector, t: instant en què es va aprendre (la identifica), l: [[número o 0, empremta], …] }. El nom viatja amb la sala.
import { mem } from './net.js';
import { RANKS } from './game.js';
import { L as SERIE } from '../ai/fournier.js';
export const V = 4, LEN = 544;
const bona = d => d?.v === V && Number.isFinite(d.t) && Array.isArray(d.l) && d.l.length > 0 && d.l.length <= 48 && d.l.every(q => (q[0] === 0 || RANKS.some(r => r[0] === q[0])) && typeof q[1] === 'string' && q[1].length === LEN);
// La de sèrie: la Fournier de tota la vida, ja apresa. La tenen tots els aparells i és la que surt si no se'n tria cap altra.
export const FOURNIER = { v: V, t: 1, n: 'Fournier', l: SERIE };
const seves = () => mem.get('baralles', []).filter(d => d.v === V && d.t !== 1);
export const totes = () => [FOURNIER, ...seves()];
export const una = t => totes().find(d => d.t === t);
export function guarda(d, n) { if (!bona(d) || d.t === 1) return false; const l = seves(), v = l.find(q => q.t === d.t); mem.set('baralles', [{ v: V, t: d.t, l: d.l, n: String(n || v?.n || nomLliure()).slice(0, 20) }, ...l.filter(q => q.t !== d.t)].slice(0, 10)); return true; }
export const treu = t => mem.set('baralles', seves().filter(d => d.t !== t));
export const nomLliure = () => { const l = totes().map(d => d.n); let i = 2; while (l.includes('Baralla ' + i)) i++; return 'Baralla ' + i; };

// Lliga una sala amb la seva baralla: qui la té l'ofereix i qui no la té la demana.
export function lliga(room, canvi) {
  let feta = null, tm, ara; const net = room.net;
  const mira = () => {
    const b = room.store.get('baralla'); clearInterval(tm); if (b?.t > 1) { const d = una(b.t); if (d && d.n !== b.n) guarda(d, b.n); if (d && feta !== b.t) { feta = b.t; net.sendDeck({ v: V, t: d.t, l: d.l }); } tm = d ? 0 : setInterval(() => net.send({ k: 'bq', t: b.t }), 2500); if (!d) net.send({ k: 'bq', t: b.t }); }
    if (ara !== (b?.t ?? 0) + ':' + !!una(b?.t)) { ara = (b?.t ?? 0) + ':' + !!una(b?.t); canvi(); }
  };
  net.onDeck = d => { const b = room.store.get('baralla'); if (b && d?.t === b.t && !una(d.t) && guarda(d, b.n)) mira(); };
  net.onAsk = t => { const b = room.store.get('baralla'); if (b?.t === t && una(t)) { clearTimeout(net.resp); net.resp = setTimeout(() => net.sendDeck({ v: V, t, l: una(t).l }), Math.random() * 400); } };
  const fora = room.store.sub(() => { const b = room.store.get('baralla'); if (JSON.stringify(b) !== mira.b) { mira.b = JSON.stringify(b); mira(); } }); mira.b = JSON.stringify(room.store.get('baralla')); mira();
  return () => { fora(); clearInterval(tm); };
}

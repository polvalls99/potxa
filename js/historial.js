// L'historial de sempre: què es desa de cada partida i què en surt. Funcions pures; de desar-ho i passar-ho entre aparells se n'encarrega arxiu.js.
import { stats } from './game.js';

// La mateixa persona, sala rere sala, és qui porta el mateix nom. Tant se val si amb accents, majúscules, emojis o un sobrenom darrere d'una coma: «Nil ⛷️» és en Nil i «Jordi, Boss», en Jordi.
const pla = n => String(n).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const clau = n => pla(n).split(',')[0].replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || pla(n);
// Les proves i les partides deixades a mitges no compten: cal haver jugat 5 rondes i almenys la meitat de les previstes.
export const compta = (jugades, previstes) => jugades >= 5 && jugades >= previstes / 2;

export function entrada(G, P, t, previstes) {
  if (!G?.over || !compta(G.played, previstes)) return null; const s = stats(G);
  return { id: G.id, t, r: G.played, j: G.order.map(p => ({ n: P[p]?.n || '?', s: G.totals[p], k: G.ranks[p], h: s[p].hits, b: s[p].best, m: s[p].topRound, o: s[p].over, u: s[p].under })) };
}
const nat = v => Number.isInteger(v) && Math.abs(v) < 1e5;
export const bona = e => !!e && typeof e.id === 'string' && e.id.length < 24 && Number.isFinite(e.t) && nat(e.r) && Array.isArray(e.j) && e.j.length > 1 && e.j.length <= 8 && e.j.every(q => typeof q.n === 'string' && q.n.length <= 24 && ['s', 'k', 'h', 'b', 'm', 'o', 'u'].every(c => nat(q[c])));

// Les corones de cadascú, de totes les partides que hi ha apuntades, i qui va guanyar l'última: { clau: { w, g, ult } }
export function palmares(l) {
  const o = {}; let u = null; for (const e of l) { if (!u || e.t > u.t) u = e; for (const q of e.j) { const a = o[clau(q.n)] ??= { w: 0, g: 0, ult: false }; a.g++; a.w += q.k === 1; } }
  for (const q of u?.j ?? []) if (q.k === 1) o[clau(q.n)].ult = true; return o;
}
export function resumeix(l) {
  const J = new Map(), rec = { punts: null, ronda: null, ratxa: null }, mes = (k, v, q, e) => { if (v > 0 && v > (rec[k]?.v ?? 0)) rec[k] = { v, n: q.n, t: e.t, id: e.id }; };
  for (const e of [...l].sort((a, b) => a.t - b.t)) for (const q of e.j) {
    const c = clau(q.n), a = J.get(c) ?? { c, n: q.n, g: 0, w: 0, h: 0, r: 0, s: 0, o: 0, u: 0 }; J.set(c, a);
    a.n = q.n; a.g++; a.w += q.k === 1; a.h += q.h; a.r += e.r; a.s += q.s; a.o += q.o; a.u += q.u;
    mes('punts', q.s, q, e); mes('ronda', q.m, q, e); mes('ratxa', q.b, q, e);
  }
  const j = [...J.values()].map(a => ({ ...a, enc: a.r ? a.h / a.r : 0 })).sort((a, b) => b.w - a.w || b.w / b.g - a.w / a.g || b.enc - a.enc || a.c.localeCompare(b.c));
  let k = 0; j.forEach((a, i) => { if (!i || a.w !== j[i - 1].w) k = i + 1; a.k = k; });
  // Els caràcters: només entre qui ha jugat prou i si algú destaca de debò
  const F = j.filter(a => a.g >= 3), dalt = (f, min) => { const o = F.map(a => [f(a), a]).sort((x, y) => y[0] - x[0]); return F.length > 1 && o[0][0] >= min && o[0][0] > o[1][0] ? { n: o[0][1].n, v: o[0][0] } : null; };
  return { j, n: l.length, rec, punteria: dalt(a => a.enc, .01), optimista: dalt(a => a.u / a.g, 1), golafre: dalt(a => a.o / a.g, 1) };
}

// Els moments importants: els pocs avisos que surten a la tele en el tram final i el resum d'abans del podi. Tot es calcula de la partida.
import { sentencia, sostre } from './sentencia.js';
import { t as _t, tr, llista } from './idioma.js';
const pts = n => `${n} ${n === 1 ? 'punt' : 'punts'}`, signe = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
const ORD = ['', 'primer lloc', 'segon lloc', 'tercer lloc', 'quart lloc', 'cinquè lloc', 'sisè lloc', 'setè lloc', 'vuitè lloc'];

// Abans de l'última ronda: qui encara pot atrapar el primer i què li cal
export function final(G) {
  if (G.over || G.current !== G.rounds.length - 1 || !G.played) return null; const { cfg, totals: T, order } = G, n = order.length, c = G.round.cards;
  const top = Math.max(...order.map(p => T[p])), caps = order.filter(p => T[p] === top), abast = sostre(cfg, c, n); // el millor resultat possible contra el pitjor del primer
  return { caps, top, l: order.filter(p => T[p] < top && top - T[p] <= abast).sort((a, b) => T[b] - T[a]).map(p => ({ p, d: top - T[p], facil: top - T[p] < cfg.hit + cfg.miss })) };
}
// El que s'anuncia a la tele en començar una ronda: que la partida està gairebé sentenciada i que ja és oficial, cada cosa quan passa i un sol cop (`dit`: { p, segur });
// si no, que queden tres rondes i va just, i l'última ronda.
export function anunci(G, nom, dit) {
  if (!G || G.over || !G.played) return null; const N = G.rounds.length, falten = N - G.played, F = final(G), X = sentencia(G);
  if (X && dit?.p === X.p && (dit.segur || !X.segur)) return null; // ja s'ha dit
  if (X) return { k: 'final', sentencia: { p: X.p, segur: X.segur }, p: [X.p], titol: X.segur ? 'Ja és oficial' : 'Gairebé sentenciada', text: X.segur ? _t`${nom(X.p)} ja no es pot atrapar: va ${pts(X.d)} per davant i només se'n poden retallar ${X.max}` : falten === 1 ? _t`${nom(X.p)} va ${pts(X.d)} per davant i només queda 1 ronda` : _t`${nom(X.p)} va ${pts(X.d)} per davant i només queden ${falten} rondes`, l: [] };
  if (F) {
    const cap = llista(F.caps.map(nom));
    return { k: 'final', p: F.caps, titol: 'Ronda decisiva', text: F.caps.length > 1 ? _t`${cap}, empatats a ${F.top}` : _t`${cap} va al davant amb ${pts(F.top)}`, l: F.l.slice(0, 3).map(q => ({ p: q.p, d: q.d, text: q.facil && F.caps.length === 1 ? _t`Si la clava i ${cap} falla, passa al davant` : _t`Ha de treure ${pts(q.d + 1)} més que ${cap}` })) };
  }
  if (falten === 3 && N >= 8) {
    const s = [...G.order].sort((a, b) => G.totals[b] - G.totals[a]), top = G.totals[s[0]], a = s.filter(p => top - G.totals[p] <= 25); if (a.length < 2) return null;
    const d = top - G.totals[a[1]]; return { k: 'tram', p: a.slice(0, 3), titol: 'Queden 3 rondes', text: d ? _t`${llista([nom(a[0]), nom(a[1])])}, separats per ${pts(d)}` : _t`${llista([nom(a[0]), nom(a[1])])}, empatats`, l: [] };
  }
  return null;
}
// S'ha tancat una ronda del darrer terç i hi ha un primer nou, tot sol
export function relleu(G) {
  const r = G.played - 1; if (r < 1 || G.over || G.played <= G.rounds.length * 2 / 3) return null; const cap = i => { const T = G.rounds[i].tot, m = Math.max(...G.order.map(p => T[p])); return G.order.filter(p => T[p] === m); }, a = cap(r - 1), b = cap(r);
  return b.length === 1 && !a.includes(b[0]) ? b[0] : null;
}
const lloc = (G, r, p) => 1 + G.order.filter(q => G.rounds[r].tot[q] > G.rounds[r].tot[p]).length;
// El resum d'abans del podi: quatre escenes com a molt, i només les que tenen gràcia
export function resum(G, nom, record) {
  const N = G.played; if (!G.over || N < 4) return []; const out = [], W = G.order.filter(p => G.ranks[p] === 1), R = G.rounds.slice(0, N);
  let up = null; for (const p of G.order) for (let r = Math.min(2, N - 2); r < N - 1; r++) { const g = lloc(G, r, p) - G.ranks[p]; if (g > (up?.g ?? 1)) up = { p, g, r, de: lloc(G, r, p) }; }
  if (up) out.push({ k: 'remuntada', p: up.p, titol: 'La remuntada', gran: `${up.de}→${G.ranks[up.p]}`, text: _t`Després de la ronda ${up.r + 1} era al ${ORD[up.de]} i ha acabat ${G.ranks[up.p] === 1 ? 'guanyant' : _t`al ${ORD[G.ranks[up.p]]}`}` });
  let cop = null; R.forEach((q, r) => { for (const p of G.order) if (q.pts[p] > (cop?.v ?? 0)) cop = { p, v: q.pts[p], r, q }; });
  if (cop) out.push({ k: 'cop', p: cop.p, titol: 'El cop de la partida', gran: signe(cop.v), text: _t`Ronda ${cop.r + 1}: ${cop.q.bids[cop.p] === cop.q.won[cop.p] ? cop.q.bids[cop.p] === 0 ? 'en va demanar cap i ho va clavar' : cop.q.bids[cop.p] === 1 ? 'en va demanar 1 i la va clavar' : _t`en va demanar ${cop.q.bids[cop.p]} i les va clavar` : 'amb bones cartes'}` });
  let mal = null; R.forEach((q, r) => { for (const p of G.order) { const d = Math.abs(q.bids[p] - (q.won[p] ?? 0)); if (d > (mal?.d ?? 1)) mal = { p, d, r, b: q.bids[p], w: q.won[p] ?? 0, v: q.pts[p] }; } });
  if (mal) out.push({ k: 'aposta', p: mal.p, titol: 'La pitjor aposta', gran: signe(mal.v), text: _t`Ronda ${mal.r + 1}: ${mal.b ? _t`en va demanar ${mal.b}` : 'no en volia cap'} i ${mal.w ? _t`en va fer ${mal.w}` : 'no en va fer cap'}` });
  if (W.length === 1) {
    const w = W[0]; let r = N - 1; while (r >= 0 && G.order.every(q => q === w || R[r].tot[w] > R[r].tot[q])) r--; r++; // d'aquí al final, sempre al davant
    out.push({ k: 'decisiva', p: w, titol: r <= 1 ? 'De cap a cap' : 'La ronda decisiva', gran: r <= 1 ? String(G.totals[w]) : _t`${r + 1}a`, text: r <= 1 ? 'Primer lloc des del començament fins al final' : r === N - 1 ? 'Ho ha guanyat a l\'última ronda' : _t`Agafa el primer lloc a la ronda ${r + 1} i ja no el deixa anar` });
    if (record) out.push({ k: 'record', p: w, titol: 'Rècord de sempre', gran: String(G.totals[w]), text: _t`Mai ningú havia fet tants punts en una partida. L'anterior: ${record.v}, de ${record.n}` });
  }
  return out;
}

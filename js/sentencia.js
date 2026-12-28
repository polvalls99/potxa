// Quan una partida ja està decidida. Oficialment, quan ni fent-ho tot bé el segon i tot malament el primer s'atrapen: es calcula amb les rondes, les cartes i els jugadors que hi ha.
// Però aquest límit (endur-se els quatre asos de cop) gairebé mai passa i només es compleix al final de tot. Per saber si a la pràctica ja està, es juguen milers de finals possibles amb les rondes que queden i es mira en quants algú atrapa el primer.
import { maxPoints, score, wantsPoints } from './game.js';
const FINALS = 4000, LLINDAR = .01, FORT = { 1: 12, 3: 11, 12: 10, 11: 9, 10: 8 }; // sentenciada: l'atrapen en menys d'1 de cada 100 finals
const ENCERT = { primer: .5, altres: .7 }; // a favor dels que van darrere, per no dir-ho abans d'hora

// El màxim absolut que es pot retallar en una ronda de `c` cartes
export const sostre = (cfg, c, n) => { const k = Math.max(1, cfg.trump ? cfg.oros : 1, cfg.trump ? cfg.copes : 1), b = (cfg.hit + cfg.per * c) * k; return Math.max(b, cfg.full && c >= 5 ? (cfg.full === 100 ? 100 : b * 2) : 0) + (cfg.cp === 'no' ? 0 : maxPoints(cfg, c * n) * k) + cfg.miss * c * k; };

let clau = '', valor = 1;
// La part dels finals en què algú atrapa (o empata) el primer. Sempre surt el mateix amb la mateixa partida.
export function opcions(G) {
  const { cfg, order, totals } = G, n = order.length, T = order.map(p => totals[p]), top = Math.max(...T), cap = T.indexOf(top), queden = G.rounds.slice(G.played).map(r => r.cards);
  if (T.filter(t => t === top).length > 1) return 1; const id = JSON.stringify([T, queden, cfg]); if (id === clau) return valor;
  let x = 48271; const R = () => (x = x * 48271 % 2147483647) / 2147483647;
  const M = []; for (let s = 0; s < 4; s++) for (let v = 1; v <= 12; v++) if (cfg.deck === 48 || (v !== 8 && v !== 9)) M.push([s, FORT[v] ?? v - 2, [1, 3, 10, 11, 12].includes(v) ? cfg['v' + v] : 0]);
  let mal = 0;
  for (let f = 0; f < FINALS; f++) {
    const S = [...T];
    for (const c of queden) {
      const W = Array(n).fill(0), P = Array(n).fill(0), tr = R() * 4 | 0; let k = M.length, surt = R() * n | 0;
      for (let b = 0; b < c; b++) {
        let g = 0, m = -1, pal = -1, v = 0;
        for (let i = 0; i < n; i++) { const j = R() * k | 0, q = M[j]; M[j] = M[--k]; M[k] = q; if (!i) pal = q[0]; const z = q[1] + (q[0] === tr ? 40 : q[0] === pal ? 20 : 0); if (z > m) { m = z; g = i; } v += q[2]; }
        surt = (surt + g) % n; W[surt]++; P[surt] += v;
      }
      for (let i = 0; i < n; i++) { const w = W[i], b = R() < (i === cap ? ENCERT.primer : ENCERT.altres) ? w : w === 0 ? 1 : w === c || R() < .5 ? w - 1 : w + 1; S[i] += score(cfg, c, b, w, cfg.trump ? ['oros', 'copa', 'espasa', 'basto'][tr] : null, wantsPoints(cfg, b, w) ? P[i] : 0); }
    }
    if (S.some((s, i) => i !== cap && s >= S[cap])) mal++;
  }
  clau = id; return valor = mal / FINALS;
}
// null si encara hi ha partida. `segur`: oficial, el pitjor cas del primer contra el millor del segon (`max` punts) no arriba. Si no, és que a la pràctica ja està;
// això només es diu a les tres últimes rondes, perquè abans encara no ve de gust sentir-ho.
export function sentencia(G) {
  if (!G || G.over || !G.played) return null; const q = G.rounds.slice(G.played);
  const l = [...G.order].sort((a, b) => G.totals[b] - G.totals[a]), d = G.totals[l[0]] - G.totals[l[1]]; if (!d) return null;
  const max = q.reduce((a, r) => a + sostre(G.cfg, r.cards, l.length), 0), segur = d > max;
  return segur || (q.length <= 3 && opcions(G) < LLINDAR) ? { p: l[0], d, segur, max } : null;
}

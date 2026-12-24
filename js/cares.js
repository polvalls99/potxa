// Qui és cadascú: el nom, el personatge o la foto i el color de cada jugador, perquè a la partida següent, encara que sigui d'aquí a un mes, surti tot igual.
// Ho guarden tots els aparells de la sala: si el mòbil d'algú ho ha perdut (l'iPhone esborra el que fa una setmana que no es fa servir), li ho torna un altre.
import { mem } from './net.js';
import { clau } from './historial.js';
import { foto } from './fotos.js';
const llegeix = () => { const o = {}; for (const [k, v] of Object.entries(mem.get('cares', {}))) o[clau(k)] = { n: v.n ?? k, ...v }; return o; };
export const coneguda = n => llegeix()[clau(n)];
export function recorda(P) { const l = llegeix(), k = clau(P.n), v = { n: P.n, e: P.e, f: P.f ?? null, c: P.c0 ?? P.c }; if (JSON.stringify(l[k]) === JSON.stringify(v)) return; delete l[k]; l[k] = v; mem.set('cares', Object.fromEntries(Object.entries(l).slice(-24))); }
// Per a l'historial: { clau del nom: jugador que es pot dibuixar }
export const galeria = () => Object.fromEntries(Object.entries(llegeix()).map(([k, v]) => [k, { ...v, img: foto(v.f) }]));
// El de casa: qui fa servir aquest mòbil
export const jo = () => mem.get('jo', null);
export const socJo = n => mem.set('jo', n);

// A la sala: es recorden els que ja tenen cara triada i es posa la seva als que acaben d'entrar amb una de provisional (a: 1)
export function lligaCares(room) {
  const T = new Map(), mira = () => { for (const p of room.players) if (!p.a) recorda(p); else if (!T.has(p.id) && coneguda(p.n)) T.set(p.id, setTimeout(() => { const q = room.P[p.id]; if (q?.a && !q.x) room.editPlayer(p.id, { ...room.vestit(p.n, p.id), a: null }); }, Math.random() * 500)); };
  const f = room.store.sub(mira); mira(); return () => { f(); T.forEach(clearTimeout); };
}

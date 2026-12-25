// Els textos de l'app s'escriuen en català i es tradueixen en pintar-los, frase per frase, amb el diccionari de cada idioma (es.js).
// Sense DOM: també serveix per a la lògica del joc i els tests de Node. La part de les plantilles és a plantilla.js.
import { ES } from './es.js';
const DIC = { ca: null, es: ES }; let ara = 'ca'; export const IDIOMES = [['ca', 'Català'], ['es', 'Castellano']];
export const noms = new Set(); // els noms dels jugadors no es tradueixen mai, encara que algú es digui «Rei»
export const idioma = () => ara; export function posaIdioma(l) { const n = l in DIC ? l : 'ca', canvi = n !== ara; ara = n; return canvi; }
// La tria d'aquest aparell. A la tele, a més, és la de la sala: els mòbils que no n'han triat cap la segueixen.
export function triaIdioma(l, sala) { sala?.store.set({ idioma: l }); dispatchEvent(new CustomEvent('potxa:idioma', { detail: l })); }
const troba = k => { const v = DIC[ara]; if (Object.hasOwn(v, k)) return v[k]; globalThis.__falten?.add(k); };
// Un text solt: tal qual o, si porta números («5 cartes»), amb els números fora
export function tr(s) {
  if (ara === 'ca' || typeof s !== 'string' || !s || noms.has(s)) return s; const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), k = m[2]; if (!k) return s;
  let v = troba(k); if (v === undefined && /\d/.test(k)) { const n = []; v = troba(k.replace(/\d+/g, d => { n.push(d); return '{}'; })); if (v !== undefined) v = omple(v, n); }
  return v === undefined ? s : m[1] + v + m[3];
}
const omple = (v, l) => { let i = 0; return v.replace(/\{\}/g, () => l[i++] ?? ''); };
// Una frase amb coses al mig: t`Ronda ${a} de ${b}` es busca com a «Ronda {} de {}»
export function t(s, ...v) { const l = v.map(tr); if (ara === 'ca') return String.raw({ raw: s }, ...l); const k = s.join('{}'), m = /^(\s*)([\s\S]*?)(\s*)$/.exec(k), x = troba(m[2]); return x === undefined ? String.raw({ raw: s }, ...l) : m[1] + omple(x, l) + m[3]; }
// «Pol, Nil i Irene», «Pol, Nil e Irene»
export const conj = seguent => (ara === 'es' ? (/^h?i(?![ae])/i.test(seguent ?? '') ? ' e ' : ' y ') : ' i ');
export const llista = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + conj(l.at(-1)) + l.at(-1));
export { troba as _troba };

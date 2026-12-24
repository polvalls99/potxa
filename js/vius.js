// Els personatges, vius: parpellegen, pensen, compten, ho celebren (cadascú a la seva manera) o s'enfonsen.
// Tot són transformacions CSS (css/vius.css). Una foto es mou igual, però no parpelleja.
import { html, svg, nothing } from '../vendor/lit.js';
import { GENT } from './personatges.js';
import { cara } from './icons.js';
const par = (y, d = 8, r = 2.9, r2 = r) => [[32 - d, y, r, r2], [32 + d, y, r, r2]];
// Ulls que són un forat: els tapa una parpella del mateix color
const FORATS = {
  rei: par(38), pirata: [[42, 41, 3, 3]], robot: par(30.5, 9.75, 7.6), alien: par(34.5, 10.5, 9), fantasma: par(28, 9, 4, 6), diable: par(32.8, 9, 7, 5), vampir: par(43, 8, 2.7), cavaller: par(32.8, 10.5, 7.6, 3), viking: par(42), detectiu: [[22, 41, 3, 3]], cuiner: par(42),
  cowboy: par(45, 7, 2.5), calavera: par(29, 11, 7), bruixa: par(44, 7, 2.6), pallasso: par(31, 9, 2.8), tio: par(41, 8, 2.7), gat: par(34, 11, 4, 5.5), gos: par(27, 7), guineu: par(30, 10, 3), os: par(30, 10, 3), panda: par(33.5, 9.5, 2.3), conill: par(41, 10), pop: par(28, 8, 4),
  granota: par(15, 16, 5), lleo: par(30, 6.5, 2.5), tauro: par(31, 11, 3), dino: [[39, 23, 4.6, 4.6]], ratpenat: par(26, 4.5, 2), drac: par(30, 9, 6.5, 5), cargol: [[9.5, 25, 2.2, 2.2]], porc: par(27, 10, 3),
};
// Ulls que són una peça a part (quina): es mouen i miren
const NINES = { reina: 2, ninja: 1, monstre: 1, modern: 2, avi: 1, avia: 3, nena: 3, mussol: 1, mico: 3, pingui: 1 };
const BARRET = { rei: [0], reina: [0], pirata: [0], detectiu: [0, 1], cuiner: [0], cowboy: [0, 1], bruixa: [0, 1], viking: [0, 1], pallasso: [0] };
const ORELLES = { conill: [0, 1], gos: [0, 1], os: [0, 1], panda: [0, 1], mico: [0, 1], nena: [0, 1], cargol: [2, 3], pallasso: [1, 2] };
const FESTA = { gira: 'pallasso ninja monstre pirata modern', flota: 'fantasma astronauta alien', maquina: 'robot cavaller', vola: 'ratpenat drac mussol bruixa vampir', neda: 'tauro pop', mossega: 'dino lleo', llisca: 'cargol', balla: 'rei reina avi avia tio viking cowboy cuiner porc pingui detectiu' };
const COM = Object.fromEntries(Object.entries(FESTA).flatMap(([f, l]) => l.split(' ').map(k => [k, f])));
// La nuvolada: dues boletes que surten del cap, el núvol i els tres punts de qui rumia
const NUVOL = html`<svg class="bub" viewBox="-6 0 72 62" aria-hidden="true"><circle class="b1" cx="0" cy="57" r="3.2"/><circle class="b2" cx="9" cy="48" r="5"/><g class="nv"><circle cx="19" cy="26" r="12"/><circle cx="33" cy="16" r="14"/><circle cx="49" cy="22" r="13"/><circle cx="43" cy="31" r="11"/><circle cx="28" cy="31" r="11"/><g class="pt"><circle cx="22" cy="24" r="4.4"/><circle cx="34" cy="24" r="4.4"/><circle cx="46" cy="24" r="4.4"/></g></g></svg>`;
const memo = {};
const dibuix = k => (memo[k] ??= html`<svg class="em k-${k}" viewBox="0 0 64 64" aria-hidden="true">${GENT[k].slice(1).map((d, i) => svg`<path class="${NINES[k] === i ? 'ni' : BARRET[k]?.includes(i) ? 'ba' : ORELLES[k]?.includes(i) ? (ORELLES[k][0] === i ? 'or' : 'or b') : ''}" fill="currentColor" fill-rule="evenodd" d="${d}"/>`)}${(FORATS[k] ?? []).map(([x, y, a, b]) => svg`<ellipse class="pp" fill="currentColor" cx="${x}" cy="${y}" rx="${a + .6}" ry="${b + .6}"/>`)}</svg>`);
// estat: '' tranquil, 'pensa', 'compta', 'diu', 'festa', 'trist', 'cau', 'hola'
export const viu = (P, estat = '', i = 0) => html`<span class="per ${estat && 'e-' + estat} f-${P?.img ? 'salta' : COM[P?.e] ?? 'salta'}" style="--pi:${i}">${!P?.img && GENT[P?.e] ? dibuix(P.e) : cara(P)}${estat === 'pensa' ? NUVOL
  : estat === 'festa' ? html`<span class="esp" aria-hidden="true">${Array.from({ length: 10 }, (_, j) => html`<i style="--a:${j * 36 + (j % 2) * 9}deg;--l:${j % 2 ? 1 : .72}"></i>`)}</span>` : estat === 'trist' || estat === 'cau' ? html`<span class="gota" aria-hidden="true"></span>` : nothing}</span>`;

// Símbols plans d'una sola tinta: agafen el color del jugador o el del text del voltant.
import { html, unsafeSVG } from '../vendor/lit.js';
import { GENT } from './personatges.js';
const cer = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const GEO = {
  oros: cer(32, 32, 28) + cer(32, 32, 18) + cer(32, 32, 9),
  copa: 'M5 7h54a27 27 0 01-54 0zM28 34h8v14h-8zM12 59a20 12 0 0140 0z',
  espasa: 'M32 2l10 11v27H22V13zM10 44h44v7H10zM28 51h8v11h-8z',
  basto: 'M22 12a10 10 0 0120 0l4 38a14 12 0 01-28 0z' + cer(32, 20, 3.4) + cer(30, 34, 3.4) + cer(34, 48, 3.4),
  sol: cer(32, 32, 14) + Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, p = (r, d) => `${(32 + r * Math.sin(a + d)).toFixed(1)} ${(32 - r * Math.cos(a + d)).toFixed(1)}`; return `M${p(18.5, -.3)}L${p(31, 0)}L${p(18.5, .3)}z`; }).join(''),
  lluna: 'M44 5a28 28 0 100 54 24 24 0 010-54z',
  peix: 'M3 32c10-19 32-19 43 0-11 19-33 19-43 0zM44 32l17-17v34z' + cer(15, 30, 3.2),
  gall: 'M8 30a11 11 0 0122 0h2a24 24 0 0026-24v28a24 24 0 01-24 24h-2A24 24 0 018 34zM8 24L1 30l7 5z' + cer(17, 28, 2.8) + 'M10 18a5 5 0 015-7 5 5 0 018 0 5 5 0 015 7z',
  castanya: 'M32 4c5 13 27 13 27 32 0 2 0 3-.5 5h-53C5 39 5 38 5 36 5 17 27 17 32 4zM8 46h48c-4 9-13 14-24 14S12 55 8 46z',
  bolet: 'M3 35a29 29 0 0158 0zM22 40h20l3 14a6 6 0 01-6 6H25a6 6 0 01-6-6z',
};
// Les cinc cartes que valen punts, sense pal: per sumar només compta el número.
const GF = { 1: cer(52, 82, 34) + cer(52, 82, 20), 3: cer(52, 46, 14) + cer(52, 82, 14) + cer(52, 118, 14), 12: 'M16 100V54l18 17 18-31 18 31 18-17v46zM16 107h72v13H16z', 11: 'M30 122c0-22 5-31 15-42L20 88 14 74l30-28V32l14 11a46 46 0 0130 43v36z' + cer(50, 60, 4), 10: 'M18 130a34 32 0 0168 0zM36 76h32v4a16 16 0 01-32 0zM26 70c0-19 12-30 28-30 15 0 25 9 25 22 0 5-2 8-5 8zM70 40c0-13 7-20 21-22 0 13-7 21-21 22z' };
const cache = {};
export const emblem = (k, cls = '') => (cache[k + cls] ??= html`<svg class="em ${cls}" viewBox="0 0 64 64" aria-hidden="true">${unsafeSVG(emblemRaw(k))}</svg>`);
export const emblemRaw = k => (GENT[k]?.slice(1) ?? [GEO[k] || GEO.oros]).map(d => `<path fill="currentColor" fill-rule="evenodd" d="${d}"/>`).join('');
// Un jugador: la seva cara si s'ha fet la foto i, si no, el personatge
export const cara = P => (P?.img ? html`<span class="em cara" style="--pc:${P.c}"><img alt="" src=${P.img}></span>` : emblem(P?.e));
const cn = {}, NOM = { 1: 'As', 3: 'Tres', 12: 'Rei', 11: 'Cavall', 10: 'Sota' };
export const carta = n => (cn[n] ??= html`<svg class="carta" viewBox="0 0 104 160" role="img" aria-label="${NOM[n]}">${unsafeSVG(`<rect class="cf" x=".7" y=".7" width="102.6" height="158.6"/><path class="cg" fill-rule="evenodd" d="${GF[n]}"/><g class="cg" font-size="26" font-weight="700" style="font-stretch:78%"><text x="9" y="29">${n}</text><text x="9" y="29" transform="rotate(180 52 80)">${n}</text></g>`)}</svg>`);

const L = {
  play: '<path d="M7 4h7l5 5v11H7z"/><path d="M10 13h6M10 16h4"/>', chart: '<path d="M4 19V5M4 19h16M7 15l4-5 3 3 5-7"/>',
  sheet: '<path d="M5 4h14v16H5zM5 9h14M5 14h14M12 4v16"/>', room: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>', img: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="M4 17l5-4 3 2 4-5 4.5 5"/>', cam: '<path d="M4 8h4l1.5-3h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  tv: '<rect x="3" y="5" width="18" height="12" rx="1.5"/><path d="M8 21h8M12 17v4"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  check: '<path d="M5 13l5 5 9-12"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', left: '<path d="M14 6l-6 6 6 6"/>', right: '<path d="M10 6l6 6-6 6"/>', undo: '<path d="M8 5L4 9l4 4"/><path d="M4 9h10a5 5 0 010 10h-3"/>',
  sound: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9c1.5 2 1.5 4 0 6M18.5 7c3 3 3 7 0 10"/>', mute: '<path d="M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4"/>',
  music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>', nomusic: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/><path d="M3 3l18 18"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', pen: '<path d="M5 19l1-4L16 5l3 3L9 18z"/>', eye: '<path d="M3 12c4-7 14-7 18 0-4 7-14 7-18 0z"/><circle cx="12" cy="12" r="2.5"/>', all: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M3 19c0-6 10-6 10 0M13 15c3-2 8-1 8 4"/>',
  crown: '<path d="M4 18L3 7l5 4 4-7 4 7 5-4-1 11z" fill="currentColor"/>', cards: '<rect x="4" y="6" width="9" height="13" rx="1.5"/><path d="M9 6l1-2 9 3-4 12-2-.6"/>', menu: '<path d="M5 7h14M5 12h14M5 17h14"/>', up: '<path d="M6 14l6-6 6 6"/>', down: '<path d="M6 10l6 6 6-6"/>', gear: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
};
const c2 = {};
export const ico = k => (c2[k] ??= html`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${unsafeSVG(L[k])}</svg>`);

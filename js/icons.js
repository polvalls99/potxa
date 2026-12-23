// Emblemes dibuixats per a aquesta web, amb tinta plana i contorn gruixut.
import { html, unsafeSVG } from '../vendor/lit.js';
const I = 'stroke="#15193a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const Y = '#f6b91a', R = '#d8342b', B = '#3b74d6', V = '#2f9e58', W = '#fffdf6', O = '#e58a2b', M = '#8a4b22';
const D = {
  oros: `<g ${I}><circle cx="32" cy="32" r="25" fill="${Y}"/><circle cx="32" cy="32" r="16.5" fill="${W}"/><path d="M32 17l4 10 11-1-8 7 6 9-11-3-2 9-2-9-11 3 6-9-8-7 11 1z" fill="${Y}" stroke-width="2.2"/><circle cx="32" cy="32.5" r="4" fill="${R}" stroke-width="2"/></g>`,
  copa: `<g ${I}><path d="M13 9h38c0 17-6 26-15 28v7h-8v-7C19 35 13 26 13 9z" fill="${Y}"/><path d="M14 16h36c-.7 5-2 9-3.5 12h-29C16 25 14.7 21 14 16z" fill="${R}"/><path d="M17 55c0-7 6-11 15-11s15 4 15 11z" fill="${Y}"/><path d="M26 22h12" stroke="${Y}"/></g>`,
  espasa: `<g ${I} transform="rotate(40 32 32)"><path d="M27.5 40V11L32 3l4.5 8v29z" fill="${B}"/><path d="M32 11v24" stroke-width="2"/><path d="M17 39h30v6H17z" fill="${Y}"/><path d="M29 45h6v10h-6z" fill="${R}"/><circle cx="32" cy="58" r="4" fill="${Y}"/></g>`,
  basto: `<g ${I} transform="rotate(38 32 32)"><path d="M25 8c2-6 13-6 15 1 2 6-2 9-2 15 0 9-1 24-3 32-1 4-6 4-7 0-2-9-2-22-3-31-.6-6-2-11 0-17z" fill="${V}"/><path d="M39 21l7-5 1 8-8 4M26 34l-8-2 1 8 7 1" fill="${V}"/><path d="M31 13v5M34 27v6M30 42v5" stroke-width="2.5"/><path d="M27.5 52h9" stroke="${R}" stroke-width="4"/></g>`,
  sol: `<g ${I}><path d="M32 3l5 10 9-6 1 11 11 0-5 9 9 5-9 5 5 9-11 1-1 11-9-6-5 10-5-10-9 6-1-11-11-1 5-9-9-5 9-5-5-9 11 0 1-11 9 6z" fill="${O}"/><circle cx="32" cy="32" r="14" fill="${Y}"/><path d="M27 30v.1M37 30v.1" stroke-width="4"/><path d="M26.5 36c3 4 8 4 11 0" fill="none" stroke-width="2.5"/></g>`,
  lluna: `<g ${I}><path d="M42 5C24 6 12 18 12 33s13 27 30 26c-9-5-14-15-14-27S33 10 42 5z" fill="${W}"/><path d="M28 32l-5 4 5 3" fill="none" stroke-width="2.5"/><path d="M25 25v.1" stroke-width="4"/><path d="M48 20l2.5 5.5 6 .6-4.5 4 1.3 6L48 33l-5.3 3 1.3-6-4.5-4 6-.6z" fill="${Y}" stroke-width="2.5"/></g>`,
  peix: `<g ${I}><path d="M44 32l15-12v24z" fill="${R}"/><path d="M4 33c7-14 18-18 28-16 8 1 13 8 17 15-4 8-9 14-17 16-10 2-21-2-28-15z" fill="${B}"/><path d="M20 20c5 8 5 17 0 26" fill="none"/><path d="M13 30v.1" stroke-width="5"/><path d="M28 27c3 3 3 8 0 11M36 26c3 4 3 9 0 13" fill="none" stroke-width="2.5"/></g>`,
  gall: `<g ${I}><path d="M46 20c9 2 13 12 9 22-3 9-11 14-21 14-12 0-19-9-19-21 0-9 0-13 3-18 8-1 12 4 13 11 4 6 13 1 15-8z" fill="${W}"/><path d="M12 14c-1-6 3-9 6-6 1-5 7-5 7 0 5-1 6 5 2 8z" fill="${R}"/><path d="M14 21l-9 3 8 5z" fill="${Y}"/><path d="M14 30c-3 4-1 9 3 8 3-1 2-6 0-8" fill="${R}"/><path d="M20 21v.1" stroke-width="4.5"/><path d="M34 36c5 5 11 3 14-3" fill="none"/><path d="M46 20c4-6 10-6 13-2-4 1-5 4-6 8" fill="${V}"/></g>`,
  castanya: `<g ${I}><path d="M32 7c4 8 23 13 23 30 0 12-10 19-23 19S9 49 9 37C9 20 28 15 32 7z" fill="${M}"/><path d="M11 43c8-6 34-6 42 0-3 9-11 13-21 13s-18-4-21-13z" fill="${O}"/><path d="M20 27c2-3 5-5 8-7" stroke="${W}" stroke-width="3" fill="none"/></g>`,
  bolet: `<g ${I}><path d="M24 34h16c-1 8 2 13 3 19 1 6-23 6-22 0 1-6 4-11 3-19z" fill="${W}"/><path d="M5 35C6 18 17 8 32 8s26 10 27 27c-9 5-45 5-54 0z" fill="${R}"/><circle cx="22" cy="22" r="4.5" fill="${W}" stroke-width="2"/><circle cx="38" cy="18" r="4" fill="${W}" stroke-width="2"/><circle cx="46" cy="29" r="3.5" fill="${W}" stroke-width="2"/><circle cx="31" cy="30" r="3" fill="${W}" stroke-width="2"/></g>`,
  cap: `<g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><circle cx="32" cy="32" r="22"/><path d="M17 47L47 17"/></g>`,
};
const cache = {};
export const emblem = (k, cls = '') => (cache[k + cls] ??= html`<svg class="em ${cls}" viewBox="0 0 64 64" aria-hidden="true">${unsafeSVG(D[k] || D.oros)}</svg>`);
export const emblemRaw = k => D[k] || D.oros;

const L = {
  play: '<path d="M7 4h7l5 5v11H7z"/><path d="M10 13h6M10 16h4"/>', chart: '<path d="M4 19V5M4 19h16M7 15l4-5 3 3 5-7"/>',
  sheet: '<path d="M5 4h14v16H5zM5 9h14M5 14h14M12 4v16"/>', room: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>', cam: '<path d="M4 8h4l1.5-3h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  tv: '<rect x="3" y="5" width="18" height="12" rx="1.5"/><path d="M8 21h8M12 17v4"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  check: '<path d="M5 13l5 5 9-12"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', left: '<path d="M14 6l-6 6 6 6"/>', right: '<path d="M10 6l6 6-6 6"/>', undo: '<path d="M8 5L4 9l4 4"/><path d="M4 9h10a5 5 0 010 10h-3"/>',
  sound: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9c1.5 2 1.5 4 0 6M18.5 7c3 3 3 7 0 10"/>', mute: '<path d="M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4"/>',
  music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>', nomusic: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/><path d="M3 3l18 18"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', pen: '<path d="M5 19l1-4L16 5l3 3L9 18z"/>', eye: '<path d="M3 12c4-7 14-7 18 0-4 7-14 7-18 0z"/><circle cx="12" cy="12" r="2.5"/>', all: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M3 19c0-6 10-6 10 0M13 15c3-2 8-1 8 4"/>',
  crown: '<path d="M4 18L3 7l5 4 4-7 4 7 5-4-1 11z" fill="currentColor"/>', cards: '<rect x="4" y="6" width="9" height="13" rx="1.5"/><path d="M9 6l1-2 9 3-4 12-2-.6"/>', gear: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
};
const c2 = {};
export const ico = k => (c2[k] ??= html`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${unsafeSVG(L[k])}</svg>`);

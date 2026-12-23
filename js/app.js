import { html, render, nothing } from '../vendor/lit.js';
import { emblem, ico } from './icons.js';
import { Room, mem } from './room.js';
import { newCode, cleanCode, ALPHA } from './net.js';
import { TV } from './tv.js';
import { Phone } from './phone.js';
import { sound } from './sound.js';
import { installCamera, deckLink, gotDeck } from './camera.js';

const root = document.getElementById('app');
let ui = null, room = null, queued = false, err = '';
const redraw = () => { if (queued) return; queued = true; (document.hidden ? setTimeout : requestAnimationFrame)(() => { queued = false; draw(); }); };
const draw = () => render(ui ? ui.render() : home(), root);
installCamera();

function parse() { // #ABCDE entra amb el mòbil; #tv/ABCDE és la pantalla gran
  const h = decodeURIComponent(location.hash.slice(1)), tv = /^tv\//.test(h), c = cleanCode(h.replace(/^tv\//, ''));
  return c.length === 5 ? { role: tv ? 'tv' : 'mob', code: c } : null;
}
function route() {
  const r = parse(); if (r && room && room.code === r.code && room.role === r.role) return;
  ui?.destroy?.(); room?.leave(); ui = room = null;
  if (r) {
    room = new Room(r.code, r.role); if (r.role === 'tv' && !room.exists) room.create();
    const leave = () => { location.hash = ''; };
    ui = r.role === 'tv' ? new TV(room, redraw, leave) : new Phone(room, redraw, { leave });
    room.store.sub(redraw); room.net.sub(redraw); room.net.onDeck = gotDeck; deckLink(d => room?.net.sendDeck(d)); wake();
    document.title = 'Potxa ' + r.code;
  } else document.title = 'Potxa';
  document.documentElement.dataset.mode = r ? r.role : 'home'; redraw();
}
const go = h => { sound.unlock(); location.hash = h; };

function home() {
  const last = mem.get('sales', [])[0], big = innerWidth > 800, fresh = last && Date.now() - last.t < 1000 * 3600 * 24 * 30;
  const join = e => { e.preventDefault(); const c = cleanCode(e.target.elements.c.value); if (c.length < 5) { err = 'El codi té 5 lletres o números'; redraw(); return; } err = ''; go(c); };
  const create = html`<section class="hb"><button class="btn pri xl" @click=${() => go('tv/' + newCode())}>${ico('tv')} Obre una sala</button><p>A l'ordinador o a la tele. Sortirà un codi QR perquè hi entrin els mòbils.</p>${fresh ? html`<button class="btn" @click=${() => go((big ? 'tv/' : '') + last.code)}>Torna a la sala ${last.code}</button>` : nothing}</section>`;
  const enter = html`<section class="hb"><form @submit=${join}><label for="cd">Tens el codi de la sala?</label><div><input id="cd" name="c" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="5" placeholder="${ALPHA.slice(0, 3)}47" aria-describedby="ce"><button class="btn">Entra</button></div><small id="ce" class="bad">${err}</small></form></section>`;
  return html`<div class="home"><div class="fan" aria-hidden="true">${['basto', 'copa', 'oros', 'espasa'].map((k, i) => html`<div class="card" style="--i:${i - 1.5}"><b class="ix">${[1, 12, 7, 3][i]}</b><b class="ix b">${[1, 12, 7, 3][i]}</b>${emblem(k)}</div>`)}</div>
    <div class="hc"><h1 class="logo">Potxa</h1><p class="lead">El marcador de la família: els punts a la tele, i cadascú apunta des del mòbil.</p>${big ? [create, enter] : [enter, create]}</div></div>`;
}

let wl; async function wake() { try { if (document.visibilityState === 'visible' && room) wl = await navigator.wakeLock?.request('screen'); } catch { /* no es pot */ } }
document.addEventListener('visibilitychange', () => { wake(); redraw(); });
addEventListener('pointerdown', () => { sound.unlock(); if (!wl || wl.released) wake(); }, { passive: true });
addEventListener('hashchange', route); addEventListener('potxa:draw', redraw); addEventListener('resize', redraw);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (location.hostname === 'localhost') window.__potxa = { get room() { return room; }, get ui() { return ui; } };
route();

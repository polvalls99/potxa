import { html, render, nothing } from '../vendor/lit.js';
import { emblem, ico } from './icons.js';
import { ESTILS } from './game.js';
import { estils } from './views.js';
import { Room, mem } from './room.js';
import { newCode, cleanCode, ALPHA } from './net.js';
import { TV } from './tv.js';
import { Phone } from './phone.js';
import { layer } from './back.js';
import { sound, music } from './sound.js';
import { installCamera, setDeck, learnTo } from './camera.js';
import { lliga, una, guarda, nomLliure } from './baralles.js';
import { lligaHist, partides } from './arxiu.js';
import { lligaCares } from './cares.js';
import { historial } from './views.js';

// Versions noves: no cal recarregar res a mà. Es mira en tornar a la pàgina i cada deu minuts, i només es recarrega quan no molesta (mai a mitja partida).
const versio = async () => { try { return /potxa-\d+/.exec(await (await fetch('sw.js', { cache: 'no-store' })).text())?.[0]; } catch { return null; } };
let V0; versio().then(v => { V0 = v; });
async function actualitza() {
  const v = await versio(); if (!v || !V0 || v === V0) return; const G = room?.G, tele = document.documentElement.dataset.mode === 'tv';
  if (document.querySelector('.camv,.veil,.cine') || (G && (!G.over || tele)) || (tele && room.players.length) || document.activeElement?.value) return;
  location.reload();
}
setInterval(actualitza, 6e5); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(actualitza, 1500); });

const root = document.getElementById('app');
let solta = null, soltaH = null, veuHist = false, ui = null, room = null, queued = false, err = '';
const redraw = () => { if (queued) return; queued = true; (document.hidden ? setTimeout : requestAnimationFrame)(() => { queued = false; draw(); }); };
const draw = () => { vesteix(); render(ui ? ui.render() : home(), root); };
function vesteix() { const e = room?.estil ?? mem.get('estil', 'blocs'), d = document.documentElement; if (d.dataset.estil === e) return; d.dataset.estil = e; document.querySelector('meta[name=theme-color]').content = ESTILS[e]?.[2] ?? '#16131d'; }
installCamera(); try { navigator.storage?.persist?.(); } catch { /* res */ }

function parse() { // #ABCDE entra amb el mòbil; #tv/ABCDE és la pantalla gran
  const h = decodeURIComponent(location.hash.slice(1)), tv = /^tv\//.test(h), c = cleanCode(h.replace(/^tv\//, ''));
  return c.length === 5 ? { role: tv ? 'tv' : 'mob', code: c } : null;
}
function route() {
  const r = parse(); if (r && room && room.code === r.code && room.role === r.role) return;
  ui?.destroy?.(); solta?.(); solta = null; soltaH?.(); soltaH = null; veuHist = false; room?.leave(); ui = room = null;
  if (r) {
    room = new Room(r.code, r.role); if (r.role === 'tv' && !room.exists) room.create();
    const leave = () => { layer.forget(); location.hash = ''; };
    ui = r.role === 'tv' ? new TV(room, redraw, leave, setMusic) : new Phone(room, redraw, { leave });
    room.store.sub(redraw); room.net.sub(redraw); solta?.(); const m = room; const h = lligaHist(m), c = lligaCares(m); soltaH = () => { h(); c(); }; solta = lliga(m, () => { const b = m.baralla; setDeck(b?.t ? una(b.t) : null); redraw(); }); learnTo((d, vella) => { const n = vella || (m.baralla.t > 1 && una(m.baralla.t) ? m.baralla.n : 0) || nomLliure(); if (guarda(d, n)) m.setBaralla(d.t, n); }); wake();
    document.title = 'Potxa ' + r.code;
  } else document.title = 'Potxa';
  document.documentElement.dataset.mode = r ? r.role : 'home'; if (r?.role === 'mob') music.stop(true); if (!r) music.permet(true); redraw();
}
const go = h => { sound.unlock(); location.hash = h; };

const HAND = [[1, 'basto'], [12, 'copa'], [7, 'oros'], [11, 'sol'], [3, 'espasa']];
// cartes que cauen pel fons: número, dibuix, posició, retard, durada i mida
const SKY = [[2, 'copa', 6, -3, 17, 1], [10, 'espasa', 17, -12, 22, .72], [5, 'oros', 28, -8, 26, .55], [4, 'basto', 72, -15, 25, .58], [6, 'espasa', 83, -5, 20, .8], [1, 'oros', 93, -10, 16, 1.05]];
// La música arrenca sola només a la pantalla gran, i cal un primer toc: el navegador no deixa sonar res abans.
const setMusic = v => { mem.set('musica', v); v ? music.start() : music.stop(); };
const wantsMusic = () => mem.get('musica', document.documentElement.dataset.mode === 'tv' || (!room && innerWidth > 800));
const tancaHist = () => { veuHist = false; layer.done(); redraw(); };
function home() {
  const last = mem.get('sales', [])[0], big = innerWidth > 800, fresh = last && Date.now() - last.t < 1000 * 3600 * 24 * 30;
  const join = e => { e.preventDefault(); const c = cleanCode(e.target.elements.c.value); if (c.length < 5) { err = 'El codi té 5 lletres o números'; redraw(); return; } err = ''; go(c); };
  const create = html`<section class="hb"><button class="btn pri xl" @click=${() => go('tv/' + newCode())}>${ico('tv')} Obre una sala</button><p>A l'ordinador o a la tele. Sortirà un codi QR perquè hi entrin els mòbils.</p>${fresh ? html`<button class="btn" @click=${() => go((big ? 'tv/' : '') + last.code)}>Torna a la sala ${last.code}</button>` : nothing}</section>`;
  const enter = html`<section class="hb"><form @submit=${join}><label for="cd">Tens el codi de la sala?</label><div><input id="cd" name="c" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="5" placeholder="${ALPHA.slice(0, 3)}47" aria-describedby="ce"><button class="btn">Entra</button></div><small id="ce" class="bad">${err}</small></form></section>`;
  const face = (n, k) => html`<div class="card"><b class="ix">${n}</b><b class="ix b">${n}</b>${emblem(k)}</div>`;
  const flip = e => { const c = e.currentTarget; sound.unlock(); sound.coin(); c.classList.remove('hop'); void c.offsetWidth; c.classList.add('hop'); };
  return html`<div class="home"><div class="sky" aria-hidden="true">${SKY.map(([n, k, x, d, w, s]) => html`<div class="fly" style="--x:${x};--d:${d}s;--w:${w}s;--s:${s}"><div class="turn3">${face(n, k)}<div class="card dors"></div></div></div>`)}</div>
    <button class="ib mus" aria-pressed="${music.want}" @click=${() => { setMusic(!music.want); redraw(); }}>${ico(music.want ? 'music' : 'nomusic')}<span>Música</span></button>
    <div class="fan" aria-hidden="true">${HAND.map(([n, k], i) => html`<div class="slot3" style="--i:${i - 2};--n:${i}" @click=${flip}><div class="turn3">${face(n, k)}<div class="card dors"></div></div></div>`)}</div>
    <div class="hc"><h1 class="logo">Potxa</h1>${big ? [create, enter] : [enter, create]}${estils(mem.get('estil', 'blocs'), k => { mem.set('estil', k); redraw(); })}${partides().length ? html`<button class="lnk ha" @click=${() => { veuHist = true; layer.open(() => { veuHist = false; redraw(); }); redraw(); }}>${ico('crown')} Historial de partides</button>` : nothing}</div>
    ${veuHist ? html`<div class="veil" @click=${e => { if (e.target === e.currentTarget) tancaHist(); }}><div class="over wide" role="dialog" aria-modal="true"><button class="ib shut" aria-label="Tanca" @click=${tancaHist}>${ico('x')}</button>${historial()}</div></div>` : nothing}</div>`;
}

let wl; async function wake() { try { if (document.visibilityState === 'visible' && room) wl = await navigator.wakeLock?.request('screen'); } catch { /* no es pot */ } }
document.addEventListener('visibilitychange', () => { wake(); redraw(); });
addEventListener('click', e => { if (!music.on && music.ok && !e.target.closest?.('.mus') && document.documentElement.dataset.mode !== 'mob' && wantsMusic()) { music.start(); redraw(); } });
for (const e of ['pointerup', 'keydown', 'touchend', 'click']) addEventListener(e, () => sound.unlock(), { passive: true });
addEventListener('pointerdown', () => { sound.unlock(); if (!wl || wl.released) wake(); }, { passive: true });
addEventListener('hashchange', route); addEventListener('potxa:draw', redraw); addEventListener('resize', redraw);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (location.hostname === 'localhost') window.__potxa = { get room() { return room; }, get ui() { return ui; } };
route();

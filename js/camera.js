// La càmera, en directe i sense fer fotos: les cartes es van ensenyant i s'apunten soles.
// La imatge no surt mai del mòbil: la xarxa corre aquí mateix.
import { html, render, nothing, repeat } from '../vendor/lit.js';
import { ico } from './icons.js';
import { RANKS } from './game.js';
import { mem } from './net.js';
import { sound } from './sound.js';

const N = 384, BIG = 1024; let host, S = null, worker, wait = new Map(), wid = 0;
const PL = { 1: 'asos', 3: 'tresos', 12: 'reis', 11: 'cavalls', 10: 'sotes' }, art = r => (r === 10 ? 'les' : 'els');
const buzz = p => { try { navigator.vibrate?.(p); } catch { /* res */ } };
export function installCamera() { host = document.createElement('div'); host.id = 'cam'; document.body.append(host); }
const fallen = () => { if (S) S.broken = true; wait.forEach(f => f([])); wait.clear(); paint(); };
function brain() {
  if (worker) return; worker = new Worker(new URL('../ai/worker.js', import.meta.url), { type: 'module' }); sendDeck();
  worker.onmessage = e => { const d = e.data; if (d.error) { fallen(); worker = null; return; } if (d.ready) { brain.ready = true; if (S) { S.ready = true; paint(); } return; } wait.get(d.id)?.(d.pts); wait.delete(d.id); };
  worker.onerror = fallen;
}
const canv = n => { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext('2d', { willReadFrequently: true })]; }, [small, sx] = canv(N), [large, lx] = canv(BIG);
function crop(src, w, h, cv, cx) { const s = Math.min(w, h); cx.imageSmoothingQuality = 'high'; cx.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, cv.width, cv.height); }
const look = (src, w, h) => new Promise(res => {
  if (S?.broken) { res([]); return; } crop(src, w, h, small, sx); const d = sx.getImageData(0, 0, N, N).data, id = ++wid, m = { id, d }, t = [d.buffer];
  crop(src, w, h, large, lx); // la mateixa imatge en gran: d'aquí surten els retalls de cada carta
  if (S.teach !== undefined) { m.big = lx.getImageData(0, 0, BIG, BIG).data; m.S = BIG; m.learn = S.got.map(g => ({ r: g.r, d: g.d })); t.push(m.big.buffer); }
  else m.seen = S.pts.filter(p => p.i !== undefined && p.s === 1).map(p => ({ x: p.x, y: p.y, i: p.i }));
  wait.set(id, res); worker.postMessage(m, t);
});

// ——— La baralla de casa: una mostra de cada carta que val punts. Es comparteix amb els altres mòbils de la sala.
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u.buffer))), un64 = t => new Int8Array(Uint8Array.from(atob(t), c => c.charCodeAt(0)).buffer);
let share = null;
export const deckLink = f => { share = f; const d = mem.get('baralla', null); if (d) f(d); };
export function gotDeck(d) { const l = mem.get('baralla', null); if (Array.isArray(d?.l) && d.l.length <= 40 && (!l || d.t > l.t)) { mem.set('baralla', d); sendDeck(); if (S?.teach === 0 && !S.got.length && !S.redo) { S.teach = undefined; paint(); } } else if (l && d?.t < l.t) share?.(l); }
function sendDeck() { const d = mem.get('baralla', null); if (worker) worker.postMessage({ deck: (d?.l || []).map(([r, t]) => ({ r, d: un64(t) })) }); }
const known = () => !!mem.get('baralla', null)?.l.length;

export async function openCamera(o) {
  S = { ...o, pts: [], acc: new Map(), run: new Map(), got: [], tr: [], n: 0, teach: known() ? undefined : 0, ready: !!brain.ready }; brain(); paint(); film(S);
}
async function film(me) {
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error();
    const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } } });
    if (S !== me) { st.getTracks().forEach(t => t.stop()); return; }
    me.stream?.getTracks().forEach(t => t.stop()); me.stream = st; me.nocam = null; paint(); const v = host.querySelector('video'); v.srcObject = st; await v.play().catch(() => {}); if (!me.on) { me.on = true; loop(me, v); }
  } catch (e) { if (S === me) { me.nocam = e?.name === 'NotAllowedError' ? 'No tinc permís per fer servir la càmera. Dona-me\'l als ajustos del navegador i torna-hi.' : e?.name === 'NotReadableError' ? 'Una altra aplicació fa servir la càmera. Tanca-la i torna-hi.' : 'No puc obrir la càmera d\'aquest aparell.'; paint(); } }
}
// En bloquejar el mòbil el sistema talla la càmera: en tornar, s'engega sola i el compte continua.
document.addEventListener('visibilitychange', () => { if (!document.hidden && S && !S.nocam && S.stream && S.stream.getVideoTracks().every(t => t.readyState === 'ended' || t.muted)) film(S); });
async function loop(me, v) {
  while (S === me) {
    if (me.ready && v.videoWidth && !document.hidden) { const T = me.teach, p = await look(v, v.videoWidth, v.videoHeight); if (S !== me) return; if (T === me.teach) { me.pts = p; if (T === undefined) sweep(me, p); else learn(me, p); paint(); } }
    await new Promise(r => setTimeout(r, 30));
  }
}
function flash(t) { const f = (S.flash = { t, k: Math.random() }); setTimeout(() => { if (S?.flash === f) { S.flash = null; paint(); } }, 900); }

// Comptar. La clau és quina carta és (l'as de copes, no «un as»): tornar-la a ensenyar no la compta dos cops.
function sweep(me, pts) {
  const now = new Map(); for (const p of pts) if (p.i !== undefined && p.s === 1) now.set(p.i, p);
  for (const [i, p] of now) { const c = p.c; const n = (me.run.get(i) || 0) + 1; me.run.set(i, n); if (n >= 2 && !me.acc.has(i)) { me.acc.set(i, { c, img: thumb(p.f) }); buzz(25); sound.coin(); flash(`${RANKS.find(q => q[0] === c)[1]} +${me.cfg['v' + c]}`); } } // dues mirades seguides
  for (const i of [...me.run.keys()]) if (!now.has(i)) me.run.delete(i);
}
// Aprendre. Calen les quatre alhora: així segur que són de pals diferents, que de vegades s'assemblen molt.
function learn(me, pts) {
  if (me.done1) return; const r = RANKS[me.teach][0], ok = pts.filter(p => p.v > .4);
  me.old = ok.find(p => p.q.s > .76 && p.q.r !== r)?.q.r; me.see = ok.length;
  const still = ok.length === 4 && !me.old && ok.every(p => me.tr.some(t => Math.hypot(t.x - p.x, t.y - p.y) < .03) && Math.min(p.f.x, p.f.y, 1 - p.f.x, 1 - p.f.y) > p.f.l * .3);
  me.n = still ? me.n + 1 : 0; me.tr = ok.map(p => ({ x: p.x, y: p.y })); if (me.n < 2) return;
  me.got.push(...[...ok].sort((a, b) => Math.round(a.y * 3) - Math.round(b.y * 3) || a.x - b.x).map(p => ({ r, d: p.d, img: thumb(p.f) }))); me.done1 = true; buzz([25, 40, 60]); sound.deal();
  setTimeout(() => { if (S === me && me.done1) next(me); }, 1300);
}
function next(me) {
  me.tr = []; me.pts = []; me.n = 0; me.done1 = false; if (me.teach < RANKS.length - 1) { me.teach++; paint(); return; }
  const d = { t: Date.now(), l: me.got.map(q => [q.r, b64(q.d)]) }; mem.set('baralla', d); sendDeck(); share?.(d); me.teach = undefined; me.got = []; flash('Ja la conec!'); paint();
}
function thumb(f) { const [c, x] = canv(1); c.width = 52; c.height = 80; const k = 80 / (f.l * BIG); x.translate(26, 40); x.rotate(-f.a - Math.PI / 2); x.scale(k, k); x.drawImage(large, -f.x * BIG, -f.y * BIG); return c.toDataURL('image/jpeg', .8); }

const tally = m => { const o = {}; for (const { c } of m.values()) o[c] = (o[c] || 0) + 1; return o; };
let extra = 0; // afegides a mà
const free = (m, c) => { const i = (mem.get('baralla', null)?.l || []).findIndex((q, k) => q[0] === c && !m.has(k)); return i >= 0 ? i : 'x' + ++extra; };
function bump(c, d) { if (d > 0) { if ((tally(S.acc)[c] || 0) < 4) S.acc.set(free(S.acc, c), { c }); } else { const k = [...S.acc].filter(q => q[1].c === c).at(-1); if (k) drop(k[0]); } paint(); }
function drop(i) { S.acc.delete(i); S.run.set(i, -12); paint(); } // una estona sense tornar-la a agafar
function close() { S?.stream?.getTracks().forEach(t => t.stop()); S = null; paint(); }
function reteach() { Object.assign(S, { teach: 0, got: [], tr: [], pts: [], n: 0, done1: false, redo: true }); paint(); }

function paint() {
  if (!host) return; if (!S) { render(nothing, host); return; }
  const T = S.teach !== undefined ? RANKS[S.teach] : null, cnt = tally(S.acc), sum = Object.entries(cnt).reduce((a, [c, k]) => a + S.cfg['v' + c] * k, 0), mine = T ? S.got.filter(g => g.r === T[0]) : [];
  const dot = p => (T ? (S.done1 ? ['fet', '✓'] : ['', '']) : p.i !== undefined && S.acc.has(p.i) ? ['fet', '✓'] : p.c ? ['', p.c] : ['nul', '']);
  render(html`<div class="camv" role="dialog" aria-modal="true" aria-label="Comptar les cartes amb la càmera"><header><b>${T ? `Conèixer la baralla, ${S.teach + 1} de ${RANKS.length}` : S.name ? `Cartes de ${S.name}` : 'Les teves cartes'}</b><button class="ib" aria-label="Tanca" @click=${close}>${ico('x')}</button></header>
    <div class="fr"><video playsinline muted ?hidden=${!S.stream}></video>
      ${S.nocam ? html`<div class="no"><p>${S.nocam}</p><p>També pots tocar les cartes a mà.</p><button class="btn pri" @click=${close}>Torna enrere</button></div>` : !S.ready && !S.broken ? html`<div class="no"><p>Preparant la càmera…</p></div>` : nothing}
      ${S.pts.map(p => { const [k, t] = dot(p); return html`<i class="pt ${k}" style="left:${p.x * 100}%;top:${p.y * 100}%">${t}</i>`; })}
      ${S.flash ? html`<div class="flash">${S.flash.t}</div>` : nothing}</div>
    <div class="ci">${S.broken ? html`<p class="bad">No s'ha pogut carregar el lector. Tanca i toca les cartes a mà.</p>` : nothing}
      ${T ? html`<h2>Ensenya'm ${art(T[0])} quatre ${PL[T[0]]}</h2>
        <div class="slots">${[0, 1, 2, 3].map(i => mine[i] ? html`<img alt="" src=${mine[i].img}>` : html`<span></span>`)}</div>
        <p class="${S.old ? 'bad' : 'hint'}">${mine.length ? 'Perfecte!' : S.old ? `Treu ${art(S.old)} ${PL[S.old]}, que ja ${art(S.old)} tinc.` : S.see && S.see !== 4 ? `En veig ${S.see}. Posa-hi ${art(T[0])} quatre alhora, sense tapar-se.` : 'Totes quatre alhora, separades i quietes un moment. No cal prémer res.'}</p>
        ${S.teach && !mine.length ? html`<button class="lnk" @click=${() => { S.teach--; S.got = S.got.filter(g => g.r !== RANKS[S.teach][0]); S.tr = []; S.n = 0; paint(); }}>${ico('undo')} Repeteix ${art(RANKS[S.teach - 1][0])} ${PL[RANKS[S.teach - 1][0]]}</button>` : nothing}
        <button class="lnk" @click=${() => { if (known()) { S.teach = undefined; S.got = []; paint(); } else close(); }}>${known() ? 'Deixa-ho com estava' : 'Ara no, les tocaré a mà'}</button>`
        : html`<div class="tot"><strong>${sum}</strong><span>${S.acc.size ? `punts, ${S.acc.size} ${S.acc.size === 1 ? 'carta' : 'cartes'}` : 'punts'}</span></div>
        <div class="got">${S.acc.size ? repeat([...S.acc].reverse(), q => q[0], ([i, q]) => html`<button aria-label="Treu ${RANKS.find(r => r[0] === q.c)[1]}" @click=${() => drop(i)}>${q.img ? html`<img alt="" src=${q.img}>` : html`<b>${q.c}</b>`}<em>+${S.cfg['v' + q.c]}</em></button>`) : html`<p class="hint">Ves passant les cartes per davant. Cada una apareixerà aquí quan estigui comptada, i no es compta dos cops.</p>`}</div>
        ${S.man ? html`<ul class="list">${RANKS.map(([r, t]) => html`<li><button aria-label="Treu un ${t}" ?disabled=${!cnt[r]} @click=${() => bump(r, -1)}>${ico('minus')}</button><div><b>${t}</b><span>${cnt[r] || 0}</span></div><button aria-label="Afegeix un ${t}" ?disabled=${(cnt[r] || 0) >= 4} @click=${() => bump(r, 1)}>${ico('plus')}</button></li>`)}</ul>` : nothing}
        <button class="btn pri xl" @click=${() => { const f = S.done; close(); f(cnt); }}>Suma ${sum} punts</button>
        <div class="lnks"><button class="lnk" @click=${() => { S.man = !S.man; paint(); }}>${S.man ? 'Amaga' : 'Afegeix a mà'}</button><button class="lnk" ?disabled=${!S.acc.size} @click=${() => { S.acc.clear(); S.run.clear(); paint(); }}>Torna a zero</button><button class="lnk" @click=${reteach}>Canvia de baralla</button></div>`}</div></div>`, host);
}

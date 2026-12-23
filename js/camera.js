// Llegeix les cartes amb la càmera i en suma els punts. La foto no surt mai del mòbil: la xarxa corre aquí mateix.
import { html, render, nothing } from '../vendor/lit.js';
import { ico } from './icons.js';
import { RANKS } from './game.js';
import { mem } from './net.js';

const N = 384; let host, S = null, worker, wait = new Map(), wid = 0;
const PL = { 1: 'asos', 3: 'tresos', 12: 'reis', 11: 'cavalls', 10: 'sotes' };
export function installCamera() { host = document.createElement('div'); host.id = 'cam'; document.body.append(host); }
const fallen = () => { if (S) { S.broken = true; S.busy = false; } wait.forEach(f => f([])); wait.clear(); paint(); };
function brain() {
  if (worker) return; worker = new Worker(new URL('../ai/worker.js', import.meta.url), { type: 'module' }); sendDeck();
  worker.onmessage = e => { const d = e.data; if (d.error) { fallen(); worker = null; return; } if (d.ready) { brain.ready = true; if (S) { S.ready = true; paint(); } return; } wait.get(d.id)?.(d.pts); wait.delete(d.id); };
  worker.onerror = fallen;
}
const BIG = 1024, canv = n => { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext('2d', { willReadFrequently: true })]; }, [small, sx] = canv(N), [large, lx] = canv(BIG);
function crop(src, w, h, cv, cx) { const s = Math.min(w, h); cx.imageSmoothingQuality = 'high'; cx.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, cv.width, cv.height); }
const ask = (src, w, h, fine, learn) => new Promise(res => {
  if (S?.broken) { res([]); return; } crop(src, w, h, small, sx); const d = sx.getImageData(0, 0, N, N).data, id = ++wid, m = { id, d, fine, learn }, t = [d.buffer];
  if (fine) { crop(src, w, h, large, lx); m.big = lx.getImageData(0, 0, BIG, BIG).data; m.S = BIG; t.push(m.big.buffer); } wait.set(id, res); worker.postMessage(m, t);
});

// ——— La baralla de casa: una mostra de cada carta que val punts. Es comparteix amb els altres mòbils de la sala.
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u.buffer))), un64 = t => new Int8Array(Uint8Array.from(atob(t), c => c.charCodeAt(0)).buffer);
let share = null;
export const deckLink = f => { share = f; const d = mem.get('baralla', null); if (d) f(d); };
export function gotDeck(d) { const l = mem.get('baralla', null); if (Array.isArray(d?.l) && d.l.length <= 40 && (!l || d.t > l.t)) { mem.set('baralla', d); sendDeck(); } else if (l && d?.t < l.t) share?.(l); }
function sendDeck() { const d = mem.get('baralla', null); if (worker) worker.postMessage({ deck: (d?.l || []).map(([r, t]) => ({ r, d: un64(t) })) }); }
const known = () => !!mem.get('baralla', null)?.l.length;
function learned(l) { const d = { t: Date.now(), l: l.map(q => [q.r, b64(q.d)]) }; mem.set('baralla', d); sendDeck(); share?.(d); }

export async function openCamera(o) {
  S = { ...o, pts: [], shot: false, got: o.got || [], pick: null, ready: !!brain.ready }; const me = S; brain(); paint();
  try {
    const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } } });
    if (S !== me || me.shot) { st.getTracks().forEach(t => t.stop()); return; }
    me.stream = st; paint(); const v = host.querySelector('video'); v.srcObject = st; await v.play().catch(() => {}); loop(me, v);
  } catch (e) { if (S === me) { me.nocam = e?.name === 'NotAllowedError' ? 'No tinc permís per fer servir la càmera. El pots donar als ajustos del navegador, o fer una foto normal.' : 'No puc obrir la càmera en directe. Fes una foto normal i la llegeixo igual.'; paint(); } }
}
async function loop(me, v) {
  while (S === me && !me.shot) {
    if (me.ready && v.videoWidth) { const p = await ask(v, v.videoWidth, v.videoHeight); if (S !== me || me.shot) return; me.pts = p; paint(); }
    await new Promise(r => setTimeout(r, 120));
  }
}
async function freeze(src, w, h) {
  const me = S, cv = host.querySelector('canvas'); me.shot = true; me.pts = []; me.busy = true; crop(src, w, h, cv, cv.getContext('2d')); paint();
  const p = await ask(cv, cv.width, cv.height, true, me.teach !== undefined); if (S !== me) return; stop(me); me.pts = p; me.busy = false; paint();
}
async function file(e) { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const b = await createImageBitmap(f); await freeze(b, b.width, b.height); } catch { S.nocam = 'Aquesta foto no es pot obrir. Prova-ho amb una altra.'; paint(); } }
const stop = me => { me?.stream?.getTracks().forEach(t => t.stop()); if (me) me.stream = null; };
function close() { stop(S); S = null; paint(); }
function again(o = {}) { const { cfg, cards, name, done, teach, got } = S; stop(S); openCamera({ cfg, cards, name, done, teach, got, ...o }); }
function taught() { // les quatre cartes de la foto són bones: passa a les següents
  const r = RANKS[S.teach][0], got = [...S.got, ...S.pts.map(p => ({ r, d: p.d }))];
  if (S.teach < RANKS.length - 1) again({ teach: S.teach + 1, got }); else { learned(got); again({ teach: undefined, got: [] }); }
}
function touch(e) {
  if (!S.shot || S.busy) return; if (S.teach !== undefined) return; const b = e.currentTarget.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
  const near = S.pts.map(p => [Math.hypot(p.x - x, p.y - y), p]).sort((a, b) => a[0] - b[0])[0];
  S.pick = near && near[0] < .07 ? near[1] : { x, y, nou: true }; paint();
}
function choose(c) { const p = S.pick; if (c === null) S.pts = S.pts.filter(q => q !== p); else { p.c = c; p.s = 1; if (p.nou) { delete p.nou; S.pts.push(p); } } S.pick = null; paint(); }
function paint() {
  if (!host) return; if (!S) { render(nothing, host); return; }
  const val = c => (c ? S.cfg['v' + c] : 0), sum = S.pts.reduce((a, p) => a + val(p.c), 0), n = S.pts.length, T = S.teach !== undefined ? RANKS[S.teach] : null, cnt = {}; for (const p of S.pts) if (p.c) cnt[p.c] = (cnt[p.c] || 0) + 1;
  const many = RANKS.find(([r]) => cnt[r] > 4), file1 = html`<input type="file" accept="image/*" capture="environment" @change=${file} hidden>`;
  render(html`<div class="camv" role="dialog" aria-modal="true" aria-label="Llegir les cartes amb la càmera"><header><b>${T ? `La teva baralla, foto ${S.teach + 1} de ${RANKS.length}` : S.name ? `Cartes de ${S.name}` : 'Les teves cartes'}</b><button class="ib" aria-label="Tanca" @click=${close}>${ico('x')}</button></header>
    <div class="fr ${S.shot ? 'still' : ''}" @click=${touch}><video playsinline muted ?hidden=${S.shot || !S.stream}></video><canvas width="1024" height="1024" ?hidden=${!S.shot}></canvas>
      ${S.nocam && !S.shot ? html`<div class="no"><p>${S.nocam}</p><label class="btn pri">${file1}Fes una foto</label></div>` : nothing}
      ${[...S.pts, ...(S.pick?.nou ? [S.pick] : [])].map(p => html`<i class="pt ${p.c || T ? '' : 'nul'} ${p.s < .6 && !T ? 'dub' : ''} ${p === S.pick ? 'sel' : ''}" style="left:${p.x * 100}%;top:${p.y * 100}%">${p.nou ? '?' : T ? '✓' : p.c || ''}</i>`)}</div>
    <div class="ci">${S.broken ? html`<p class="bad">No s'ha pogut carregar el lector. Toca cada carta de la foto i digues quina és.</p>` : nothing}
      ${T ? html`<h2>Posa els quatre ${PL[T[0]]}</h2>
      <p class="${S.shot && !S.busy && n !== 4 ? 'bad' : 'hint'}">${S.busy ? 'Mirant-los…' : !S.shot ? `Separats, de cara amunt i ben enfocats des de sobre. En veig ${n}.` : n === 4 ? 'Perfecte, ja els tinc.' : `Hi veig ${n} cartes i n'hi ha d'haver 4. Separa-les una mica i torna-hi.`}</p>
      ${S.shot ? html`<div class="two"><button class="btn" @click=${() => again()}>Repeteix</button><button class="btn pri" ?disabled=${S.busy || n !== 4} @click=${taught}>${S.teach < RANKS.length - 1 ? `Ara, els ${PL[RANKS[S.teach + 1][0]]}` : 'Acaba'}</button></div>` : html`<div class="two"><label class="btn">${file1}Tria una foto</label><button class="btn pri" ?disabled=${!S.stream || !S.ready} @click=${() => { const v = host.querySelector('video'); v.videoWidth && freeze(v, v.videoWidth, v.videoHeight); }}>Fes la foto</button></div>`}
      <button class="lnk" @click=${() => again({ teach: undefined, got: [] })}>Deixa-ho per més tard</button>`
        : S.pick ? html`<p><b>Quina carta és?</b></p><div class="tally">${RANKS.map(([r, t]) => html`<button @click=${() => choose(r)}><b>${r}</b><span>${t}</span></button>`)}<button class="clr" @click=${() => choose(0)}><b>0</b><span>No val punts</span></button></div>${S.pick.nou ? html`<button class="lnk" @click=${() => { S.pick = null; paint(); }}>Deixa-ho estar</button>` : html`<button class="lnk" @click=${() => choose(null)}>${ico('x')} Aquí no hi ha cap carta</button>`}`
        : html`<div class="cn"><strong>${S.ready || S.shot || S.broken ? sum : '…'}</strong><span>punts</span></div>
      <p class="seen">${n ? RANKS.filter(([r]) => cnt[r]).map(([r, t]) => html`<span>${cnt[r]} ${cnt[r] > 1 ? PL[r] : t.toLowerCase()}</span>`) : nothing}${n ? html`<span class="hint">${n} de ${S.cards} cartes vistes</span>` : nothing}</p>
      <p class="${many ? 'bad' : 'hint'}">${S.busy ? 'Llegint les cartes…' : !S.shot ? 'Posa les cartes que valen punts de cara amunt i separades, i enfoca-les des de sobre.' : many ? `Hi surten ${cnt[many[0]]} ${PL[many[0]]}, i només n'hi ha quatre. Toca la que no ho sigui.` : S.pts.some(p => p.s < .6) ? 'Repassa les de vora discontínua, que no les veig clares. Toca una carta per corregir-la o afegir-la.' : 'Repassa-ho. Toca una carta per corregir-la o per afegir-la.'}</p>
      ${S.shot ? html`<div class="two"><button class="btn" @click=${() => again()}>Repeteix</button><button class="btn pri" ?disabled=${S.busy || !!many} @click=${() => { const f = S.done; close(); f(cnt); }}>Suma ${sum} punts</button></div>`
        : html`<div class="two"><label class="btn">${file1}Tria una foto</label><button class="btn pri" ?disabled=${!S.stream || !(S.ready || S.broken)} @click=${() => { const v = host.querySelector('video'); v.videoWidth && freeze(v, v.videoWidth, v.videoHeight); }}>Llegeix-les</button></div><button class="lnk" @click=${() => again({ teach: 0, got: [] })}>${known() ? 'Torna a ensenyar-me la baralla' : 'Ensenya-me la teva baralla i fallaré menys'}</button>`}`}</div></div>`, host);
}

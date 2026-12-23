// Compta cartes amb la càmera. La foto no surt mai del mòbil: la xarxa corre aquí mateix.
import { html, render, nothing } from '../vendor/lit.js';
import { ico } from './icons.js';
import { bases } from './views.js';
import { mem } from './room.js';

const N = 320; let host, S = null, worker, wait = new Map(), wid = 0;
export function installCamera() { host = document.createElement('div'); host.id = 'cam'; document.body.append(host); }
function brain() {
  if (worker) return; worker = new Worker(new URL('../ai/worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = e => { const d = e.data; if (d.error) { fallen(); worker = null; return; } if (d.ready) { if (S) { S.ready = true; paint(); } brain.ready = true; return; } wait.get(d.id)?.(d.pts); wait.delete(d.id); };
  worker.onerror = fallen;
}
const small = document.createElement('canvas'); small.width = small.height = N; const sx = small.getContext('2d', { willReadFrequently: true });
function crop(src, w, h, cv, cx) { const s = Math.min(w, h); cx.imageSmoothingQuality = 'high'; cx.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, cv.width, cv.height); }
const ask = (src, w, h, fine) => new Promise(res => { crop(src, w, h, small, sx); const d = sx.getImageData(0, 0, N, N).data, id = ++wid; wait.set(id, res); if (S?.broken) { res([]); return; } worker.postMessage({ id, d, fine }, [d.buffer]); });
const fallen = () => { if (S) { S.broken = true; S.busy = false; } wait.forEach(f => f([])); wait.clear(); paint(); };

export async function openCamera(o) {
  S = { ...o, mode: mem.get('cam.mode', 'totes'), pts: [], live: [], shot: false, ready: !!brain.ready }; const me = S; brain(); paint();
  try {
    const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } } });
    if (S !== me || me.shot) { st.getTracks().forEach(t => t.stop()); return; }
    me.stream = st; paint(); const v = host.querySelector('video'); v.srcObject = st; await v.play().catch(() => {}); loop(me, v);
  } catch (e) { if (S === me) { me.nocam = e?.name === 'NotAllowedError' ? 'No tinc permís per fer servir la càmera. El pots donar als ajustos del navegador, o fer una foto normal.' : 'No puc obrir la càmera en directe. Fes una foto normal i la compto igual.'; paint(); } }
}
async function loop(me, v) {
  while (S === me && !me.shot) {
    if (me.ready && v.videoWidth) { const p = await ask(v, v.videoWidth, v.videoHeight); if (S !== me || me.shot) return; me.pts = p; me.live = [...me.live.slice(-4), p.length]; paint(); }
    await new Promise(r => setTimeout(r, 120));
  }
}
async function freeze(src, w, h) {
  const me = S, cv = host.querySelector('canvas'); me.shot = true; me.pts = []; me.busy = true; crop(src, w, h, cv, cv.getContext('2d')); paint();
  const p = await ask(cv, cv.width, cv.height, true); if (S !== me) return; stop(me); me.pts = p; me.busy = false; paint();
}
async function file(e) { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const b = await createImageBitmap(f); await freeze(b, b.width, b.height); } catch { S.nocam = 'Aquesta foto no es pot obrir. Prova-ho amb una altra.'; paint(); } }
const stop = me => { me?.stream?.getTracks().forEach(t => t.stop()); if (me) me.stream = null; };
function close() { stop(S); S = null; paint(); }
function again() { const { players, cards, name, max, done } = S; stop(S); openCamera({ players, cards, name, max, done }); }
function touch(e) {
  if (!S.shot || S.busy) return; const b = e.currentTarget.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
  const near = S.pts.map((p, i) => [Math.hypot(p.x - x, p.y - y), i]).sort((a, b) => a[0] - b[0])[0];
  if (near && near[0] < .045) S.pts.splice(near[1], 1); else S.pts.push({ x, y, v: 1 }); paint();
}
const med = l => [...l].sort((a, b) => a - b)[l.length >> 1] ?? 0;
function paint() {
  if (!host) return; if (!S) { render(nothing, host); return; }
  const n = S.shot ? S.pts.length : med(S.live), one = S.mode === 'una', k = one ? 1 : S.players, b = Math.round(n / k), off = n - b * k, pts = [...S.pts].sort((a, b) => Math.round(a.y * 5) - Math.round(b.y * 5) || a.x - b.x);
  const pick = html`<input type="file" accept="image/*" capture="environment" @change=${file} hidden>`;
  render(html`<div class="camv" role="dialog" aria-modal="true" aria-label="Comptar cartes amb la càmera"><header><b>${S.name ? `Cartes de ${S.name}` : 'Les teves cartes'}</b><button class="ib" aria-label="Tanca" @click=${close}>${ico('x')}</button></header>
    <div class="fr ${S.shot ? 'still' : ''}" @click=${touch}><video playsinline muted ?hidden=${S.shot || !S.stream}></video><canvas width="960" height="960" ?hidden=${!S.shot}></canvas>
      ${S.nocam && !S.shot ? html`<div class="no"><p>${S.nocam}</p><label class="btn pri">${pick}Fes una foto</label></div>` : nothing}
      ${pts.map((p, i) => html`<i class="pt" style="left:${p.x * 100}%;top:${p.y * 100}%">${i + 1}</i>`)}</div>
    <div class="ci">${S.broken ? html`<p class="bad">No s'ha pogut carregar el comptador. Toca les cartes de la foto per comptar-les.</p>` : nothing}
      <div class="cn"><strong>${S.ready || S.shot || S.broken ? n : '…'}</strong><span>${n === 1 ? 'carta' : 'cartes'}</span><em>${n ? html`= <b>${bases(b)}</b>` : nothing}</em></div>
      <p class="${off && S.shot ? 'bad' : 'hint'}">${S.busy ? 'Comptant…' : !S.shot ? (one ? "Posa una carta per cada base que has fet." : 'Escampa totes les cartes que has guanyat, que es vegi un tros de cada una.') : off ? `Amb ${S.players} jugadors, cada base són ${k} cartes: ${off > 0 ? (off === 1 ? 'en sobra 1' : 'en sobren ' + off) : off === -1 ? 'en falta 1' : 'en falten ' + -off}. Toca la foto per corregir-ho.` : 'Si un número no hi va, toca’l. Si falta una carta, toca-la.'}</p>
      <div class="seg">${[['totes', `Totes (÷${S.players})`], ['una', '1 carta per base']].map(([m, t]) => html`<button aria-pressed="${S.mode === m}" @click=${() => { S.mode = m; mem.set('cam.mode', m); paint(); }}>${t}</button>`)}</div>
      ${S.shot ? html`<div class="two"><button class="btn" @click=${again}>Repeteix</button><button class="btn pri" ?disabled=${S.busy || b > S.max} @click=${() => { const f = S.done; close(); f(b); }}>Apunta ${bases(b)}</button></div>${b > S.max ? html`<p class="bad">Aquesta ronda només en queden ${S.max} per apuntar.</p>` : nothing}`
        : html`<div class="two"><label class="btn">${pick}Tria una foto</label><button class="btn pri" ?disabled=${!S.stream || !(S.ready || S.broken)} @click=${() => { const v = host.querySelector('video'); v.videoWidth && freeze(v, v.videoWidth, v.videoHeight); }}>Compta-les</button></div>`}</div></div>`, host);
}

// La càmera, en directe i sense fer fotos: les cartes es van ensenyant i s'apunten soles.
// La imatge no surt mai del mòbil: la xarxa corre aquí mateix.
import { t as _t } from './idioma.js';
import { html, svg, render, nothing, repeat } from './plantilla.js';
import { ico, carta, emblem } from './icons.js';
import { RANKS } from './game.js';
import { V } from './baralles.js';
import { layer } from './back.js';
import { sound } from './sound.js';
import { Count, nearest, pack, unpack, N, BIG } from '../ai/core.js';

const JUNTES = "Poden anar totes quatre a la taula o d'una en una.";
let host, S = null, worker, wait = new Map(), wid = 0;
const PL = { 1: 'asos', 3: 'tresos', 12: 'reis', 11: 'cavalls', 10: 'sotes' }, art = r => (r === 10 ? 'les' : 'els');
const buzz = p => { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(p); } catch { /* res */ } };
export function installCamera() { host = document.createElement('div'); host.id = 'cam'; document.body.append(host); }
const fallen = () => { if (S) S.broken = true; wait.forEach(f => f([])); wait.clear(); paint(); };
function brain() {
  if (worker) return; worker = new Worker(new URL('../ai/worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = e => { const d = e.data; if (d.error) { fallen(); worker = null; return; } if (d.ready) { brain.ready = true; if (S) { S.ready = true; paint(); } return; } wait.get(d.id)?.(d.pts); wait.delete(d.id); };
  worker.onerror = fallen;
}
const canv = n => { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext('2d', { willReadFrequently: true })]; }, [small, sx] = canv(N), [large, lx] = canv(BIG);
function crop(src, w, h, cv, cx) { const s = Math.min(w, h); cx.imageSmoothingQuality = 'high'; cx.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, cv.width, cv.height); }
const look = (src, w, h) => new Promise(res => {
  if (S?.broken) { res([]); return; } crop(src, w, h, large, lx); crop(large, BIG, BIG, small, sx); // la mateixa imatge en petit, per trobar les cartes, i en gran, per mirar-se-les de prop
  const d = sx.getImageData(0, 0, N, N).data, big = lx.getImageData(0, 0, BIG, BIG).data, id = ++wid; let l = 0; for (let i = 1; i < d.length; i += 404) l += d[i]; S.dark = l / (d.length / 404) < 34;
  wait.set(id, res); worker.postMessage({ id, d: d.buffer, big: big.buffer }, [d.buffer, big.buffer]);
});

// ——— La baralla amb què es juga, triada a la sala. Mentre no n'hi ha cap, la càmera la demana.
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u.buffer))), un64 = t => new Int8Array(Uint8Array.from(atob(t), c => c.charCodeAt(0)).buffer);
let cur = null, onLearn = null; const saved = () => cur;
export const learnTo = f => { onLearn = f; };
export function setDeck(d) { if (d?.t === cur?.t) return; cur = d ?? null; if (!S || S.config) return; if (S.teach === 0 && !S.got.length && !S.redo && cur) counting(S); else if (S.ct && !S.acc.size && cur) counting(S); }
const deck = () => (saved()?.l || []).map(([r, t]) => ({ r, e: unpack(un64(t)) }));
function counting(me) { me.teach = undefined; me.got = []; me.pts = []; me.ct = new Count(deck()); net(me); paint(); }
const net = me => { me.vist = new Set(); me.ult = new Map(); me.dubte = null; me.darrera = performance.now(); };

export async function openCamera(o) {
  S = { taken: new Map(), ...o, pts: [], acc: new Map(), off: new Map(), got: [], teach: 0, tt: new Count([]), ready: !!brain.ready }; if (saved() && !o.config) counting(S); brain(); layer.open(close); paint(); film(S);
}
async function film(me) {
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error();
    const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } } });
    if (S !== me) { st.getTracks().forEach(t => t.stop()); return; }
    me.stream?.getTracks().forEach(t => t.stop()); me.stream = st; me.nocam = null; paint(); const v = host.querySelector('video'); v.srcObject = st; await v.play().catch(() => {}); if (!me.on) { me.on = true; loop(me, v); mira(me, v); }
  } catch (e) { if (S === me) { me.nocam = e?.name === 'NotAllowedError' ? 'No tinc permís per fer servir la càmera. Dona-me\'l als ajustos del navegador i torna-hi.' : e?.name === 'NotReadableError' ? 'Una altra aplicació fa servir la càmera. Tanca-la i torna-hi.' : 'No puc obrir la càmera d\'aquest aparell.'; paint(); } }
}
// En bloquejar el mòbil el sistema talla la càmera: en tornar, s'engega sola i el compte continua.
document.addEventListener('visibilitychange', () => { if (!document.hidden && S && !S.nocam && S.stream && S.stream.getVideoTracks().every(t => t.readyState === 'ended' || t.muted)) film(S); });
// El que es veu és el mateix quadrat que llegeix la xarxa, dibuixat aquí: hi ha iPhones que no retallen bé el vídeo i els contorns quedaven desplaçats.
function mira(me, v) {
  if (S !== me) return; const c = host.querySelector('.vp'); if (c && v.videoWidth && !document.hidden) crop(v, v.videoWidth, v.videoHeight, c, c.getContext('2d', { alpha: false }));
  requestAnimationFrame(() => mira(me, v));
}
// Mentre la xarxa mira una imatge ja s'agafa la següent: com més imatges per segon, més de pressa es poden passar les cartes.
async function loop(me, v) {
  let n = 0;
  while (S === me) {
    if (me.ready && v.videoWidth && !document.hidden && n < (me.teach === undefined ? 2 : 1)) {
      const T = me.teach; n++; look(v, v.videoWidth, v.videoHeight).then(p => { n--; if (S !== me || T !== me.teach) return; me.pts = p; if (T === undefined) sweep(me, p); else learn(me, p); paint(); });
    }
    await new Promise(r => setTimeout(r, 12));
  }
}
function flash(t) { const f = (S.flash = { t, k: Math.random() }); setTimeout(() => { if (S?.flash === f) { S.flash = null; paint(); } }, 900); }

// Comptar. La clau és quina carta és (l'as de copes, no «un as»): tornar-la a ensenyar no la compta dos cops.
// A la Fournier de sèrie se sap quina és cadascuna, també les que no puntuen: serveix per ensenyar quines ja s'han vist.
const ORDRE = [1, 3, 12, 11, 10, 2, 4, 5, 6, 7, 8, 9], PALS = ['basto', 'oros', 'copa', 'espasa'], quina = i => (cur?.t === 1 && typeof i === 'number' ? [ORDRE[i >> 2], PALS[i & 3]] : null);
const altres = me => [...met(me)].filter(i => !me.acc.has(i)).reverse();
const nom = c => RANKS.find(q => q[0] === c)[1];
// Ja estan totes: s'atura, ensenya el resultat un moment i ho apunta sol. «Espera» torna a deixar la càmera a les mans de qui compta.
function entrega(me) { if (S !== me) return; clearTimeout(me.fi); const f = me.done, d = saved(), ids = d ? { t: d.t, l: [...met(me)].filter(i => typeof i === 'number') } : null, cnt = tally(me.acc); close(); f(cnt, ids); }
function sweep(me, pts) {
  if (me.fi) return;
  const now = performance.now(); for (const [i, t] of me.off) if (now > t && !pts.some(p => p.id === i)) { me.off.delete(i); me.vist.delete(i); me.ct.oblida(i); } // la que s'ha tret a mà es pot tornar a comptar quan ja no es veu
  me.ct.step(pts); apunta(me, now);
  for (const p of pts) if (p.t.idv !== undefined) me.ult.set(p.t.idv, now);
  for (const i of pendents(me)) if (!me.ct.deck[i].r && !quina(i) && now - (me.ult.get(i) ?? now) > 900) me.ct.oblida(i); // sense nom i sense punts no es pot preguntar: compta com a no vista
  me.dubte = now - me.darrera < 2000 ? null : pendents(me).find(i => now - (me.ult.get(i) ?? now) > 900) ?? null; // ja no es veu, no s'ha pogut confirmar i fa una estona que no en surt cap de nova: es pregunta
  const n = seen(me);
  if (n >= me.cards) { for (const i of pendents(me)) me.ct.oblida(i); me.dubte = null; } // ja hi són totes: el que quedava per confirmar no hi era
  if (n >= me.cards && !me.all) { me.all = true; buzz([30, 50, 90]); if (!me.cont && !me.warn) { sound.nou(); me.fi = setTimeout(() => entrega(me), 2400); } } else if (n < me.cards) me.all = false;
  me.falta = n && n < me.cards && me.dubte === null && now - me.darrera > 3000 ? me.cards - n : 0; // fa estona que no en surt cap de nova: segurament en falta alguna que ha passat enganxada
  // Moltes cartes a la vista i cap de coneguda: deu ser una altra baralla
  if (!me.acc.size && me.ct.got.size < 2) { me.raro ??= new Set(); for (const p of pts) if (p.t.n > 12 && p.id === undefined && p.t.v > .4 && p.t.part > .5) me.raro.add(p.t); } else me.raro = null;
  me.hard = pts.some(p => p.t.n > 9 && !p.no && (p.id === undefined || !me.ct.confirmada(p.id)));
}
// Només s'apunta el que la segona lectura ha confirmat
const pendents = me => [...(me.ct?.got.keys() ?? [])].filter(i => !me.ct.confirmada(i) && !me.off.has(i) && !me.acc.has(i));
function apunta(me, now) {
  for (const i of me.ct.confirmades()) {
    if (me.vist.has(i)) continue; me.vist.add(i); me.darrera = now;
    const c = me.ct.deck[i].r, who = me.taken.get(saved()?.t + ':' + i); if (!c || me.acc.has(i) || me.off.has(i)) continue; // 0: la coneix, però no val punts
    if (me.acc.size >= me.cards) { me.vist.delete(i); me.ct.oblida(i); flash(_t`Només en té ${me.cards}`); continue; } // no se'n poden comptar més de les que toquen
    me.acc.set(i, { c }); buzz(who ? [30, 60, 30] : 25); sound.coin(); flash(`${nom(c)} +${me.cfg['v' + c]}`); if (who) me.warn = _t`Aquest ${nom(c).toLowerCase()} també l'ha comptat ${who}. Repasseu-ho.`;
  }
}
const met = me => new Set((me.ct?.confirmades() ?? []).filter(i => !me.off.has(i)).concat([...me.acc.keys()])), seen = me => Math.min(me.cards, (me.ct?.rest ?? 0) + met(me).size);
// Aprendre. Primer les quatre de cada número que val punts i després la resta, en l'ordre que sigui: cada empremta nova és una carta nova.
// Conèixer-les totes evita confusions i permet saber del cert quan s'han vist totes les que toquen.
const LAST = RANKS.length, need = me => (me.teach === LAST ? me.cfg.deck - 20 : 4);
function learn(me, pts) {
  if (me.done1) { for (const p of pts) p.old = true; return; } const r = me.teach === LAST ? 0 : RANKS[me.teach][0], full = () => me.got.filter(q => q.r === r).length >= need(me); me.tt.step(pts); me.old = null; me.see = pts.length;
  const vis = pts.map(p => p.t);
  for (const p of pts) {
    const t = p.t; if (p.v < .45) continue; if (t.g && !me.got.includes(t.g)) t.g = null;
    if (!t.g) { const n = nearest(me.got.filter(g => !vis.some(z => z.g === g)), t); if (n.s > .72 && t.n > 1) t.g = n.c; else if (n.s > .52 && t.n < 8) continue; } // dues que es veuen alhora són diferents, per molt que s'assemblin
    if (t.g) { p.old = true; if (t.g.r !== r) me.old = t.g.r || null; else if (t.n < 12) t.g.e = t.m; continue; }
    t.st = t.p && Math.hypot(t.p.x - p.f.x, t.p.y - p.f.y) < .025 ? (t.st || 0) + 1 : 0; t.p = p.f; // quieta
    if (t.st < 3 || full()) continue; me.got.push((t.g = { r, e: t.m, img: thumb(p.f) })); p.old = true; buzz(25); sound.coin();
  }
  if (full()) { me.done1 = true; buzz([25, 40, 60]); sound.deal(); setTimeout(() => { if (S === me && me.done1) next(me); }, 1400); }
}
function next(me) {
  me.pts = []; me.done1 = false; me.tt = new Count([]); if (me.teach < LAST) { me.teach++; paint(); return; }
  const d = { v: V, t: Date.now(), l: me.got.map(q => [q.r, b64(pack(q.e))]) }; cur = d; onLearn?.(d, me.replace); if (me.config) { const f = me.done; close(); f?.(); return; } flash('Ja la conec!'); counting(me);
}
function thumb(f) { const [c, x] = canv(1); c.width = 104; c.height = 160; const k = 160 / (f.l * BIG); x.translate(52, 80); x.rotate(-f.a - Math.PI / 2); x.scale(k * f.l * .65 / f.w, k); x.rotate(0); x.drawImage(large, -f.x * BIG, -f.y * BIG); return c.toDataURL('image/jpeg', .8); }

const tally = m => { const o = {}; for (const { c } of m.values()) o[c] = (o[c] || 0) + 1; return o; };
let extra = 0; // afegides a mà
const free = (m, c) => { const i = (saved()?.l || []).findIndex((q, k) => q[0] === c && !m.has(k)); return i >= 0 ? i : 'x' + ++extra; };
const NOMS = { 2: 'dos', 4: 'quatre', 5: 'cinc', 6: 'sis', 7: 'set', 8: 'vuit', 9: 'nou' }, DE = { basto: 'de bastos', oros: "d'oros", copa: 'de copes', espasa: "d'espases" };
function pregunta(i) { const q = quina(i), c = S.ct.deck[i].r; return q ? _t`Hi ha ${q[0] === 10 ? 'la' : q[0] === 1 ? "l'" : 'el'}${q[0] === 1 ? '' : ' '}${(c ? nom(c) : NOMS[q[0]]).toLowerCase()} ${DE[q[1]]}?` : c ? _t`Hi ha un altre ${nom(c).toLowerCase()}?` : 'Hi ha una altra carta que no val punts?'; }
function respon(si) { const i = S.dubte, now = performance.now(); if (i === null) return; S.dubte = null; if (si) { S.ct.vots.set(i, { a: 9, d: 0 }); apunta(S, now); } else { S.ct.oblida(i); S.off.set(i, now + 1500); } paint(); }
function bump(c, d) { if (d > 0) { if ((tally(S.acc)[c] || 0) < 4 && S.acc.size < S.cards) S.acc.set(free(S.acc, c), { c }); } else { const k = [...S.acc].filter(q => q[1].c === c).at(-1); if (k) drop(k[0]); } paint(); }
function drop(i) { clearTimeout(S.fi); S.fi = 0; S.cont = true; S.acc.delete(i); if (S.ct?.got.has(i)) S.off.set(i, performance.now() + 2500); S.warn = null; paint(); }
function reset() { S.cont = false; S.all = false; S.acc.clear(); S.off.clear(); S.warn = null; S.ct = new Count(deck()); net(S); paint(); }
function close() { clearTimeout(S?.fi); S?.stream?.getTracks().forEach(t => t.stop()); S?.cast?.({ off: 1 }); S = null; layer.done(); paint(); }
// El que es va comptant, a la tele: quines cartes van caient i quantes se n'han vist. No s'envia cap imatge, només els números.
function air(me) {
  if (!me.cast || me.teach !== undefined || !me.stream) return; const l = [...me.acc].map(([i, q]) => [i, q.c]), n = seen(me), key = JSON.stringify([l, n]), now = Date.now(); if (key === me.airK && now - me.airT < 2500) return;
  me.airK = key; me.airT = now; me.cast({ n, m: me.cards, l });
}
function reteach() { Object.assign(S, { teach: 0, got: [], tt: new Count([]), pts: [], done1: false, redo: true }); paint(); }

// El contorn de cada carta damunt la imatge: groc mentre la llegeix, verd si ja està comptada, blanc si no val punts.
function outline(p) {
  const { x, y, l, w, a } = p.f, c = Math.cos(a), s = Math.sin(a), q = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => `${((x + c * i * l / 2 - s * j * w / 2) * 100).toFixed(1)},${((y + s * i * l / 2 + c * j * w / 2) * 100).toFixed(1)}`).join(' ');
  const k = S.teach !== undefined ? (p.old ? 'fet' : '') : p.id !== undefined && (S.acc.has(p.id) || S.ct.confirmada(p.id)) ? 'fet' : p.no ? 'nul' : ''; return svg`<polygon class=${k} points=${q}/>${k === 'fet' ? svg`<g transform="translate(${p.x * 100} ${p.y * 100})"><circle r="4.4"/><path d="M-1.9 .1L-.5 1.5 2 -1.4"/></g>` : nothing}`;
}
function paint() {
  if (!host) return; if (!S) { render(nothing, host); return; } air(S);
  const T = S.teach === undefined ? null : S.teach === LAST ? [0] : RANKS[S.teach], all = T && !T[0], sayT = T && !all && _t`${art(T[0])} quatre ${PL[T[0]]}`, cnt = tally(S.acc), sum = Object.entries(cnt).reduce((a, [c, k]) => a + S.cfg['v' + c] * k, 0), mine = T ? S.got.filter(g => g.r === T[0]) : [], n = seen(S), full = n >= S.cards;
  render(html`<div class="camv" role="dialog" aria-modal="true" aria-label="Comptar les cartes amb la càmera"><header><b>${T ? _t`Conèixer la baralla, ${S.teach + 1} de ${LAST + 1}` : S.name ? _t`Cartes de ${S.name}` : 'Les teves cartes'}</b><button class="ib" aria-label="Tanca" @click=${close}>${ico('x')}</button></header>
    <div class="fw"><div class="fr"><video playsinline muted ?hidden=${!S.stream}></video><canvas class="vp" width="800" height="800" ?hidden=${!S.stream}></canvas>
      ${S.nocam ? html`<div class="no"><p>${S.nocam}</p><p>També pots tocar les cartes a mà.</p><button class="btn pri" @click=${close}>Torna enrere</button></div>` : !S.ready && !S.broken ? html`<div class="no"><p>Preparant la càmera…</p></div>` : nothing}
      <svg class="marc" viewBox="0 0 100 100" aria-hidden="true">${S.pts.map(outline)}</svg>
      ${S.flash ? html`<div class="flash">${S.flash.t}</div>` : S.stream && S.dark ? html`<div class="flash avis">Falta llum</div>` : !T && S.falta ? html`<div class="flash avis falta">${S.falta === 1 ? 'En falta 1' : _t`En falten ${S.falta}`}<small>Torna a passar-les. Les que ja tinc surten marcades</small></div>` : !T && S.hard ? html`<div class="flash avis">Acosta-t'hi o destapa-la una mica</div>` : nothing}</div></div>
    <div class="ci">${S.broken ? html`<p class="bad">No s'ha pogut carregar el lector. Tanca i toca les cartes a mà.</p>` : nothing}
      ${T ? html`${S.teach || mine.length ? nothing : html`<p class="hint">Ensenya'm la baralla un sol cop i la reconeixeré sempre, també als altres mòbils. Anirem per números.</p>`}<h2>${all ? 'I ara, tota la resta' : _t`Ensenya'm ${sayT}`}</h2>
        ${all ? html`<div class="vist ${mine.length >= need(S) ? 'ple' : ''}"><i style="--p:${mine.length / need(S)}"></i><span>${mine.length} de ${need(S)}</span></div>` : nothing}
        <div class="slots ${all ? 'tira' : ''}">${(all ? [...mine].reverse() : [0, 1, 2, 3].map(i => mine[i])).map(m => m ? html`<button aria-label="Treu aquesta mostra" @click=${() => { if (!S.done1) { S.got = S.got.filter(g => g !== m); S.tt = new Count([]); paint(); } }}><img alt="" src=${m.img}></button>` : html`<span></span>`)}</div>
        <p class="${S.old && !all ? 'bad' : 'hint'}">${mine.length === need(S) ? 'Perfecte!' : all ? 'Els dosos i del quatre al nou, en l\'ordre que vulguis. Estén-ne unes quantes, sense tapar-se, i ves canviant-les.'.replace('nou', S.cfg.deck === 40 ? 'set' : 'nou') : S.old && !mine.length ? _t`Treu ${art(S.old)} ${PL[S.old]}, que ja ${art(S.old)} tinc.` : mine.length ? _t`En tinc ${mine.length}. Si alguna no és bona, toca-la per treure-la.` : T[0] === 10 ? _t`La sota d'oros, la de copes, la d'espases i la de bastos. ${JUNTES}` : _t`${{ 1: "L'as", 3: 'El tres', 12: 'El rei', 11: 'El cavall' }[T[0]]} d'oros, el de copes, el d'espases i el de bastos. ${JUNTES}`}</p>
        ${all ? html`<button class="btn" @click=${() => { S.done1 = true; next(S); }}>${mine.length > need(S) * .8 ? 'Ja les he passat totes' : 'Salta aquest pas'}</button>` : S.teach && !mine.length ? html`<button class="lnk" @click=${() => { S.teach--; S.got = S.got.filter(g => g.r !== RANKS[S.teach][0]); S.tt = new Count([]); paint(); }}>${ico('undo')} Repeteix ${art(RANKS[S.teach - 1][0])} ${PL[RANKS[S.teach - 1][0]]}</button>` : nothing}
        ${all ? nothing : html`<button class="lnk" @click=${() => { if (saved() && !S.config) counting(S); else close(); }}>${S.config ? 'Deixa-ho per a més tard' : saved() ? 'Deixa-ho com estava' : 'Ara no, les tocaré a mà'}</button>`}`
        : html`<div class="cap"><div class="tot"><strong>${sum}</strong><span>${sum === 1 ? 'punt' : 'punts'}</span></div>
          <div class="vist ${full ? 'ple' : ''}"><i style="--p:${n / S.cards}"></i><span>${full ? html`${ico('check')} ${S.cards === 1 ? 'Vista' : _t`Totes ${S.cards}`}` : `${n} de ${S.cards} ${S.cards === 1 ? 'carta' : 'cartes'}`}</span></div></div>
        ${S.man ? html`<ul class="list">${RANKS.map(([r, t]) => html`<li><button aria-label="Treu un ${t}" ?disabled=${!cnt[r]} @click=${() => bump(r, -1)}>${ico('minus')}</button><div><b>${t}</b><span>${cnt[r] || 0}</span></div><button aria-label="Afegeix un ${t}" ?disabled=${(cnt[r] || 0) >= 4 || S.acc.size >= S.cards} @click=${() => bump(r, 1)}>${ico('plus')}</button></li>`)}</ul>`
        : S.raro?.size > 4 ? html`<div class="raro"><p class="bad">No reconec aquestes cartes. És una altra baralla?</p><button class="btn" @click=${reteach}>Configura-la</button></div>`
        : S.dubte !== null && S.dubte !== undefined ? html`<div class="dubte">${S.ct.deck[S.dubte].r ? carta(S.ct.deck[S.dubte].r) : nothing}<div><b>${pregunta(S.dubte)}</b><small>L'he vista massa poc. Torna-la a passar o digue-m'ho tu.</small><div><button class="btn sm pri" @click=${() => respon(true)}>Sí, hi és</button><button class="btn sm" @click=${() => respon(false)}>No</button></div></div></div>`
        : html`<div class="got">${S.acc.size ? repeat([...S.acc].reverse(), q => q[0], ([i, q]) => html`<button aria-label="Treu ${nom(q.c)}" @click=${() => drop(i)}>${carta(q.c)}${quina(i) ? html`<u>${emblem(quina(i)[1])}</u>` : nothing}<em>+${S.cfg['v' + q.c]}</em></button>`) : n ? nothing : html`<p class="hint">Passa-les totes, també les que no valen res.</p>`}${n > S.acc.size && altres(S).length ? html`<span class="alt" aria-label="Vistes que no valen punts">${altres(S).map(i => { const q = quina(i); return html`<i>${q ? html`${q[0]}${emblem(q[1])}` : ico('check')}</i>`; })}</span>` : nothing}</div>`}
        ${S.warn ? html`<p class="bad">${S.warn}</p>` : nothing}
        <button class="btn pri xl ${S.fi ? 'fi-ja' : ''}" ?disabled=${S.dubte !== null && S.dubte !== undefined && !S.man} @click=${() => entrega(S)}><span>${S.fi ? html`Fet! ${sum} ${sum === 1 ? 'punt' : 'punts'}` : _t`Suma ${sum} punts`}</span></button>
        <div class="lnks">${S.fi ? html`<button class="lnk" @click=${() => { clearTimeout(S.fi); S.fi = 0; S.cont = true; paint(); }}>Espera, vull repassar-ho</button>` : html`<button class="lnk" @click=${() => { S.man = !S.man; S.cont = true; paint(); }}>${S.man ? 'Amaga' : 'Afegeix a mà'}</button><button class="lnk" ?disabled=${!seen(S)} @click=${reset}>Torna a zero</button>`}</div>`}</div></div>`, host);
}

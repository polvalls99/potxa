// Peces comunes a la tele i al mòbil: gràfic, full de punts, monedes, regles.
import { t as _t, llista, idioma, IDIOMES } from './idioma.js';
import { html, svg, nothing, unsafeSVG, ref } from './plantilla.js';
import qrcode from '../vendor/qrcode.mjs';
import { emblem, cara, emblemRaw, ico } from './icons.js';
import { partides, esborra } from './arxiu.js';
import { resumeix, clau, palmares } from './historial.js';
import { galeria, jo } from './cares.js';
import * as g from './game.js';

export const sign = v => (v > 0 ? '+' + v : v < 0 ? '−' + -v : '0');
export const num = v => (v < 0 ? '−' + -v : String(v));
export const joinUrl = code => location.origin + location.pathname + (location.hostname === 'localhost' ? location.search : '') + '#' + code;
export const bases = n => (n === 1 ? '1 base' : n + ' bases');

// Demanades = forats; cada base feta n'omple un; les que sobren, en vermell.
export function coins(bid, won, cards) {
  if (bid === null) return nothing;
  const w = won ?? 0, n = Math.max(bid, w);
  if (n === 0) return html`<div class="coins zero">Cap</div>`;
  return html`<div class="coins ${n > 5 ? 'many' : n > 3 ? 'mid' : ''}" role="img" aria-label="Demana ${bid}, en porta ${w}">${Array.from({ length: n }, (_, i) =>
    html`<i class="${i < Math.min(bid, w) ? 'on' : i < bid ? '' : 'extra'}"></i>`)}</div>`;
}

export function balance(R) {
  if (!R.allBid) return { a: `${R.sumB} de ${R.cards}`, b: R.nb ? 'demanades de moment' : 'demanades' };
  const d = R.sumB - R.cards;
  return { a: `${R.sumB} de ${R.cards}`, b: d === 0 ? 'demanades: van justes' : d > 0 ? _t`demanades: ${d === 1 ? 'en falta 1' : 'en falten ' + d}` : _t`demanades: ${d === -1 ? 'en sobra 1' : 'en sobren ' + -d}` };
}

// L'escala de rondes: un graó per ronda, amb la d'ara en or.
export const stair = G => { const m = Math.max(...G.seq); return html`<div class="stair" role="img" aria-label="Ronda ${G.played + 1} de ${G.rounds.length}">${G.rounds.map((R, i) => html`<i class="${i < G.played ? 'fet' : i === G.current ? 'ara' : ''}" style="--v:${R.cards / m}"></i>`)}</div>`; };

const qc = {};
export function qr(code) {
  const url = joinUrl(code);
  return (qc[url] ??= (() => {
    const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(); let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return html`<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges" role="img" aria-label="Codi QR per entrar a la sala ${code}"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#12163a"/></svg>`;
  })());
}

// ——— Gràfic: punts acumulats per ronda i, a sota, les cartes de cada ronda.
const size = new WeakMap(), ro = new ResizeObserver(es => { let c = false; for (const e of es) { const { width: w, height: h } = e.contentRect, o = size.get(e.target); if (!o || Math.abs(o.w - w) > 1 || Math.abs(o.h - h) > 1) { size.set(e.target, { w, h }); c = true; } } if (c) dispatchEvent(new Event('potxa:draw')); });
const boxes = {};
export function chart(room, key, px = 1) {
  const el = boxes[key], sz = (el && size.get(el)) || { w: 800, h: 380 };
  const on = ref(e => { if (e && boxes[key] !== e) { boxes[key] = e; ro.observe(e); } });
  return html`<div class="chart" ${on}>${draw(room, sz.w, sz.h, px, key)}</div>`;
}
const hov = {};
function draw(room, W, H, px, key) {
  const G = room.G, N = G.rounds.length; if (W < 40 || H < 40) return nothing;
  const fs = (key === 'tv' ? 18 : 13) * px, em = (G.order.some(p => room.P[p]?.img) ? 40 : 31) * px, padL = (key === 'tv' ? 50 : 40) * px, padR = em * 1.35, padT = em * .6, barH = Math.min(H * .16, 52 * px), padB = barH + fs * 1.9;
  const pl = G.rounds.slice(0, G.played);
  const all = [0, ...pl.flatMap(R => G.order.map(p => R.tot[p]))];
  let lo = Math.min(...all), hi = Math.max(...all, 30); const step = nice((hi - lo) / 5); lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const X = i => padL + (W - padL - padR) * (i / N), Y = v => padT + (H - padT - padB) * (1 - (v - lo) / (hi - lo));
  const cw = (W - padL - padR) / N, mx = Math.max(...G.seq), base = H - fs * .3;
  const ticks = []; for (let v = lo; v <= hi + 1e-6; v += step) ticks.push(v);
  const lines = G.order.map(p => ({ p, c: room.P[p]?.c || '#555', pts: [[0, 0], ...pl.map((R, i) => [i + 1, R.tot[p]])] }));
  // Emblemes al final de cada línia, separats perquè no es trepitgin
  const ends = lines.map(l => ({ ...l, y0: Y(l.pts.at(-1)[1]) })).sort((a, b) => a.y0 - b.y0 || G.order.indexOf(a.p) - G.order.indexOf(b.p));
  const gap = Math.min(em * .92, (H - padT - padB - em * .5) / Math.max(1, ends.length - 1)); ends.forEach((e, i) => { e.y = i ? Math.max(e.y0, ends[i - 1].y + gap) : e.y0; });
  const lim = H - padB - em * .5 + fs * .5; for (let i = ends.length - 1, m = lim; i >= 0; i--) { ends[i].y = Math.min(ends[i].y, m); m = ends[i].y - gap; }
  const ex = X(G.played) + em * .72, h = hov[key];
  const mv = e => { const b = e.currentTarget.getBoundingClientRect(), i = Math.round((e.clientX - b.left - padL) / cw); hov[key] = i >= 1 && i <= G.played ? i : null; dispatchEvent(new Event('potxa:draw')); };
  const out = () => { hov[key] = null; dispatchEvent(new Event('potxa:draw')); };
  return html`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="font-size:${fs}px" @pointermove=${mv} @pointerdown=${mv} @pointerleave=${out} role="img" aria-label="Punts acumulats per ronda">
    ${ticks.map(v => svg`<line class="${v === 0 ? 'zero' : 'grid'}" x1="${padL}" x2="${W - padR * .2}" y1="${Y(v)}" y2="${Y(v)}"/><text class="tk" x="${padL - 8 * px}" y="${Y(v) + fs * .35}" text-anchor="end">${num(v)}</text>`)}
    ${G.rounds.map((R, i) => { const bh = Math.max(3, barH * R.cards / mx), lab = cw > fs * 1.15; return svg`<rect class="bar ${i < G.played ? 'done' : i === G.current ? 'now' : ''}" x="${X(i) + Math.min(2, cw * .12)}" width="${Math.max(1.5, cw - Math.min(4, cw * .24))}" y="${base - fs * 0 - bh}" height="${bh}" rx="${Math.min(3, cw / 4)}"/>${lab ? svg`<text class="bt ${i === G.current ? 'now' : ''}" x="${X(i) + cw / 2}" y="${base - bh - fs * .3}" text-anchor="middle">${R.cards}</text>` : nothing}`; })}
    ${G.current >= 0 ? svg`<rect class="col" x="${X(G.current)}" width="${cw}" y="${padT * .4}" height="${H - padB - padT * .4}"/>` : nothing}
    ${lines.map(l => svg`<polyline class="halo" stroke-width="${7 * px}" points="${l.pts.map(q => X(q[0]) + ',' + Y(q[1])).join(' ')}"/>`)}
    ${lines.map(l => svg`<polyline class="ln" stroke="${l.c}" stroke-width="${3.4 * px}" points="${l.pts.map(q => X(q[0]) + ',' + Y(q[1])).join(' ')}"/>`)}
    ${h ? svg`<line class="cross" x1="${X(h)}" x2="${X(h)}" y1="${padT}" y2="${H - padB}"/>` : nothing}
    ${ends.map(e => svg`<g>${Math.abs(e.y - e.y0) > 3 ? svg`<line class="lead" x1="${X(G.played)}" y1="${e.y0}" x2="${ex}" y2="${e.y}" stroke="${e.c}"/>` : nothing}<g style="transform:translate(${ex - em / 2}px,${e.y - em / 2}px) scale(${em / 64})" class="end"><circle cx="32" cy="32" r="33" fill="#fff" stroke="${e.c}" stroke-width="5"/>${room.P[e.p]?.img ? svg`<image href=${room.P[e.p].img} x="0" y="0" width="64" height="64" preserveAspectRatio="xMidYMid slice" style="clip-path:circle(30px at 32px 32px)"/>` : svg`<g transform="translate(10 10) scale(.69)">${unsafeSVG(emblemRaw(room.P[e.p]?.e))}</g>`}</g></g>`)}
  </svg>${h ? tip(room, h, X(h), W) : nothing}`;
}
function tip(room, i, x, W) {
  const G = room.G, R = G.rounds[i - 1], l = [...G.order].sort((a, b) => R.tot[b] - R.tot[a]);
  return html`<div class="tip" style="${x > W / 2 ? `right:${W - x + 12}px` : `left:${x + 12}px`}"><b>Ronda ${i}, ${R.cards === 1 ? '1 carta' : R.cards + ' cartes'}</b>${l.map(p => html`<div>${cara(room.P[p])}<span>${room.P[p]?.n}</span><b>${num(R.tot[p])}</b><em class="${R.pts[p] > 0 ? 'up' : 'dn'}">${sign(R.pts[p])}</em></div>`)}</div>`;
}
const nice = v => { const p = 10 ** Math.floor(Math.log10(Math.max(v, 1))), m = v / p; return Math.max(5, (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p); };

// ——— Full de punts
export function sheet(room, { from = 0, to = 1e9, onRow, names = true } = {}) {
  const G = room.G, rs = G.rounds.slice(from, to);
  return html`<table class="sheet" style="--n:${G.order.length};--rows:${rs.length}"><thead><tr><th class="c0">Cartes</th>${G.order.map(p => html`<th style="--c:${room.P[p]?.c}">${cara(room.P[p])}${names ? html`<span>${room.P[p]?.n}</span>` : nothing}</th>`)}</tr></thead>
  <tbody>${rs.map(R => { const now = R.r === G.current, done = R.r < G.played; return html`<tr class="${now ? 'now' : done ? 'done' : 'next'} ${onRow && done ? 'fixable' : ''}" @click=${() => onRow && done && onRow(R.r)}>
    <th class="c0">${R.cards}${R.trump && R.trump !== 'cap' ? emblem(R.trump) : nothing}</th>
    ${G.order.map(p => { const b = R.bids[p], w = R.won[p]; return html`<td class="${done ? (R.pts[p] > 0 || b === w ? 'hit' : 'miss') : ''}">${done ? html`<b>${num(R.tot[p])}</b><small>${w ?? 0}/${b}</small>` : now && b !== null ? html`<small class="dem">demana</small><b>${b}</b>` : nothing}</td>`; })}</tr>`; })}</tbody></table>`;
}

// ——— Estil
export const estils = (cur, on) => html`<div class="estils" role="radiogroup" aria-label="Estil">${Object.entries(g.ESTILS).map(([k, [t]]) => html`<button type="button" role="radio" aria-checked="${k === cur}" @click=${() => on(k)}><span class="mos ${k}" aria-hidden="true"><i>7</i><i>3</i><i>1</i></span>${t}</button>`)}</div>`;

// ——— Regles
const seg = (v, opts, on) => html`<div class="seg">${opts.map(([k, t]) => html`<button type="button" aria-pressed="${v === k}" @click=${() => on(k)}>${t}</button>`)}</div>`;
const step = (v, on, by = 1, min = 0, max = 100, show = v) => html`<div class="step"><button type="button" aria-label="Menys" ?disabled=${v <= min} @click=${() => on(Math.max(min, v - by))}>${ico('minus')}</button><output>${show}</output><button type="button" aria-label="Més" ?disabled=${v >= max} @click=${() => on(Math.min(max, v + by))}>${ico('plus')}</button></div>`;
// Quantes rondes i com van: ben visible abans de començar
const barres = (seq, cur = -1) => html`<p class="seq ${seq.length > 20 ? 'dense' : ''}">${seq.map((v, i) => html`<i class="${i < cur ? 'fet' : i === cur ? 'ara' : ''}" style="--v:${v / Math.max(...seq)}"><b>${v}</b></i>`)}</p>`;
export const idiomes = on => html`<div class="seg idi" role="group" aria-label="Idioma">${IDIOMES.map(([k, n]) => html`<button lang=${k} aria-pressed="${idioma() === k}" @click=${() => on(k)}>${n}</button>`)}</div>`;
export function rondes(room) {
  const c = room.cfg, n = Math.max(2, room.players.length), seq = g.buildRounds(c, n), M = Math.max(...seq), top = Math.floor(c.deck / n), forma = c.shape === 'anada' ? 'anada' : 'tornada';
  return html`<section class="rnd"><div class="rt"><h2>Fins a ${M} ${M === 1 ? 'carta' : 'cartes'}, ${seq.length} rondes</h2>${step(M, v => room.setCfg({ max: v, rondes: 0, shape: forma }), 1, 1, top, M)}</div>
    ${barres(seq)}${seg(c.shape, [['tornada', 'Pujar i baixar'], ['anada', 'Només pujar']], v => room.setCfg({ shape: v, rondes: 0 }))}${c.max > top && (c.shape === 'tornada' || c.shape === 'anada') ? html`<p class="hint">Sou ${n}: amb ${c.deck} cartes, no n'hi ha per a més de ${top} cadascú.</p>` : nothing}</section>`;
}
export function rondesAra(room) {
  const G = room.G, N = G.seq.length, c = G.current + 1, M = Math.max(...G.seq.slice(G.current)), top = room.topMax(), queden = N - c;
  return html`<section class="rnd"><div class="rt"><h2>Fins a ${M} ${M === 1 ? 'carta' : 'cartes'}, ${N} rondes</h2></div>${barres(G.seq, G.current)}
    <label class="line"><span>Fins a quantes cartes<small>Sou ${G.order.length}: com a molt, ${top}</small></span>${step(M, v => room.canviaMax(v), 1, 1, top, M)}</label>
    <label class="line"><span>Rondes en total</span>${step(N, v => room.canviaRondes(v), 1, c, 60, N)}</label>
    <p class="hint">${queden ? _t`Després d'aquesta en ${queden === 1 ? 'queda 1' : _t`queden ${queden}`}.` : 'Aquesta serà l’última.'} El que ja heu jugat no canvia.</p></section>`;
}
export function rules(room) {
  const c = room.cfg, n = Math.max(2, room.players.length), set = o => room.setCfg(o), seq = g.buildRounds(c, n), top = Math.floor(c.deck / n);
  return html`<div class="rules">
    <section><h3>Rondes</h3>
      ${barres(seq)}
      <p class="hint">${seq.length} rondes amb ${n} jugadors.</p>
      ${seg(c.shape, [['tornada', 'Pujar i baixar'], ['classica', 'Llarga'], ['anada', 'Només pujar'], ['mida', 'La meva']], v => set({ shape: v, rondes: 0, ...(v === 'mida' && !c.custom ? { custom: seq.join(' ') } : {}) }))}
      <p class="hint">${{ classica: "Tantes rondes d'1 carta com jugadors, es puja, es repeteix el màxim i es torna a baixar.", tornada: "Es comença amb 1 carta, es puja fins al màxim, que es juga dos cops, i es torna a baixar fins a 1.", anada: "Es comença amb 1 carta i se'n reparteix una més a cada ronda.", mida: 'Escriu quantes cartes es reparteixen a cada ronda, en ordre.' }[c.shape]}</p>
      ${c.shape === 'mida' ? html`<textarea rows="2" inputmode="text" aria-label="Cartes de cada ronda" .value=${c.custom} @change=${e => set({ custom: e.target.value })}></textarea>` : html`<label class="line"><span>Màxim de cartes</span>${step(c.max > 0 ? Math.min(c.max, top) : top, v => set({ max: v, rondes: 0 }), 1, 1, top)}</label>`}
      <label class="line"><span>Baralla</span>${seg(c.deck, [[48, '48 cartes'], [40, '40 (sense 8 ni 9)']], v => set({ deck: v }))}</label></section>
    <section><h3>Punts</h3>
      <label class="line"><span>Clavar-la</span>${step(c.hit, v => set({ hit: v }), 1, 0, 50, '+' + c.hit)}</label>
      <label class="line"><span>I per cada base feta</span>${step(c.per, v => set({ per: v }), 1, 0, 50, '+' + c.per)}</label>
      <label class="line"><span>Fallar, per cada base de diferència</span>${step(c.miss, v => set({ miss: v }), 1, 0, 50, c.miss ? '−' + c.miss : '0')}</label>
      <label class="line"><span>Sumar els punts de les cartes guanyades</span>${seg(c.cp, [['encert', "Només si l'encertes"], ['sempre', 'Sempre'], ['no', 'No']], v => set({ cp: v }))}</label>
      ${c.cp !== 'no' ? html`<div class="vals">${g.RANKS.map(([r, t]) => html`<label><span>${t}</span><input type="number" inputmode="numeric" min="0" max="99" .value=${String(c['v' + r])} @change=${e => set({ ['v' + r]: Math.max(0, Math.min(99, Math.round(+e.target.value) || 0)) })}></label>`)}</div>` : nothing}
      <label class="line"><span>Demanar-les totes i fer-les (5 cartes o més)</span>${seg(c.full, [[0, 'Normal'], [2, 'Doble'], [100, '100 punts']], v => set({ full: v }))}</label></section>
  </div>`;
}
export const rulesLine = c => _t`Clavar-la +${c.hit} i +${c.per} per base; fallar −${c.miss} per base de diferència${c.cp === 'no' ? '' : c.cp === 'encert' ? ". Qui l'encerta suma les cartes" : '. Tothom suma les cartes'}`;

// ——— El palmarès: una corona per partida guanyada
export const palma = () => { const P = palmares(partides()); return n => P[clau(n)] ?? { w: 0, g: 0, ult: false }; };
export const corones = w => w ? html`<span class="cors" role="img" aria-label="${w === 1 ? '1 victòria' : w + ' victòries'}">${w > 5 ? html`${ico('crown')}<b>${w}</b>` : Array.from({ length: w }, () => ico('crown'))}</span>` : nothing;
// ——— L'historial de sempre
const dia = t => new Date(t).toLocaleDateString(idioma(), { day: 'numeric', month: 'short', year: 'numeric' });
let histObert = null; // partida que s'està a punt d'esborrar
const POS = ['', '1r', '2n', '3r', '4t', '5è', '6è', '7è', '8è'];
export function historial(sala = {}, qui = jo()) {
  const cares = { ...galeria(), ...sala }, jk = qui && clau(qui);
  const l = partides(), H = resumeix(l), pt = n => `${n} ${n === 1 ? 'punt' : 'punts'}`, re = [];
  if (!l.length) return html`<h1>Historial</h1><p class="hint">Encara no hi ha cap partida apuntada. Hi sortiran soles quan les acabeu, si heu jugat almenys 5 rondes i la meitat de les previstes.</p>`;
  if (H.rec.punts) re.push(['Més punts en una partida', H.rec.punts.n, pt(H.rec.punts.v), dia(H.rec.punts.t)]);
  if (H.rec.ronda) re.push(['La ronda més bona', H.rec.ronda.n, pt(H.rec.ronda.v), dia(H.rec.ronda.t)]);
  if (H.rec.ratxa?.v > 2) re.push(['La ratxa més llarga', H.rec.ratxa.n, _t`${H.rec.ratxa.v} rondes clavades seguides`, dia(H.rec.ratxa.t)]);
  if (H.optimista) re.push(['Qui sempre en demana de més', H.optimista.n, _t`${H.optimista.v.toFixed(1).replace('.', ',')} bases que no arriben per partida`]);
  if (H.golafre) re.push(['Qui sempre en fa de més', H.golafre.n, _t`${H.golafre.v.toFixed(1).replace('.', ',')} bases de més per partida`]);
  const top = Math.max(1, ...H.j.map(a => a.w));
  const meu = jk && H.j.find(a => a.c === jk), mies = meu ? [...l].reverse().map(e => [e, e.j.find(q => clau(q.n) === jk)]).filter(z => z[1]) : [];
  return html`<h1>Historial</h1>${meu ? html`<section class="tu" style="--c:${cares[jk]?.c ?? 'var(--fluix)'}">${cares[jk] ? cara(cares[jk]) : nothing}<div><b>${meu.n}</b><span>${meu.w} ${meu.w === 1 ? 'victòria' : 'victòries'} en ${meu.g === 1 ? '1 partida' : _t`${meu.g} partides`}. Claves el ${Math.round(meu.enc * 100)}%, i el teu màxim són ${pt(Math.max(...mies.map(z => z[1].s)))}.</span><ol aria-label="Com has quedat a les últimes partides">${mies.slice(0, 8).reverse().map(([, q]) => html`<li class=${q.k === 1 ? 'or' : ''}>${POS[q.k]}</li>`)}</ol></div></section>` : nothing}<p class="hint">${l.length === 1 ? '1 partida' : _t`${l.length} partides`} des del ${dia(Math.min(...l.map(e => e.t)))}</p>
    <ol class="hj">${H.j.map(a => { const P = cares[a.c]; return html`<li style="--c:${P?.c ?? 'var(--fluix)'};--w:${a.w / top}"><i>${a.k}</i>${P ? cara(P) : html`<span></span>`}<div><b>${a.n}</b><small>${a.g === 1 ? '1 partida' : _t`${a.g} partides`}, clava el ${Math.round(a.enc * 100)}%</small><s></s></div><strong>${a.w}<small>${a.w === 1 ? 'victòria' : 'victòries'}</small></strong></li>`; })}</ol>
    ${re.length ? html`<h2>Rècords</h2><ul class="hr">${re.map(([t, n, x, d]) => html`<li><span>${t}</span><b>${n}</b><small>${x}${d ? `, ${d}` : ''}</small></li>`)}</ul>` : nothing}
    <h2>Partides</h2><ul class="hp">${[...l].reverse().slice(0, 60).map(e => { const s = [...e.j].sort((a, b) => a.k - b.k); const m = jk && e.j.find(q => clau(q.n) === jk); return html`<li><div><b>${llista(s.filter(q => q.k === 1).map(q => q.n))}</b><small>${dia(e.t)}, ${e.r} rondes${m && m.k > 1 ? _t`. Vas quedar ${POS[m.k]}` : ''}</small><p>${s.map(q => `${q.n} ${num(q.s)}`).join(', ')}</p></div>${histObert === e.id ? html`<button class="btn sm dng" @click=${() => { histObert = null; esborra([e.id]); }}>Esborra-la</button>` : html`<button class="ib" aria-label="Esborra aquesta partida" @click=${() => { histObert = e.id; dispatchEvent(new Event('potxa:draw')); }}>${ico('x')}</button>`}</li>`; })}</ul>`;
}

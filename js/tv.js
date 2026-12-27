import { t as _t, llista, conj, idioma } from './idioma.js';
import { viu } from './vius.js';
import { html, nothing, repeat } from './plantilla.js';
import { emblem, cara, ico, carta } from './icons.js';
import * as g from './game.js';
import { coins, balance, chart, sheet, rules, idiomes, rulesLine, rondes, qr, num, sign, bases, estils, historial } from './views.js';
import { Phone } from './phone.js';
import { sound, music } from './sound.js';
import { triaIdioma } from './idioma.js';
import { anunci, final, relleu, resum } from './moments.js';
import { partides } from './arxiu.js';
import { resumeix, clau } from './historial.js';

const REVEAL = 8000, ESCENA = 4200;
export class TV {
  constructor(room, redraw, leave, setMusic) {
    Object.assign(this, { room, redraw, leave, setMusic, drawer: false, modal: null, reveal: null, was: null });
    this.phone = new Phone(room, redraw, { embed: true });
    this.live = new Map(); room.net.onCast = o => this.cast(o); room.net.onOrdre = o => this.ordre(o);
    room.net.me.info = () => ({ role: 'tv', seat: null, est: { h: this.modal === 'hist', m: music.want, e: sound.on, i: idioma(), q: document.documentElement.hasAttribute('data-quiet'), l: sound.locked, n: partides().length, p: !!(this.film || this.mom || this.reveal) } }); room.net.hello();
    this.key = e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (this.film || this.mom) { this.passa(); if (this.film || k === ' ' || k === 'enter' || k === 'escape') return; } if (k === 'h' && partides().length) this.modal = this.modal === 'hist' ? null : 'hist'; else if (k === 'escape') { this.drawer = false; this.modal = null; this.reveal = null; } else if (k === 'a') this.drawer = !this.drawer; else if (k === 'f') this.fs(); else if (k === 'm') { if (!this.room.G) this.setMusic(!music.want); } else return; e.preventDefault(); redraw(); };
    addEventListener('keydown', this.key); sound.unlock(); setTimeout(redraw, 800);
    this.mm = () => { const el = document.querySelector('.tv'); if (!el) return; el.classList.add('moving'); clearTimeout(this.mt); this.mt = setTimeout(() => el.classList.remove('moving'), 2600); }; addEventListener('pointermove', this.mm);
  }
  // Algú compta amb la càmera: les seves cartes van caient aquí, en directe
  cast(o) {
    const G = this.room.G, R = G?.round; if (!R || o.g !== G.id || o.r !== R.r || !G.order.includes(o.p)) return;
    if (o.off || !Array.isArray(o.l)) this.live.delete(o.p);
    else {
      const e = this.live.get(o.p) ?? { l: [] }, l = o.l.slice(0, 20).filter(q => g.RANKS.some(r => r[0] === q[1])), more = l.length > e.l.length;
      Object.assign(e, { l, n: Math.max(0, +o.n || 0), m: Math.max(1, +o.m || 1), t: Date.now() }); this.live.set(o.p, e); if (more) sound.coin(); clearTimeout(this.lt); this.lt = setTimeout(this.redraw, 9500);
    }
    this.redraw();
  }
  onAir(R) { for (const [p, e] of this.live) if (Date.now() - e.t > 9000 || !R || R.phase !== 'count' || !R.todo.includes(p)) this.live.delete(p); return [...this.live].slice(0, 3); }
  viu(l) {
    const c = this.room.G.cfg; return html`<section class="viu" style="--k:${l.length}">${repeat(l, q => q[0], ([p, e]) => { const P = this.P(p), s = e.l.reduce((a, q) => a + c['v' + q[1]], 0); return html`<article style="--c:${P.c}"><div class="vt">${cara(P)}<h2 style="--l:${P.n.length}">${P.n}</h2><strong>${s}</strong><span>punts</span><div class="vist ${e.n >= e.m ? 'ple' : ''}"><i style="--p:${Math.min(1, e.n / e.m)}"></i><span>${e.n >= e.m ? 'Totes les cartes vistes' : _t`Vistes ${e.n} de ${e.m} cartes`}</span></div></div>
      <ul>${e.l.length ? repeat(e.l, q => q[0], ([i, r]) => html`<li><div class="vc">${carta(r)}<em>+${c['v' + r]}</em></div></li>`) : html`<li class="res">Passant les cartes per la càmera</li>`}</ul></article>`; })}</section>`;
  }
  destroy() { removeEventListener('keydown', this.key); removeEventListener('pointermove', this.mm); clearTimeout(this.rt); clearTimeout(this.lt); clearTimeout(this.lt2); clearTimeout(this.mt2); }
  // ——— Moments: un avís gran per sobre de la taula, i el resum abans del podi. Un clic, una tecla o la primera aposta els treu.
  mostra(m, ms) { clearTimeout(this.mt2); this.mom = m; this.room.net.hello(); this.mt2 = setTimeout(() => { this.mom = null; this.redraw(); }, ms); }
  passa() { if (this.film) this.escena(this.film.i + 1); else if (this.mom) { clearTimeout(this.mt2); this.mom = null; } this.redraw(); }
  // Ordres del mòbil que porta el comandament
  ordre(o) {
    const lp = () => document.querySelector('.veil .over');
    if (o === 'passa') { if (this.film || this.mom) this.passa(); else if (this.reveal) this.fiRes?.(); }
    else if (o === 'hist') this.modal = this.modal === 'hist' || !partides().length ? null : 'hist';
    else if (o === 'amunt' || o === 'avall') lp()?.scrollBy({ top: (o === 'avall' ? 1 : -1) * innerHeight * .6, behavior: 'smooth' });
    else if (o === 'musica') { if (!this.room.G) this.setMusic(!music.want); }
    else if (/^idioma:/.test(o)) triaIdioma(o.slice(7), this.room);
    else if (o === 'anim') dispatchEvent(new Event('potxa:quiet'));
    else if (o === 'efectes') sound.on = !sound.on;
    else if (o === 'resum' && this.room.G?.over && !this.film) this.projecta();
    this.redraw(); this.room.net.hello();
  }
  projecta() { const G = this.room.G, n = p => this.P(p).n, l = partides().filter(e => e.id !== G.id), v = l.length > 2 ? resumeix(l).rec.punts : null, w = Math.max(...Object.values(G.totals)), s = resum(G, n, v && w > v.v ? v : null); if (!s.length) return false; this.film = { s, i: 0, g: G.id }; this.escena(0); return true; }
  escena(i) { clearTimeout(this.mt2); if (!this.film) return; if (i >= this.film.s.length) { this.film = null; sound.win(); this.redraw(); return; } this.film.i = i; const k = this.film.s[i].k; k === 'aposta' ? sound.falla() : k === 'decisiva' || k === 'record' ? sound.lider() : sound.clavada(i * 2); this.mt2 = setTimeout(() => this.escena(i + 1), ESCENA); this.redraw(); }
  fs() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); }
  P(p) { return this.room.P[p] || { n: '?', c: '#555', e: 'oros' }; }

  sync() {
    const G = this.room.G, R = G?.round, s = { id: G?.id, played: G?.played ?? 0, nb: R?.nb ?? 0, fase: R?.phase, w: R ? R.turn.filter(p => R.won[p] !== null).length : 0, fets: R?.phase === 'count' ? R.turn.filter(p => !R.todo.includes(p)) : [], np: this.room.players.length }, o = this.was; this.was = s;
    if (!o) return;
    if (s.id !== o.id || !G?.over) this.film = null;
    if (s.id !== o.id) { this.reveal = null; this.mom = null; if (G) sound.barreja(); return; }
    if (!G) { if (s.np > o.np) sound.nou(); return; }
    if (s.played === o.played + 1) {
      const V = G.rounds[s.played - 1], cap = r => { const T = r < 0 ? null : G.rounds[r].tot; return T ? G.order.filter(p => T[p] === Math.max(...G.order.map(q => T[q]))) : []; }, a = cap(s.played - 2), b = cap(s.played - 1), nous = b.length === 1 && a.length && !a.includes(b[0]);
      this.reveal = { r: s.played - 1 }; G.order.forEach((p, i) => { const t = .3 + i * .14; sound.carta(t - .12, .2); V.bids[p] === V.won[p] ? sound.clavada(i, t) : sound.falla(t); }); clearTimeout(this.rt); clearTimeout(this.lt2); const rl = relleu(G); if (nous && !G.over) this.lt2 = setTimeout(() => { sound.lider(); if (rl) { this.mostra({ k: 'relleu', p: [rl], titol: 'Canvi al davant', text: _t`${this.P(rl).n} agafa el primer lloc`, l: [] }, 3800); this.redraw(); } }, 3400);
      clearTimeout(this.rt); this.fiRes = () => { clearTimeout(this.rt); this.fiRes = null; this.reveal = null; const g2 = this.room.G, av = anunci(g2, p => this.P(p).n, this.sent?.g === g2?.id ? this.sent.p : null); if (av?.sentencia) this.sent = { g: g2.id, p: av.sentencia, t: Date.now() }; if (av) this.mostra(av, av.k === 'final' ? 11000 : 6500); if (g2?.over) { if (!this.projecta()) sound.win(); } else if (g2?.played === g2?.rounds.length - 1) sound.redoble(); else sound.barreja(); this.redraw(); this.room.net.hello(); }; this.rt = setTimeout(() => this.fiRes?.(), REVEAL); this.room.net.hello();
    } else if (s.played !== o.played) this.reveal = null;
    else if (s.nb > o.nb) { if (this.mom?.sentencia && Date.now() - this.sent.t < 3000) this.sent = null; this.mom = null; /* si no s'ha pogut llegir, es torna a dir a la ronda següent */ if (this.reveal) { this.reveal = null; clearTimeout(this.rt); } sound.toc(R.bids[R.turn[s.nb - 1]] ?? 0); if (s.fase === 'play') setTimeout(() => sound.jugueu(), 420); } // ja demanen: fora el resultat anterior
    else if (s.fets.length > o.fets.length) { const p = s.fets.find(q => !o.fets.includes(q)); R.bids[p] === R.won[p] ? sound.clavada(s.fets.length) : sound.falla(); }
    else if (s.w > o.w) sound.carta();
  }
  render() {
    this.sync(); const G = this.room.G; music.permet(!G); // la música, només mentre es prepara
    
    const v = !G ? this.lobby() : G.over && !this.reveal && this.film ? this.cinema() : G.over && !this.reveal ? this.podium() : this.board();
    const fi = G?.over && !this.reveal; // al resum i al podi, la pantalla sencera
    return html`<div class="tv ${this.drawer && !fi ? 'amb' : ''}">${v}${this.mom && G && !G.over ? this.moment(this.mom) : nothing}${sound.locked && Date.now() - this.room.born > 700 ? html`<button class="muda" @click=${() => sound.unlock()}>${ico('mute')} Fes un clic a la pantalla perquè hi hagi so</button>` : nothing}
      <div class="tools">${[['pen', 'Anotar des d’aquí (A)', () => { this.drawer = !this.drawer; }], ...(G ? [] : [[music.want ? 'music' : 'nomusic', music.want ? 'Treu la música (M)' : 'Posa música (M)', () => this.setMusic(!music.want)]]), [sound.on ? 'sound' : 'mute', sound.on ? 'Treu els efectes de so' : 'Posa els efectes de so', () => { sound.on = !sound.on; }], ...(partides().length ? [['crown', 'Historial de partides (H)', () => { this.modal = this.modal === 'hist' ? null : 'hist'; }]] : []), ['full', 'Pantalla completa (F)', () => this.fs()], ['x', 'Surt de la sala', () => this.leave()]].map(([i, t, f]) => html`<button title="${t}" aria-label="${t}" @click=${() => { f(); this.redraw(); }}>${ico(i)}</button>`)}</div>
      ${this.drawer && !fi ? html`<aside class="drawer"><button class="ib shut" aria-label="Tanca" @click=${() => { this.drawer = false; this.redraw(); }}>${ico('x')}</button>${this.phone.render()}</aside>` : nothing}
      ${this.modal === 'hist' ? html`<div class="veil" @click=${e => { if (e.target === e.currentTarget) { this.modal = null; this.redraw(); } }}><div class="over wide" role="dialog" aria-modal="true"><button class="ib shut" aria-label="Tanca" @click=${() => { this.modal = null; this.redraw(); }}>${ico('x')}</button>${historial(this.room.cares(), null)}</div></div>` : nothing}
      ${this.modal === 'rules' ? html`<div class="veil" @click=${e => { if (e.target === e.currentTarget) { this.modal = null; this.redraw(); } }}><div class="over wide" role="dialog" aria-modal="true"><h1>Regles i idioma</h1>${idiomes(k => triaIdioma(k, this.room))}${rules(this.room)}<button class="btn pri xl" @click=${() => { this.modal = null; this.redraw(); }}>Fet</button></div></div>` : nothing}</div>`;
  }
  sala(big) {
    const n = this.room.phones().length, up = this.room.net.up;
    return html`<div class="sala ${big ? 'big' : ''}">${qr(this.room.code)}<div><strong>${this.room.code}</strong><span>${up ? (n ? html`${ico('phone')} ${n} ${n === 1 ? 'mòbil' : 'mòbils'}` : big ? '' : 'Entra-hi amb el mòbil') : html`<i class="dot"></i>Sense connexió`}</span></div></div>`;
  }

  lobby() {
    const room = this.room, l = room.players, seq = g.buildRounds(room.cfg, Math.max(2, l.length));
    const add = e => { e.preventDefault(); const f = e.target.elements.n; if (room.homonim(f.value)) { f.setCustomValidity(_t`Ja hi ha algú que es diu ${f.value.trim()}`); f.reportValidity(); f.oninput = () => f.setCustomValidity(''); return; } if (room.addPlayer(f.value)) f.value = ''; this.redraw(); };
    return html`<div class="lob"><section class="l1"><h1 class="logo">Potxa</h1>${this.sala(true)}<p>Escaneja'l amb la càmera del mòbil i tria qui ets. Sense instal·lar res.</p><p class="sm">També pots entrar a <b>${location.host + location.pathname.replace(/\/(index\.html)?$/, '')}</b> i escriure el codi.</p></section>
      <section class="l2"><div class="cards" style="--n:${l.length < 5 ? Math.max(4, l.length + 1) : Math.ceil((l.length + (l.length < g.MAX_PLAYERS ? 1 : 0)) / 2)}">${repeat(l, p => p.id, (p, i) => html`<article class="card in" style="--c:${p.c}"><b class="ix">${i + 1}</b>${viu(p, room.hasPhone(p.id) ? 'hola' : '', i)}<h2 style="--l:${p.n.length}">${p.n}</h2><p>${room.wins[p.id] ? html`${ico('crown')} ${room.wins[p.id]} ` : nothing}${room.hasPhone(p.id) ? html`${ico('phone')} amb mòbil` : 'sense mòbil'}</p>
          <div class="cb"><button aria-label="Mou ${p.n} endavant" @click=${() => room.move(p.id, -1)}>${ico('left')}</button><button class="${room.dealer0 === p.id ? 'on' : ''}" title="Reparteix primer" aria-label="Que reparteixi primer ${p.n}" @click=${() => room.store.set({ dealer0: p.id })}>${ico('cards')}</button><button aria-label="Treu ${p.n}" @click=${() => room.editPlayer(p.id, { x: 1 })}>${ico('x')}</button><button aria-label="Mou ${p.n} enrere" @click=${() => room.move(p.id, 1)}>${ico('right')}</button></div>${room.dealer0 === p.id ? html`<span class="deal">${ico('cards')} Reparteix primer</span>` : nothing}</article>`)}
        ${l.length < g.MAX_PLAYERS ? html`<form class="card slot" @submit=${add}><label for="tvn">${l.length ? 'Algú més?' : 'Qui juga?'}</label><input id="tvn" name="n" maxlength="16" autocomplete="off" placeholder="Nom"><button class="btn">Afegeix</button></form>` : nothing}${Array.from({ length: Math.max(0, 3 - l.length) }, (_, i) => html`<div class="card buit" aria-hidden="true">${emblem(g.EMBLEMS.filter(e => !l.some(p => p.e === e))[i])}</div>`)}</div>
        <div class="lf">${rondes(room)}<button class="rl" title="${rulesLine(room.cfg)}" @click=${() => { this.modal = 'rules'; this.redraw(); }}>${ico('gear')}<span><b>Regles i idioma</b>${room.baralla.t > 1 ? html`<small>Baralla: ${room.baralla.n}</small>` : nothing}</span></button>${estils(room.estil, k => room.store.set({ estil: k }))}
        <button class="btn pri xl" ?disabled=${l.length < 2} @click=${() => { sound.unlock(); room.start(); }}>${l.length < 2 ? 'Falten jugadors' : 'Comença'}</button></div></section></div>`;
  }

  board() {
    const room = this.room, G = room.G, rv = this.reveal && G.rounds[this.reveal.r], R = rv || G.round, view = room.view, bal = balance(R), last = R.r === G.rounds.length - 1;
    const rows = 7, from = Math.max(0, Math.min(G.rounds.length - rows, (G.current < 0 ? G.played : G.current) - rows + 2));
    const air = rv ? [] : this.onAir(G.round);
    return html`<div class="bd v-${air.length ? 'tauler' : view}"><header class="top"><div class="rc paper"><b>${R.cards}</b><span>${R.cards === 1 ? 'carta' : 'cartes'}</span></div>
        <div class="tt"><p>${rv ? _t`Ronda ${R.r + 1} acabada` : last ? html`Última ronda${this.enjoc(G)}` : _t`Ronda ${R.r + 1} de ${G.rounds.length}`}</p><h1 class="${!rv && R.phase === 'count' && R.todo.length > 2 ? 'll' : ''}">${rv ? this.verdict(rv) : this.guide(R)}</h1></div>
        <div class="bal ${R.allBid ? (R.sumB > R.cards ? 'hi' : 'lo') : ''}"><div class="scale" style="--b:${Math.min(1.35, R.sumB / R.cards)}"><i></i><s></s></div><p><b>${bal.a}</b> ${bal.b}</p></div>
        ${G.cfg.trump ? html`<div class="tr ${R.trump ? '' : 'none'}">${R.trump ? emblem(R.trump) : nothing}<span>${R.trump ? g.SUITS[R.trump] : 'Trumfo?'}${g.multiplier(G.cfg, R.trump) > 1 ? html`<b> x${g.multiplier(G.cfg, R.trump)}</b>` : nothing}</span></div>` : nothing}${this.sala()}</header>
      <section class="cards hand" style="--n:${Math.max(G.order.length, 4)}">${G.order.map((p, i) => this.card(p, R, rv, i))}</section>
      ${air.length ? this.viu(air) : view === 'full' ? html`<section class="paper full">${G.rounds.length > 20 ? [0, 1].map(k => { const h = Math.ceil(G.rounds.length / 2); return sheet(room, { from: k * h, to: (k + 1) * h }); }) : sheet(room)}</section>` : html`<section class="gr">${chart(room, 'tv', Math.max(.8, innerHeight / 860))}</section>${view === 'tauler' ? html`<section class="paper sh">${sheet(room, { from, to: from + rows, names: false })}</section>` : nothing}`}</div>`;
  }
  enjoc(G) { const F = final(G); return F?.l.length ? _t`. ${this.P(F.l[0].p).n} és a ${F.l[0].d} de ${llista(F.caps.map(p => this.P(p).n))}` : ''; }
  guide(R) {
    const n = p => html`<b>${this.P(p).n}</b>`, list = l => l.map((p, i) => html`${i ? (i === l.length - 1 ? conj(this.P(p).n) : ', ') : ''}${n(p)}`);
    if (R.phase === 'trump') return html`${n(R.dealer)} reparteix ${R.cards === 1 ? '1 carta' : R.cards + ' cartes'}. Quin trumfo surt?`;
    if (R.phase === 'bid') return html`Demana ${n(R.next)}${R.clash ? ' altra vegada, que ha quadrat' : ''}`;
    if (R.phase === 'play') return html`Jugueu. Surt ${n(R.turn[0])}`;
    if (R.mismatch) return html`Les bases sumen <b>${R.sumW}</b> i n'hi ha ${R.cards}. Repasseu-ho`;
    if (R.todo.length > 3 || R.todo.reduce((a, p) => a + this.P(p).n.length, 0) > 24) return html`Compteu. <b class="ll">${_t`Falten ${R.todo.length} jugadors`}</b>`;
    return html`Compteu. ${R.todo.length === 1 ? 'Falta' : 'Falten'} ${list(R.todo)}`;
  }
  verdict(R) { const h = R.turn.filter(p => R.bids[p] === R.won[p]); return h.length === R.turn.length ? "L'ha clavada tothom" : h.length === 0 ? "No l'ha clavada ningú" : h.length === 1 ? html`Només l'ha clavada <b>${this.P(h[0]).n}</b>` : _t`L'han clavada ${h.length} de ${R.turn.length}`; }
  card(p, R, rv, i) {
    const G = this.room.G, P = this.P(p), b = R.bids[p], w = R.won[p] ?? 0, turn = !rv && (R.phase === 'bid' ? R.next === p : R.phase === 'count' ? R.todo.includes(p) : R.phase === 'trump' && R.dealer === p), hit = b === w, lead = G.played > 0 && G.ranks[p] === 1;
    const tot = html`<strong class="${String(num(G.totals[p])).length > 3 ? 'lg' : String(num(G.totals[p])).length > 2 ? 'md' : ''}">${num(G.totals[p])}</strong>`;
    return html`<article class="card ${turn ? 'turn' : ''} ${lead ? 'lead' : ''} ${rv ? 'flip' : ''}" style="--c:${P.c};--i:${i}"><div class="fc front"><b class="ix" data-n=${G.ranks[p] ?? ''}>${G.played ? G.ranks[p] : ''}</b><b class="ix b">${G.played ? G.ranks[p] : ''}</b>${lead ? html`<span class="cr">${ico('crown')}</span>` : nothing}
        ${viu(P, rv ? '' : turn ? (R.phase === 'count' ? 'compta' : 'pensa') : R.phase === 'bid' && b !== null ? 'diu' : '', i)}<h2 style="--l:${P.n.length}">${P.n}</h2>${tot}<div class="bk">${rv ? nothing : b === null ? html`<span class="${turn ? 'think' : 'dash'}">${turn ? (R.phase === 'trump' ? 'Repartint' : 'Pensant') : ''}</span>` : R.phase === 'count' ? (R.won[p] === null ? html`<span class="think">Comptant</span>` : html`${coins(b, w)}<span class="of">${w} de ${b}${R.kp[p] !== null && R.askK[p] ? _t`, ${R.kp[p]} de cartes` : turn && G.order.length < 7 ? ', compta cartes' : ''}</span>`) : R.phase === 'play' ? html`${coins(b, null)}<span class="of">En vol ${b}</span>` : html`<span class="bid">Demana <b>${b}</b></span>`}</div></div>
      ${rv ? html`<div class="fc back ${hit ? 'hit' : 'miss'}">${viu(P, hit ? 'festa' : Math.abs(w - b) > 2 ? 'cau' : 'trist', i)}<h2 style="--l:${P.n.length}">${P.n}</h2><strong class="${sign(rv.pts[p]).length > 3 ? 'lg' : ''}">${sign(rv.pts[p])}</strong><p>${hit ? 'Clavada' : w > b ? (w - b === 1 ? '1 de més' : _t`${w - b} de més`) : b - w === 1 ? "N'hi falta 1" : _t`N'hi falten ${b - w}`}</p><small>${w} de ${b}${R.askK[p] && R.kp[p] ? html`, amb ${R.kp[p]} de cartes` : nothing}</small><span class="tt2">Total <b>${num(G.totals[p])}</b></span></div>` : nothing}
      ${R.dealer === p && !rv ? html`<span class="deal">${ico('cards')} Reparteix</span>` : nothing}</article>`;
  }

  moment(m) {
    return html`<div class="mom m-${m.k}" role="status" @click=${() => this.passa()}><div style="--c:${this.P(m.p[0]).c}"><div class="mc">${m.p.map(p => html`<span style="--c:${this.P(p).c}">${viu(this.P(p), m.k === 'relleu' ? 'festa' : 'compta')}</span>`)}</div><h1>${m.titol}</h1><p>${m.text}</p>
      ${m.l.length ? html`<ul>${m.l.map(q => html`<li style="--c:${this.P(q.p).c}">${cara(this.P(q.p))}<b>${this.P(q.p).n}</b><span>${q.text}</span><strong>−${q.d}</strong></li>`)}</ul>` : nothing}</div></div>`;
  }
  cinema() {
    const f = this.film, q = f.s[f.i], P = this.P(q.p);
    return html`<div class="cine" style="--c:${P.c}" @click=${() => this.passa()}>${repeat([q], z => z.k, () => html`<section><p class="ct">${q.titol}</p><div class="cg"><div class="cf">${viu(P, q.k === 'aposta' ? 'cau' : 'festa')}<h1>${P.n}</h1></div><strong>${q.gran}</strong></div><p class="cx">${q.text}</p></section>`)}<ol aria-hidden="true">${f.s.map((_, i) => html`<li class=${i < f.i ? 'fet' : i === f.i ? 'ara' : ''}><i></i></li>`)}</ol></div>`;
  }

  podium() {
    const room = this.room, G = room.G, s = [...G.order].sort((a, b) => G.totals[b] - G.totals[a]), w = s.filter(p => G.ranks[p] === 1), aw = g.awards(G).slice(0, 4), W = Object.fromEntries(resumeix(partides()).j.map(a => [a.c, a.w]));
    return html`<div class="pod"><div class="rain" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => html`<i style="--x:${(i * 37) % 100};--d:${(i * 0.61) % 5}s;--s:${.6 + (i * 13 % 10) / 12}">${emblem('oros')}</i>`)}</div>
      <section class="wn"><h1>${w.length > 1 ? html`Empat` : html`Guanya ${this.P(w[0]).n}`}</h1><p>${w.length > 1 ? llista(w.map(p => this.P(p).n)) + ', ' : ''}${num(G.totals[w[0]])} punts en ${G.played === 1 ? "1 ronda" : G.played + " rondes"}</p>
        <div class="steps">${s.map((p, i) => html`<article class="card r${G.ranks[p]}" style="--c:${this.P(p).c};--h:${1 - Math.min(i, 5) * .085}"><b class="ix">${G.ranks[p]}</b>${G.ranks[p] === 1 ? html`<span class="cr">${ico('crown')}</span>` : nothing}${viu(this.P(p), G.ranks[p] === 1 ? 'festa' : i === s.length - 1 && s.length > 2 ? 'trist' : '', i)}<h2>${this.P(p).n}</h2><strong>${num(G.totals[p])}</strong><p>${W[clau(this.P(p).n)] ? _t`${W[clau(this.P(p).n)]} ${W[clau(this.P(p).n)] === 1 ? 'victòria' : 'victòries'} en total` : ''}</p></article>`)}</div></section>
      <section class="pb"><div class="gr">${chart(room, 'tvp', Math.max(.75, innerHeight / 950))}</div><ul class="aw">${aw.map(a => html`<li>${a.who.map(p => html`<span style="--c:${this.P(p).c}">${cara(this.P(p))}</span>`)}<div><b>${a.title}: ${llista(a.who.map(p => this.P(p).n))}</b><span>${a.text}</span></div></li>`)}</ul>
        <div class="pa"><button class="btn pri xl" @click=${() => room.start(true)}>Revenja</button><button class="btn" @click=${() => room.toLobby()}>Canvia jugadors o regles</button>${partides().length ? html`<button class="btn" @click=${() => { this.modal = 'hist'; this.redraw(); }}>${ico('crown')} Historial</button>` : nothing}${G.played > 3 ? html`<button class="lnk" @click=${() => { this.projecta(); this.redraw(); }}>Torna a veure el resum</button>` : nothing}</div></section></div>`;
  }
}

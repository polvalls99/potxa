import { t as _t, llista, IDIOMES, triaIdioma } from './idioma.js';
import { viu } from './vius.js';
import { html, nothing, repeat } from './plantilla.js';
import { emblem, cara, ico, carta } from './icons.js';
import * as g from './game.js';
import { GENT } from './personatges.js';
import { historial, palma, corones, coins, balance, chart, sheet, rules, rondes, rondesAra, rulesLine, idiomes, qr, num, sign, joinUrl, bases, stair, estils } from './views.js';
import { openCamera } from './camera.js';
import { layer, IOS } from './back.js';
import { jo, socJo, coneguda, galeria } from './cares.js';
import { clau } from './historial.js';
import { sound } from './sound.js';
import { mem } from './net.js';
import { obre, retalla, guarda } from './fotos.js';
import { partides } from './arxiu.js';
import { final } from './moments.js';
import { totes, una, treu, guarda as desaB, nomLliure } from './baralles.js';

const tactil = matchMedia('(pointer: coarse)').matches;

const ORD = ['1r', '2n', '3r', '4t'];
const buzz = p => { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(p); } catch { /* res */ } };

// Interfície d'anotar. La fa servir el mòbil i també el calaix de l'ordinador (embed).
export class Phone {
  constructor(room, redraw, { embed = false, leave } = {}) { Object.assign(this, { room, redraw, embed, leave, pick: null, sheet: null, toast: null, lastPlayed: room.G?.played ?? 0, gid: room.G?.id }); }
  // El primer mòbil que entra es queda el comandament. S'espera un moment, per si ja el té algú.
  reclama() { if (this.embed || this.rc) return; this.rc = setInterval(() => { const r = this.room; if (r.net.dead || r.mana) { clearInterval(this.rc); return; } if (r.exists && r.net.up + r.net.peers.size && this.seatOk()) { r.agafa(); if (r.tele()) this.say('Portes el comandament de la tele', 'ok'); } }, 1300); }
  get all() { return this.embed || this.room.seat === 'all'; }
  get me() { const s = this.room.seat; return !this.embed && s && s !== 'all' && s !== 'view' ? s : null; }
  say(t, kind = '') { if (!t) return; this.toast = { t, kind }; clearTimeout(this.tt); this.tt = setTimeout(() => { this.toast = null; this.redraw(); }, kind === 'res' ? 3600 : 3200); this.redraw(); }
  fail(t) { if (t) { buzz([40, 40, 40]); sound.no(); this.say(t, 'bad'); return true; } return false; }
  open(s) { s.back = this.sheet; this.sheet = s; setTimeout(() => { for (const e of document.querySelectorAll('.over')) e.scrollTop = 0; }); if (!this.embed) layer.open(() => this.home()); this.redraw(); }
  shut = () => { const b = this.sheet?.back; if (b) this.sheet = b; else this.home(); this.redraw(); }; // si s'havia obert des d'un altre full, hi torna
  home() { this.sheet = null; if (!this.embed) layer.done(); this.redraw(); }
  hush() { if (this.toast && /res|llista/.test(this.toast.kind)) { this.toast = null; this.redraw(); } } // en tocar la pantalla, fora l'avís del resultat
  // Tot el que cal tocar ha de cabre a la pantalla: si no hi cap, s'estreny pas a pas fins que hi cap. Va just després de pintar, i no es veu cap salt.
  encaixa() {
    const ph = document.querySelector('.ph'), m = ph?.querySelector('main'); if (!m) return; const N = 5, cal = !!m.querySelector('.pas');
    for (let d = 0; d <= N; d++) { for (let i = 1; i <= N; i++) ph.classList.toggle('d' + i, cal && i <= d); if (!cal || m.scrollHeight <= m.clientHeight + 1) return; }
  }
  P(p) { return this.room.P[p] || { n: '?', c: '#555', e: 'oros' }; }

  sync() { // s'ha tancat una ronda des de qualsevol aparell
    const G = this.room.G; if (G?.id !== this.gid) { this.gid = G?.id; this.lastPlayed = G?.played ?? 0; this.pick = null; if (this.sheet) this.home(); return; }
    if (!G) return;
    if (G.played > this.lastPlayed) {
      const R = G.rounds[G.played - 1]; this.pick = null;
      if (this.me && R.pts[this.me] !== undefined && !this.embed) { const v = R.pts[this.me], hit = R.bids[this.me] === R.won[this.me]; buzz(hit ? [30, 40, 90] : 160); hit ? sound.clavada(2) : sound.falla(); if (G.over && G.ranks[this.me] === 1) sound.win(); setTimeout(() => this.say(html`${viu(this.P(this.me), hit ? 'festa' : Math.abs((R.won[this.me] ?? 0) - R.bids[this.me]) > 2 ? 'cau' : 'trist')}<b>${sign(v)}</b> ${hit ? 'Clavada!' : _t`N'has fet ${R.won[this.me] ?? 0} i en volies ${R.bids[this.me]}`}`, 'res ' + (hit ? 'hit' : 'miss'))); }
    }
    if (G.played > this.lastPlayed && this.all && !this.embed) { const R = G.rounds[G.played - 1]; setTimeout(() => this.say(html`<ul class="rs">${R.turn.map(p => html`<li><span>${this.P(p).n}</span><b>${sign(R.pts[p])}</b></li>`)}</ul>`, 'llista')); }
    if (G.round && G.round.r !== this.rr) { this.rr = G.round.r; this.pick = null; }
    this.lastPlayed = G.played;
  }

  render() {
    this.sync(); this.reclama(); queueMicrotask(() => this.encaixa()); const room = this.room, G = room.G;
    if (!this.embed && !room.exists) return this.waiting();
    if (!this.embed && !this.seatOk()) return html`${this.who()}${this.overlay()}`;
    const body = !G ? this.lobby() : G.over ? this.over() : this.jugar();
    const R0 = G?.round, tm = R0 && this.me && !this.all && (R0.phase === 'bid' ? R0.next === this.me : R0.phase === 'count' && R0.todo.includes(this.me)), root = document.documentElement; if (!this.embed) { root.style.setProperty('--me', this.me ? this.P(this.me).c : '#ffffff'); root.classList.toggle('torn', !!tm); if (tm && !this.tocava) { sound.teu(); buzz(60); } this.tocava = !!tm; }
    return html`<div class="ph ${this.embed ? 'embed' : ''}" @click=${{ handleEvent: () => this.hush(), capture: true }}>
      <header>${this.embed ? html`<b class="hd">Apuntar</b>` : this.seatChip()}${!this.embed && room.mano && room.tele() ? html`<button class="ib tl" aria-label="Comandament de la tele" @click=${() => this.open({ k: 'tele' })}>${ico('tv')}</button>` : nothing}${this.link()}</header>
      <main>${body}</main>${G && !G.over ? this.dock() : html`<span></span>`}</div>${this.overlay()}`;
  }
  seatChip() {
    const G = this.room.G, me = this.me, P = me && this.P(me), pos = me && G?.ranks[me];
    return html`<button class="seat" style="--c:${P ? P.c : '#ddd8ea'}" aria-label="Canvia qui ets" @click=${() => this.open({ k: 'who' })}><i>${P ? cara(P) : ico(this.all ? 'all' : 'eye')}</i><span><b>${P ? P.n : this.all ? 'Per a tots' : 'Només miro'}</b><small>${pos ? (G.played ? _t`${num(G.totals[me])} punts, ${ORD[pos - 1] ?? pos + 'è'}` : 'Encara sense punts') : this.all ? 'Apunto pels altres' : P ? 'A punt per jugar' : 'No apunto res'}</small></span></button>`;
  }
  // El marcador en petit, sempre a baix. En tocar-lo s'obre sencer.
  dock() { const G = this.room.G; return html`<button class="dock" aria-label="Obre el marcador" @click=${() => this.open({ k: 'score' })}><span class="t">Marcador ${ico('up')}</span><ol>${repeat(this.stand(), p => p, p => html`<li class="${p === this.me ? 'me' : ''}" style="--c:${this.P(p).c}">${cara(this.P(p))}${num(G.totals[p])}</li>`)}</ol></button>`; }
  link() { const n = this.room.net; return html`<button class="codi ${n.up ? '' : 'off'}" aria-label="Sala i opcions" @click=${() => this.open({ k: 'sala' })}><i class="dot ${n.up ? 'ok' : ''}"></i>${n.up ? this.room.code : 'Sense connexió'}${ico('menu')}</button>`; }
  seatOk() { const s = this.room.seat; return s === 'all' || s === 'view' || (s && this.room.P[s] && (!this.room.P[s].x || this.room.G?.order.includes(s))); }

  waiting() {
    const late = Date.now() - this.room.born > 7000; if (!late) setTimeout(this.redraw, 1000);
    return html`<div class="ph solo"><div class="big">${late ? html`<h1>No trobo la sala ${this.room.code}</h1><p>${this.room.net.up ? 'Mira si el codi és el que surt a la tele i si la tele la té oberta.' : 'Aquest mòbil no té connexió. Comprova la wifi o les dades.'}</p><button class="btn pri" @click=${() => { this.room.born = Date.now(); this.room.net.wake?.(); this.redraw(); }}>Torna-ho a provar</button><button class="btn" @click=${this.leave}>Posa un altre codi</button>` : html`<div class="spin">${emblem('oros')}</div><h1>Entrant a la sala ${this.room.code}</h1>`}</div></div>`;
  }

  // ——— Qui ets?
  who(modal) {
    const room = this.room, take = s => { if (room.P[s]) socJo(room.P[s].n); room.setSeat(s); if (this.sheet) this.home(); this.pick = null; this.redraw(); };
    const add = e => { e.preventDefault(); const f = e.target.elements.n, ja = room.homonim(f.value); if (ja) { if (room.hasPhone(ja.id)) this.say(_t`Ja hi ha ${ja.n} amb el seu mòbil. Si no ets tu, posa-hi una inicial.`, 'bad'); else { f.value = ''; take(ja.id); } return; } const id = room.addPlayer(f.value); if (id) { f.value = ''; take(id); } else if (f.value.trim()) this.say(_t`Hi caben ${g.MAX_PLAYERS} jugadors com a màxim`, 'bad'); };
    // Qui ja ha jugat amb aquest mòbil entra amb un toc, amb la cara de sempre
    const J = !room.seat && jo(), jc = J && galeria()[clau(J)], ja = J && room.players.find(p => clau(p.n) === clau(J)), viva = !!room.G && !room.G.over, puc = J && (ja || (!viva && room.players.length < g.MAX_PLAYERS));
    const entra = () => { if (ja) { const v = coneguda(J); if (v?.f && !ja.f && !viva) room.editPlayer(ja.id, { f: v.f, a: null }); take(ja.id); } else { const id = room.addPlayer(J); if (id) take(id); } };
    const body = html`<h1>Qui ets?</h1>${puc ? html`<button class="joc" style="--c:${ja?.c ?? jc?.c ?? '#ddd8ea'}" @click=${entra}>${cara(ja ?? { e: jc?.e, img: jc?.img, c: jc?.c })}<span><small>Entra com a</small><b>${ja?.n ?? J}</b></span></button><p class="hint">O tria algú altre:</p>` : nothing}${room.players.length && !puc ? html`<p class="hint">Agafa la teva carta i apuntaràs el teu des d'aquest mòbil.</p>` : nothing}
      ${room.players.length ? html`<div class="picks">${room.players.map(p => html`<button class="pick ${room.seat === p.id ? 'sel' : ''}" style="--c:${p.c}" @click=${() => take(p.id)}>${cara(p)}<b>${p.n}</b>${room.G ? nothing : corones(palma()(p.n).w)}${room.hasPhone(p.id) && room.seat !== p.id ? html`<small>${ico('phone')} ja hi és</small>` : nothing}</button>`)}</div>` : nothing}
      <form class="add" @submit=${add}><label for="nn">${room.players.length ? 'No hi surts? Afegeix-te' : 'Escriu el teu nom'}</label><div><input id="nn" name="n" maxlength="16" autocomplete="off" autocapitalize="words" placeholder="Nom" ?disabled=${!!room.G && !room.G.over}><button class="btn pri" ?disabled=${!!room.G && !room.G.over}>Entra</button></div>${room.G && !room.G.over ? html`<small>La partida ja ha començat. T'hi podràs afegir a la pròxima.</small>` : nothing}</form>
      ${modal && this.me ? html`<button class="row" @click=${() => this.open({ k: 'edit', id: this.me })}>${ico('cam')}<span><b>Canvia la teva cara</b><small>Una foto o un personatge</small></span></button>` : nothing}
      <div class="alt"><button class="row" @click=${() => take('all')}>${ico('all')}<span><b>Un sol mòbil per a tots</b><small>Aquest apunta per qui no tingui el seu</small></span></button>
      <button class="row" @click=${() => take('view')}>${ico('eye')}<span><b>Només mirar</b></span></button></div>`;
    return modal ? body : html`<div class="ph solo"><main class="who">${body}<button class="lnk" @click=${this.leave}>Surt de la sala ${room.code}</button>${idiomes(k => triaIdioma(k))}</main></div>`;
  }

  // ——— Abans de començar
  lobby() {
    const room = this.room, l = room.players;
    const add = e => { e.preventDefault(); const f = e.target.elements.n; if (room.homonim(f.value)) this.say(_t`Ja hi ha algú que es diu ${f.value.trim()}`, 'bad'); else if (room.addPlayer(f.value)) f.value = ''; else if (f.value.trim()) this.say(_t`Hi caben ${g.MAX_PLAYERS} jugadors com a màxim`, 'bad'); };
    return html`<h1>Jugadors</h1><p class="hint">En l'ordre en què seieu a la taula. Toca'n un per canviar-li el nom o la cara.</p>
      ${this.me && !this.P(this.me).f && !mem.get('cara.vist', false) ? html`<button class="row jo" @click=${() => { mem.set('cara.vist', true); this.open({ k: 'edit', id: this.me }); }}>${cara(this.P(this.me))}<span><b>Tria la teva cara</b><small>Una foto teva o un personatge</small></span></button>` : nothing}
      <ol class="plist">${repeat(l, p => p.id, (p, i) => html`<li style="--c:${p.c}"><button class="pl" @click=${() => this.open({ k: 'edit', id: p.id })}><i>${i + 1}</i>${cara(p)}<b>${p.n}</b>${corones(palma()(p.n).w)}${room.dealer0 === p.id ? html`<small title="Reparteix primer" aria-label="reparteix primer">${ico('cards')}</small>` : nothing}</button>
        <button class="ib" aria-label="Puja ${p.n}" ?disabled=${!i} @click=${() => room.move(p.id, -1)}>${ico('left')}</button><button class="ib" aria-label="Baixa ${p.n}" ?disabled=${i === l.length - 1} @click=${() => room.move(p.id, 1)}>${ico('right')}</button></li>`)}</ol>
      ${l.length < g.MAX_PLAYERS ? html`<form class="add" @submit=${add}><div><input name="n" maxlength="16" autocomplete="off" autocapitalize="words" placeholder="Afegeix algú sense mòbil" aria-label="Nom del jugador"><button class="btn">Afegeix</button></div></form>` : nothing}
      ${rondes(room)}
      <button class="row" @click=${() => this.open({ k: 'rules' })}>${ico('gear')}<span><b>Regles i rondes</b><small>${rulesLine(room.cfg)}</small></span></button>
      ${this.bar()}
      ${this.estil()}
      <button class="btn pri xl fi" ?disabled=${l.length < 2} @click=${() => room.start()}>${l.length < 2 ? 'Falten jugadors' : html`Comença la partida<small>${g.buildRounds(room.cfg, l.length).length} rondes</small>`}</button>`;
  }

  // ——— Ronda en curs: una sola pregunta a la vegada, i la següent surt sola.
  // Cadascú apunta el seu. Qui no té el mòbil obert, li ho posa l'anotador si n'hi ha i, si no, qualsevol.
  mine(p) { return p === this.me || (!this.room.hasPhone(p) && (this.all || (!!this.me && !this.room.hasScribe()))); }
  loan(p) { return !this.all && p !== this.me ? html`<p class="hint c">${this.P(p).n} no té el mòbil obert: ho podeu posar des de qualsevol.</p>` : nothing; }
  jugar() {
    const room = this.room, G = room.G, R = G.round, view = !this.all && !(this.me && G.order.includes(this.me));
    const q = R.r + R.phase + (R.phase === 'bid' ? R.next : R.nw + '/' + R.todo.length); if (q !== this.q) { this.q = q; setTimeout(() => { const m = document.querySelector('.ph main'); if (m) m.scrollTop = 0; }); } // pregunta nova: a dalt de tot
    return html`<div class="rh"><h2 class="${this.P(R.dealer).n.length > 9 ? 'llarg' : ''}">${R.dealer === this.me && !this.all ? html`Reparteixes ${R.cards === 1 ? '1 carta' : R.cards + ' cartes'}` : html`${this.P(R.dealer).n} reparteix ${R.cards === 1 ? '1 carta' : R.cards + ' cartes'}`}</h2><div class="rr"><p>Ronda ${R.r + 1} de ${G.rounds.length}</p>${stair(G)}</div>${view ? nothing : html`<button class="rb" aria-label="Canvia quantes rondes queden" @click=${() => this.open({ k: 'rondes' })}></button>`}</div>
      ${this.track(R)}
      <section class="pas">${view ? this.watch(R) : { trump: this.qTrump, bid: this.qBid, play: this.qPlay, count: this.qCount }[R.phase].call(this, R)}${view ? nothing : this.undoLink()}</section>`;
  }
  undoLink() {
    const room = this.room, G = room.G, R = G?.round; if (this.embed) { const l = room.last(); return l ? this.lnkDesfes(l, _t`Desfés: ${l.text}`) : nothing; }
    const l = room.meva(p => this.mine(p)), jo = l?.p && l.p === this.me && !this.all;
    if (R?.phase === 'count' && this.me && !this.all && this.mine(this.me) && this.meus(R).length === 1 && !R.todo.includes(this.me)) return nothing; // ja hi ha el botó d'editar
    if (l) return this.lnkDesfes(l, jo && l.kind === 'b' ? 'Canvia el que he demanat' : jo && l.kind === 'w' ? 'Canvia les meves bases' : jo && l.kind === 'k' ? 'Edita el meu recompte' : _t`Desfés: ${l.text}`);
    return R?.phase === 'bid' && !R.nb && R.r ? html`<button class="lnk" @click=${() => this.corregeix(R.r - 1)}>${ico('undo')} Corregeix la ronda anterior</button>` : nothing;
  }
  lnkDesfes(l, t) { return html`<button class="lnk" @click=${() => { this.esborrany(l.p, l.r, l.kind === 'k' ? l.v : null); this.room.undo(l); this.pick = null; this.bases = null; this.redraw(); }}>${ico('undo')} ${t}</button>`; }
  // En tornar a obrir un recompte, surt tal com estava
  esborrany(p, r, v) { const id = this.room.G.id + r; if (this.tallies?.id !== id) this.tallies = { id, m: {} }; if (v !== null) this.tallies.m[p] ??= { n: {}, txt: v }; }
  // Editar el meu, sense tocar el dels altres. Mentre s'edita, el recompte queda obert i la ronda no es pot tancar a mig canvi.
  edita(p) {
    const R = this.room.G.round; this.pick = p;
    if (R.askK[p]) { this.esborrany(p, R.r, R.kp[p]); this.bases = null; this.room.store.set({ [this.room.key('k', p)]: null }); } else if (p === R.inferred) { this.pick = null; this.open({ k: 'count', w: { ...R.won } }); } else this.bases = p;
    buzz(8); this.redraw();
  }
  // Els seients en l'ordre de demanar: davant de cadascú, la carta amb el que ha demanat i, després, el que ha fet.
  // Qui porta els punts de més d'un tria l'ordre: tocant algú a dalt hi va, i el que ja està apuntat es pot corregir fins que es tanca la ronda.
  meus(R) { return R.phase === 'count' && !R.mismatch ? R.turn.filter(p => this.mine(p)) : []; }
  quiCompta(R) { const l = this.meus(R); if (this.pick && R.turn.includes(this.pick) && (R.todo.includes(this.pick) || l.includes(this.pick))) return this.pick; return R.todo.includes(this.me) ? this.me : R.todo.find(q => this.mine(q)) ?? null; }
  ves(p) { if (p) mem.set('nav.vist', true); this.pick = p; this.bases = null; buzz(8); this.redraw(); }
  track(R) {
    const nav = this.meus(R), pot = nav.length > 1, ara = pot ? this.quiCompta(R) : null;
    const cur = R.phase === 'bid' ? R.next : R.phase === 'trump' ? R.dealer : null, n = R.turn.length;
    return html`<ol class="rail" style="--n:${n};--k:${n < 6 ? n : Math.ceil(n / 2)}">${R.turn.map(p => {
      const P = this.P(p), b = R.bids[p], w = R.won[p], cnt = R.phase === 'count', wait = cnt && R.todo.includes(p), done = cnt && !wait && w !== null;
      return html`<li class="${b === null ? '' : 'di'} ${p === cur || (pot ? p === ara : wait) ? 'turn' : ''} ${done ? 'ok' : ''}" style="--c:${P.c}" aria-label="${P.n}${b === null ? '' : ', demana ' + b}${cnt && w !== null ? ', fa ' + w : ''}"><div class="st">${cara(P)}${b === null ? nothing : cnt && w !== null ? html`<b>${w}</b><small>de ${b}</small>` : html`<b>${b}</b>`}</div><span class="nm">${P.n}</span>${pot && nav.includes(p) ? html`<button class="nv" aria-label="${done ? 'Corregeix' : 'Apunta'} ${P.n}" aria-pressed="${p === ara}" @click=${() => this.ves(p)}></button>` : nothing}</li>`; })}</ol>`;
  }
  watch(R) { const bal = balance(R); return html`<div class="msg">${R.phase === 'bid' ? cara(this.P(R.next)) : nothing}<h1>${R.phase === 'bid' ? _t`Demana ${this.P(R.next).n}` : R.phase === 'play' ? 'Jugant la ronda' : R.phase === 'trump' ? 'Repartint' : 'Comptant'}</h1><p>${bal.a} ${bal.b}</p></div>`; }
  qTrump(R) {
    if (!this.mine(R.dealer) && this.pick !== 't') return this.other(_t`${this.P(R.dealer).n} reparteix i diu el trumfo`, () => { this.pick = 't'; });
    return html`<h1>Quin trumfo ha sortit?</h1><div class="suits">${Object.entries(g.SUITS).map(([k, t]) => html`<button @click=${() => { buzz(15); this.pick = null; this.room.trump(k); }}>${emblem(k)}<span>${t}</span></button>`)}</div>`;
  }
  other(title, fn, p) { return html`<div class="msg">${p ? cara(this.P(p)) : nothing}<h1>${title}</h1><button class="btn sm" @click=${() => { fn(); this.redraw(); }}>Ho poso jo</button></div>`; }
  qBid(R) {
    const p = R.next, P = this.P(p), own = p === this.me && !this.all;
    if (!this.mine(p) && this.pick !== p) {
      const k = R.turn.indexOf(this.me) - R.turn.indexOf(p);
      return html`${this.other(_t`Demana ${P.n}`, () => { this.pick = p; }, p)}<p class="hint c">${this.all ? 'Ho apunta des del seu mòbil.' : k > 0 ? (k === 1 ? 'Després et toca a tu.' : _t`D'aquí a ${k} torns et toca a tu.`) : _t`Tu has demanat ${R.bids[this.me]}.`}</p>`;
    }
    const no = g.forbidden(R, p), bal = balance(R);
    return html`<div class="ask"><h1>${R.clash ? 'Ha quadrat: torna a demanar' : own ? 'Quantes en fas?' : _t`Quantes en fa ${P.n}?`}</h1><p>${no !== null ? _t`El ${no} no es pot: la suma quadraria.` : R.nb ? `${bal.a} ${bal.b}` : own ? 'Demanes primer.' : _t`Demana primer.`}</p>${own ? this.lluita() : nothing}${this.loan(p)}</div>
      ${this.pad(R.cards, v => { if (this.fail(this.room.bid(p, v))) return; buzz(15); this.pick = null; this.redraw(); }, v => v === no)}`;
  }
  // A l'última ronda, cadascú sap què s'hi juga
  lluita() {
    const F = final(this.room.G), me = this.me; if (!F || !me) return nothing; const cap = F.caps.filter(p => p !== me).map(p => this.P(p).n), q = F.l.find(z => z.p === me);
    const t = q ? _t`Última ronda: ets a ${q.d} de ${llista(cap)}` : !F.caps.includes(me) ? null : cap.length ? _t`Última ronda: empat al davant amb ${llista(cap)}` : F.l.length ? _t`Última ronda: vas al davant per ${F.l[0].d}` : 'Última ronda: ja ho tens guanyat';
    return t ? html`<p class="lluita">${t}</p>` : nothing;
  }
  pad(max, on, off, cls = 'no') { const n = max + 1, k = n > 15 ? 6 : n > 12 ? 5 : n === 9 || n === 5 || n === 6 || n === 3 ? 3 : n === 10 ? 5 : n < 4 ? n : 4; return html`<div class="pad ${n > 12 ? 'petit' : ''}" style="--k:${k};--f:${Math.ceil(n / k)}">${Array.from({ length: max + 1 }, (_, v) => html`<button class="${off(v) ? cls : ''}" aria-label="${off(v) ? v + ', no es pot' : v}" @click=${() => on(v)}><span>${v}</span></button>`)}</div>`; }
  qPlay(R) {
    const b = this.me ? R.bids[this.me] : null, bal = balance(R);
    return html`<div class="msg">${b != null ? html`<div class="paper aposta" style="--c:${this.P(this.me).c}"><b>${b}</b><span>${b === 1 ? 'base' : 'bases'}</span></div>` : nothing}<h1>Surt ${R.turn[0] === this.me ? 'tu' : this.P(R.turn[0]).n}</h1><p>${bal.a} ${bal.b}.</p></div><button class="btn pri xl" @click=${() => { buzz(15); this.room.finish(); }}>Ja l'hem jugada</button>`;
  }
  qCount(R) {
    if (R.mismatch) return this.fixCount(R);
    const p = this.quiCompta(R), pot = this.meus(R).length > 1, fet = p && !R.todo.includes(p);
    const fets = this.meus(R), j = fets.length === 1 && !R.todo.includes(fets[0]) ? fets[0] : null, jo = j === this.me && !this.all;
    if (!p) return html`${j ? html`<div class="fetj"><span>${jo ? 'El teu' : _t`El de ${this.P(j).n}`}: ${bases(R.won[j])}${R.askK[j] ? _t`, ${R.kp[j]} punts` : ''}</span><button class="btn sm" @click=${() => this.edita(j)}>Edita</button></div>` : nothing}<div class="msg"><h1>Falta que compti ${llista(R.todo.map(q => this.P(q).n))}</h1><button class="btn sm" @click=${() => { this.pick = R.todo[0]; this.redraw(); }}>Ho poso jo</button></div>`;
    const P = this.P(p), me = p === this.me && !this.all, G = this.room.G, queda = R.won[p] === null ? R.left : R.left + R.won[p];
    const canvia = () => { if (p === R.inferred || (R.nw === R.turn.length && !R.inferred)) this.open({ k: 'count', w: { ...R.won } }); else { this.bases = p; this.redraw(); } };
    // Ja està apuntat, però no va clavar-la: no hi ha punts, només es poden corregir les bases
    if (fet && !R.askK[p] && this.bases !== p) return html`<div class="msg"><h1>${me ? "N'has" : _t`${P.n} n'ha`} fet ${R.won[p]}</h1><p>${me ? "N'havies" : "N'havia"} demanat ${R.bids[p]}${R.bids[p] === R.won[p] ? '' : ', i no suma cartes'}.</p></div><button class="btn xl" @click=${canvia}>Corregeix les bases</button><button class="btn pri xl" @click=${() => this.ves(null)}>Continua</button>`;
    if (R.won[p] === null || this.bases === p) return html`<div class="ask"><h1>${me ? 'Quantes bases has fet?' : _t`Quantes bases ha fet ${P.n}?`}</h1><p>${me ? "N'havies" : "N'havia"} demanat ${R.bids[p]}. ${queda === 1 ? 'Queda 1 base' : _t`Queden ${queda} bases`} per repartir.</p>${this.loan(p)}${this.guia(pot)}</div>
      ${this.pad(R.cards, v => { if (this.fail(this.room.won(p, v))) return; buzz(15); this.bases = null; delete this.tallies?.m[p]; const N = this.room.G?.round; this.pick = N?.r === R.r && N.todo.includes(p) ? p : null; this.redraw(); }, v => v > queda, 'fora')}${fet ? html`<button class="lnk" @click=${() => this.ves(null)}>Deixa-ho com estava</button>` : nothing}`;
    // Punts de les cartes
    // El recompte de cadascú es guarda a mig fer: es pot anar a un altre i tornar
    const id = G.id + R.r; if (this.tallies?.id !== id) this.tallies = { id, m: {} };
    const T = this.tallies.m[p] ??= { n: {}, txt: fet ? R.kp[p] : null }, sum = T.txt ?? g.RANKS.reduce((s, [r]) => s + (T.n[r] || 0) * G.cfg['v' + r], 0), nc = R.won[p] * G.order.length, hit = R.bids[p] === R.won[p];
    const send = v => { if (this.fail(this.room.points(p, v, T.txt === null ? T.ids : null))) return; buzz(15); this.pick = null; this.redraw(); };
    return html`<div class="ask"><h1>${hit ? (me ? "L'has clavada!" : _t`${P.n} l'ha clavada!`) : me ? 'Punts de les teves cartes' : _t`Punts de les cartes de ${P.n}`}</h1><p>${me ? 'Tens' : 'Té'} ${bases(R.won[p])}, ${nc} cartes. Toca cada carta que valgui punts.</p>${this.guia(pot)}</div>
      <div class="tally">${g.RANKS.map(([r, t]) => html`<button @click=${() => { if ((T.n[r] || 0) >= 4) { this.fail(_t`Només hi ha quatre cartes com aquesta`); return; } if (Object.values(T.n).reduce((a, b) => a + b, 0) >= nc) { this.fail(`${me ? 'Només en tens' : 'Només en té'} ${nc}`); return; } T.txt = null; T.n[r] = (T.n[r] || 0) + 1; buzz(8); this.redraw(); }}>${carta(r)}<b class="sr">${r}</b><span>${t}</span><em>+${G.cfg['v' + r]}</em>${T.n[r] ? html`<i>${T.n[r]}</i>` : nothing}</button>`)}</div>
      <div class="sum"><button class="ib clr" ?disabled=${!sum} @click=${() => { T.n = {}; T.txt = null; this.redraw(); }}>${ico('undo')}A zero</button><label for="kp">Total de punts</label><input id="kp" type="number" inputmode="numeric" min="0" .value=${String(sum)} @focus=${e => e.target.select()} @input=${e => { T.n = {}; T.txt = Math.max(0, Math.round(+e.target.value) || 0); this.redraw(); }}><button class="ib cam" aria-label="Comptar-ho amb la càmera" @click=${() => openCamera({ cfg: G.cfg, cards: nc, name: me ? '' : P.n, taken: this.room.taken(p), cast: m => { const o = { k: 'c', g: G.id, r: R.r, p, ...m }; this.room.net.send(o); this.room.net.onCast?.(o); }, done: (n, ids) => { T.n = n; T.ids = ids; T.txt = null; send(g.RANKS.reduce((s, [r]) => s + (n[r] || 0) * G.cfg['v' + r], 0)); this.redraw(); } })}>${ico('cam')}Càmera</button></div>
      <button class="btn pri xl" @click=${() => send(+sum)}>${fet ? (sum === R.kp[p] ? 'Està bé, continua' : _t`Canvia-ho a ${sum} punts`) : +sum ? _t`Suma ${sum} punts` : 'No té cap carta amb punts'}</button>
      ${p === R.inferred || pot ? html`<button class="lnk" @click=${canvia}>No ${me ? 'has' : 'ha'} fet ${bases(R.won[p])}?</button>` : nothing}`;
  }
  guia(pot) { return pot && !mem.get('nav.vist', false) ? html`<p class="hint c">Toca algú a dalt per triar l'ordre.</p>` : nothing; }
  fixCount(R) { return html`<div class="msg"><h1>No quadra</h1><p>Les bases sumen ${R.sumW} i n'hi ha d'haver ${R.cards}. Repasseu-les.</p></div><button class="btn pri xl" @click=${() => this.open({ k: 'count', w: { ...R.won } })}>Corregeix les bases</button>`; }
  s_count(s) {
    const R = this.room.G?.round; if (!R) return nothing; const sum = R.turn.reduce((a, p) => a + (s.w[p] ?? 0), 0);
    return html`<h1>Bases de cadascú</h1><p class="${sum === R.cards ? 'hint' : 'bad'}">Sumen ${sum} de ${R.cards}.</p><ul class="wl">${R.turn.map(p => { const w = s.w[p] ?? 0; return html`<li>${cara(this.P(p))}<div><b>${this.P(p).n}</b><small>en volia ${R.bids[p]}</small></div><button class="ib" aria-label="Menys" ?disabled=${!w} @click=${() => { s.w[p] = w - 1; this.redraw(); }}>${ico('minus')}</button><output>${w}</output><button class="ib" aria-label="Més" ?disabled=${w >= R.cards} @click=${() => { s.w[p] = w + 1; this.redraw(); }}>${ico('plus')}</button></li>`; })}</ul><button class="btn pri xl" ?disabled=${sum !== R.cards} @click=${() => { for (const p of R.turn) s.w[p] ??= 0; this.room.setCount(s.w); this.shut(); }}>Desa-ho</button>`;
  }

  // ——— Marcador, full, sala
  stand() { const G = this.room.G; return [...G.order].sort((a, b) => G.totals[b] - G.totals[a]); }
  marcador() {
    const G = this.room.G, last = G.rounds[G.played - 1];
    return html`<ol class="stand">${repeat(this.stand(), p => p, p => html`<li class="${p === this.me ? 'me' : ''}" style="--c:${this.P(p).c}"><i>${G.ranks[p]}</i>${cara(this.P(p))}<b>${this.P(p).n}</b>${last ? html`<em class="${last.pts[p] > 0 ? 'up' : 'dn'}">${sign(last.pts[p])}</em>` : html`<em></em>`}<strong>${num(G.totals[p])}</strong></li>`)}</ol>`;
  }
  graf() { return html`<div class="ch">${chart(this.room, this.embed ? 'emb' : 'ph', .85)}</div>`; }
  full() { const v = this.room.seat === 'view' && !this.embed; return html`<h2>Ronda a ronda</h2><p class="hint">Els punts que porta cadascú i, a sota, les bases fetes de les demanades.${v || !this.room.G.played ? '' : ' Toca una ronda acabada per corregir-la.'}</p><div class="sh">${sheet(this.room, { names: this.room.G.order.length < 7, onRow: v ? null : r => this.corregeix(r) })}</div>`; }
  s_score() { const G = this.room.G; if (!G) return nothing; return html`<h1>Marcador</h1>${this.marcador()}${G.played ? html`<h2>Com ha anat</h2>${this.graf()}` : nothing}${this.full()}`; }
  over() {
    const room = this.room, G = room.G, s = this.stand(), w = s.filter(p => G.ranks[p] === 1);
    return html`<div class="msg win"><div class="duo" style="--k:${w.length}">${w.map(p => viu(this.P(p), 'festa'))}</div><h1>${w.length > 1 ? _t`Empat: ${llista(w.map(p => this.P(p).n))}` : w[0] === this.me ? 'Has guanyat!' : _t`Guanya ${this.P(w[0]).n}`}</h1><p>${num(G.totals[w[0]])} punts en ${G.played === 1 ? "1 ronda" : G.played + " rondes"}</p></div>
      <div class="paper fin">${this.marcador()}${this.graf()}<button class="btn" @click=${() => this.open({ k: 'score' })}>Mira-ho ronda a ronda</button></div>${room.seat === 'view' && !this.embed ? nothing : html`<button class="btn pri xl" @click=${() => room.start(true)}>Revenja</button><button class="btn" @click=${() => room.toLobby()}>Canvia jugadors o regles</button><button class="lnk" @click=${() => room.cut ? room.resume() : room.undo()}>${ico('undo')} ${room.cut ? 'Continua la partida on era' : "Desfés l'última dada"}</button>`}`;
  }
  s_sala() {
    const room = this.room, G = room.G, ro = room.seat === 'view' && !this.embed;
    return html`<h1>La sala</h1><div class="qrp">${qr(room.code)}<div><strong>${room.code}</strong><p>Escaneja'l amb un altre mòbil per entrar-hi.</p></div></div>
      <p class="hint">${room.net.up ? html`<i class="dot ok"></i> Connectat a ${room.net.up} de ${room.net.clients.length} servidors, amb ${room.net.peers.size === 1 ? '1 aparell més' : room.net.peers.size + ' aparells més'}` : html`<i class="dot"></i> Sense connexió: s'apunta en aquest aparell i s'enviarà quan torni`}</p>
      ${navigator.share ? html`<button class="row" @click=${() => navigator.share({ title: 'Potxa', url: joinUrl(room.code) }).catch(() => {})}>${ico('phone')}<span><b>Envia l'enllaç</b><small>Per qui és lluny de la tele</small></span></button>` : nothing}
      ${ro ? nothing : html`<h2>Què es veu a la tele</h2><div class="seg">${[['tauler', 'Tot'], ['grafic', 'Gràfic gran'], ['full', 'Full sencer']].map(([k, t]) => html`<button aria-pressed="${room.view === k}" @click=${() => room.store.set({ tv: k })}>${t}</button>`)}</div>
      ${this.bar()}
      <h2>Estil</h2>${this.estil()}
      ${this.embed ? nothing : html`<button class="row" @click=${() => this.open({ k: 'tele' })}>${ico('tv')}<span><b>Comandament de la tele</b><small>${room.mano ? 'El portes tu' : room.quiMana() ? _t`El porta ${room.quiMana()}` : 'No el porta ningú: agafa’l'}</small></span></button>`}
      ${G && !G.over ? html`<h2>Partida</h2><button class="row" @click=${() => this.open({ k: 'rondes' })}>${ico('chart')}<span><b>${G.rounds.length} rondes</b><small>Canvia quantes en queden</small></span></button>${G.played ? html`<button class="row" @click=${() => this.ask('Acabar aquí?', _t`Es donarà per bona la classificació després de ${G.played} rondes.`, 'Acaba la partida', () => { room.finishHere(); this.home(); })}>${ico('check')}<span><b>Acaba la partida aquí</b><small>Si es fa tard</small></span></button>` : nothing}
      <button class="row dng" @click=${() => this.ask('Tornar a començar?', "S'esborraran els punts d'aquesta partida.", 'Esborra i torna a jugadors', () => { room.toLobby(); this.home(); })}>${ico('x')}<span><b>Anul·la la partida</b><small>Torna a triar jugadors i regles</small></span></button>` : nothing}`}
      ${partides().length ? html`<h2>Partides</h2><button class="row" @click=${() => this.open({ k: 'hist' })}>${ico('crown')}<span><b>Historial de sempre</b><small>Qui ha guanyat més, rècords i totes les partides</small></span></button>` : nothing}
      ${this.embed ? nothing : html`<h2>Idioma</h2>${idiomes(k => triaIdioma(k))}<h2>Aquest mòbil</h2><button class="row" aria-pressed="${sound.on}" @click=${() => { sound.on = !sound.on; if (sound.on) sound.teu(); this.redraw(); }}>${ico(sound.on ? 'sound' : 'mute')}<span><b>${sound.on ? 'Sona quan et toca' : 'Sense so'}</b><small>Toca per ${sound.on ? 'treure' : 'posar'} el so</small></span></button><button class="row" @click=${() => dispatchEvent(new Event('potxa:quiet'))}>${ico('eye')}<span><b>${document.documentElement.hasAttribute('data-quiet') ? 'Sense animacions' : 'Amb animacions'}</b><small>Toca per canviar-ho en aquest mòbil</small></span></button>${IOS ? html`<button class="row" @click=${() => this.open({ k: 'cam' })}>${ico('cam')}<span><b>Que no torni a demanar la càmera</b><small>Com deixar-la permesa per sempre a l'iPhone</small></span></button>` : nothing}<button class="lnk" @click=${this.leave}>Surt de la sala</button>`}`;
  }

  // ——— La baralla: es tria abans de jugar i val per a tothom
  bar() { const b = this.room.baralla; return this.embed ? nothing : html`<button class="row" @click=${() => this.open({ k: 'bar' })}>${ico('cards')}<span><b>Baralla: ${b.n}</b><small>${b.t === 1 ? 'La de sempre, ja apresa. En feu servir una altra?' : 'La càmera ja la coneix'}</small></span></button>`; }
  s_bar() {
    const room = this.room, b = room.baralla, l = totes(), cam = (t, n) => openCamera({ config: true, replace: n, cfg: room.cfg, cards: 48, done: () => { if (t) treu(t); this.say('Baralla apresa. Ja la tenen tots els mòbils.', 'ok'); } });
    return html`<h1>Baralla</h1><p class="hint">Tria amb quines cartes jugueu. Val per a tots els mòbils de la partida.</p>
      ${l.length ? html`<ul class="bars">${repeat(l, d => d.t, d => html`<li class=${b?.t === d.t ? 'sel' : ''}><button class="tr" aria-pressed="${b?.t === d.t}" aria-label="Juga amb ${d.n}" @click=${() => room.setBaralla(d.t, d.n)}>${b?.t === d.t ? ico('check') : nothing}</button>${d.t === 1 ? html`<span><b>Fournier</b><small>La de sempre. No cal configurar res</small></span>` : html`<input aria-label="Nom de la baralla" maxlength="20" .value=${d.n} @change=${e => { const n = e.target.value.trim() || d.n; desaB(d, n); if (b?.t === d.t) room.setBaralla(d.t, n); this.redraw(); }}><button class="ib" aria-label="Oblida ${d.n}" @click=${() => this.ask(_t`Oblidar «${d.n}»?`, 'Per tornar-la a fer servir amb la càmera, l’hauràs de configurar una altra vegada.', 'Oblida-la', () => { treu(d.t); if (b.t === d.t) room.setBaralla(1, 'Fournier'); })}>${ico('x')}</button>`}</li>`)}</ul>` : nothing}
      <button class="btn pri xl" @click=${() => cam(null, nomLliure())}>${ico('cam')} Configura'n una altra</button>
      ${b.t > 1 && una(b.t) ? html`<button class="btn" @click=${() => cam(b.t, b.n)}>Torna a llegir «${b.n}»</button>` : nothing}
      <p class="hint">Per configurar-ne una cal tenir-la sencera a mà. Primer t'anirà demanant els quatre asos, els tresos, els reis, els cavalls i les sotes, i al final la resta. Si no ho feu, les cartes es poden tocar a mà.</p>`;
  }

  rebateja(id, n) { if (this.room.homonim(n, id)) { this.say(_t`Ja hi ha algú que es diu ${n}`, 'bad'); return; } if (id === this.me) socJo(n); this.room.editPlayer(id, { n }); }
  s_hist() { return historial(this.room.cares(), this.me ? this.P(this.me).n : jo()); }
  s_cam() { return html`<h1>Que no torni a demanar la càmera</h1><p>L'iPhone ho pregunta cada vegada que s'obre una pàgina, i cap web ho pot canviar. Es treu un sol cop, des del Safari mateix:</p><ol class="pasos"><li><span>Toca el botó de l'<b>esquerra de la barra d'adreces</b>, on hi ha l'adreça de la web.</span></li><li><span>Entra a la <b>configuració del lloc web</b> (potser has de tocar abans els tres punts).</span></li><li><span>A <b>Càmera</b>, canvia «Pregunta» per <b>Permet</b>.</span></li></ol><p class="hint">Val per a sempre en aquest mòbil, encara que surtin versions noves.</p><button class="btn pri xl" @click=${this.shut}>Fet</button>`; }

  estil() { return estils(this.room.estil, k => this.room.store.set({ estil: k })); }

  // ——— Fulls que s'obren per sobre
  ask(title, text, yes, fn) { this.open({ k: 'ask', title, text, yes, fn }); }
  overlay() {
    const s = this.sheet;
    return html`${s ? html`<div class="veil ${this.embed ? 'in' : ''}" @click=${e => e.target === e.currentTarget && this.shut()}><div class="over" role="dialog" aria-modal="true"><button class="ib shut" aria-label="Tanca" @click=${this.shut}>${ico('x')}</button>${this['s_' + s.k](s)}</div></div>` : nothing}
      ${this.toast ? html`<div class="toast ${this.toast.kind} ${this.embed ? 'in' : ''}" role="status">${this.toast.t}</div>` : nothing}`;
  }
  s_rondes() { return this.room.G && !this.room.G.over ? html`<h1>Quantes rondes?</h1>${rondesAra(this.room)}<button class="btn pri xl" @click=${this.shut}>Fet</button>` : nothing; }
  // ——— El comandament de la tele
  s_tele() {
    const room = this.room, G = room.G, t = room.tele()?.est, o = k => () => { buzz(10); room.ordre(k); };
    if (!room.mano) return html`<h1>Comandament de la tele</h1><p class="hint">${room.quiMana() ? _t`Ara el porta ${room.quiMana()}.` : 'Ara no el porta ningú.'}</p><button class="btn pri xl" @click=${() => { room.agafa(); this.redraw(); }}>Agafa'l tu</button>`;
    return html`<h1>Comandament de la tele</h1>${t ? nothing : html`<p class="bad">Ara no hi ha cap tele amb la sala oberta.</p>`}
      ${G && !G.over ? html`<h2>Què s'hi veu</h2><div class="seg">${[['tauler', 'Tot'], ['grafic', 'Gràfic gran'], ['full', 'Full sencer']].map(([k, n]) => html`<button aria-pressed="${room.view === k}" @click=${() => room.store.set({ tv: k })}>${n}</button>`)}</div>` : nothing}
      ${G ? html`<button class="row" ?disabled=${!t?.p} @click=${o('passa')}>${ico('right')}<span><b>Passa</b><small>Salta el resultat, l'avís o el resum que surt ara</small></span></button>` : nothing}
      ${G?.over && G.played > 3 ? html`<button class="row" @click=${o('resum')}>${ico('undo')}<span><b>Torna a posar el resum</b></span></button>` : nothing}
      <button class="row" aria-pressed="${!!t?.h}" ?disabled=${!t?.n} @click=${o('hist')}>${ico('crown')}<span><b>${t?.h ? "Treu l'historial" : "Ensenya l'historial"}</b><small>${t?.n ? 'Victòries, rècords i partides, a la tele' : 'Encara no hi ha cap partida acabada'}</small></span></button>
      ${t?.h ? html`<div class="seg"><button @click=${o('amunt')}>Amunt</button><button @click=${o('avall')}>Avall</button></div>` : nothing}
      ${G ? nothing : html`<button class="row" aria-pressed="${!!t?.m}" @click=${o('musica')}>${ico(t?.m ? 'music' : 'nomusic')}<span><b>${t?.m ? 'Treu la música' : 'Posa música'}</b><small>Només sona mentre prepareu la partida</small></span></button>`}
      <button class="row" aria-pressed="${!!t?.e}" @click=${o('efectes')}>${ico(t?.e ? 'sound' : 'mute')}<span><b>${t?.e ? 'Treu els efectes de so' : 'Posa els efectes de so'}</b>${t?.l ? html`<small>Cal un clic a l'ordinador perquè soni</small>` : nothing}</span></button>
      <h2>Idioma de la tele</h2><div class="seg">${IDIOMES.map(([k, n]) => html`<button aria-pressed="${t?.i === k}" ?disabled=${!t} @click=${o('idioma:' + k)}>${n}</button>`)}</div>
      <button class="row" @click=${o('anim')}>${ico('eye')}<span><b>${t?.q ? 'Posa les animacions' : 'Treu les animacions'}</b><small>Els personatges i els moviments de la tele</small></span></button>
      ${G && !G.over ? html`<button class="row" @click=${() => this.open({ k: 'rondes' })}>${ico('chart')}<span><b>${G.rounds.length} rondes</b><small>Canvia quantes en queden</small></span></button>` : nothing}
      <p class="hint">Els jugadors, les regles i l'estil es canvien des de la pantalla de jugadors. La resta d'opcions són al menú de la sala.</p>`;
  }
  s_who() { return this.who(true); }
  s_rules() { return html`<h1>Regles i rondes</h1>${rules(this.room)}<button class="btn pri xl" @click=${this.shut}>Fet</button>`; }
  s_ask(s) { return html`<h1>${s.title}</h1><p>${s.text}</p><button class="btn pri xl" @click=${() => { s.fn(); this.shut(); }}>${s.yes}</button><button class="btn" @click=${this.shut}>No, deixa-ho</button>`; }
  s_edit(s) {
    const room = this.room, p = room.P[s.id], viva = room.G && !room.G.over; if (!p || p.x) return nothing;
    return html`<form @submit=${e => { e.preventDefault(); this.shut(); }}><h1 class="eh">${cara(p)}<input aria-label="Nom" maxlength="16" .value=${p.n} @change=${e => e.target.value.trim() && this.rebateja(s.id, e.target.value.trim().slice(0, 16))}></h1>
      <div class="cols">${g.COLORS.map((c, i) => html`<button type="button" aria-label="Color ${i + 1}" aria-pressed="${p.c0 === c}" ?disabled=${room.players.some(q => q.id !== s.id && q.c0 === c)} style="background:${g.ESTILS[room.estil][1][i]}" @click=${() => room.editPlayer(s.id, { c, a: null })}></button>`)}</div>
      <div class="fot">${tactil ? this.pren(s.id, 'cam', 'Fes una foto', true) : nothing}${this.pren(s.id, 'img', tactil ? 'De la galeria' : 'Tria una foto')}${p.f ? html`<button type="button" class="btn" @click=${() => { room.editPlayer(s.id, { f: null }); room.recorda(s.id); }}>${ico('x')} Treu-la</button>` : nothing}</div>
      ${p.f ? html`<p class="hint">Si la treus, sortirà el personatge.</p>` : nothing}
      <div class="ems ${p.f ? 'fora' : ''}">${g.EMBLEMS.map(k => html`<button type="button" title="${GENT[k][0]}" aria-label="${GENT[k][0]}" aria-pressed="${!p.f && p.e === k}" ?disabled=${room.players.some(q => q.id !== s.id && q.e === k)} @click=${() => { room.editPlayer(s.id, { e: k, f: null }); room.recorda(s.id); }}>${emblem(k)}</button>`)}</div>
      ${viva || room.dealer0 === s.id ? nothing : html`<button type="button" class="row" @click=${() => { room.store.set({ dealer0: s.id }); this.shut(); }}>${ico('cards')}<span><b>Reparteix primer</b></span></button>`}
      ${viva ? nothing : html`<button type="button" class="row dng" @click=${() => { room.editPlayer(s.id, { x: 1 }); if (room.seat === s.id) room.setSeat(null); this.shut(); }}>${ico('x')}<span><b>Treu ${p.n} de la partida</b></span></button>`}<button class="btn pri xl fi">Fet</button></form>`;
  }
  // ——— La foto: es tria, s'enquadra amb el dit i queda en un cercle
  pren(id, i, t, selfie) {
    const f = async e => { const a = e.target.files[0]; e.target.value = ''; if (!a) return; try { const c = await obre(a); this.open({ k: 'foto', id, c, z: 1, x: .5, y: .5 }); } catch { this.fail("No s'ha pogut obrir aquesta foto. Prova'n una altra."); } };
    return html`<label class="btn">${ico(i)} ${t}<input type="file" accept="image/*" capture=${selfie ? 'user' : nothing} @change=${f}></label>`;
  }
  s_foto(s) {
    const P = this.P(s.id), c = s.c, M = Math.min(c.width, c.height), lim = () => { const w = M / s.z / 2; s.x = Math.min(1 - w / c.width, Math.max(w / c.width, s.x)); s.y = Math.min(1 - w / c.height, Math.max(w / c.height, s.y)); };
    const pinta = () => { const v = document.querySelector('.enq canvas'); if (!v) return; lim(); const l = M / s.z, q = v.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, s.x * c.width - l / 2, s.y * c.height - l / 2, l, l, 0, 0, v.width, v.height); };
    s.pt ??= new Map(); requestAnimationFrame(pinta);
    const dist = () => { const [a, b] = [...s.pt.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }, zoom = z => { s.z = Math.min(5, Math.max(1, z)); const r = document.querySelector('.enq input'); if (r) r.value = s.z; pinta(); };
    const dn = e => { e.currentTarget.setPointerCapture(e.pointerId); s.pt.set(e.pointerId, { x: e.clientX, y: e.clientY }); }, up = e => s.pt.delete(e.pointerId);
    const mv = e => { const a = s.pt.get(e.pointerId); if (!a) return; const n = s.pt.size, d0 = n > 1 ? dist() : 0, k = M / s.z / e.currentTarget.clientWidth / n; s.x -= (e.clientX - a.x) * k / c.width; s.y -= (e.clientY - a.y) * k / c.height; a.x = e.clientX; a.y = e.clientY; if (n > 1 && d0) zoom(s.z * dist() / d0); else pinta(); };
    return html`<h1>Enquadra la cara</h1><div class="enq" style="--c:${P.c}"><canvas width="480" height="480" @pointerdown=${dn} @pointermove=${mv} @pointerup=${up} @pointercancel=${up} @wheel=${e => { e.preventDefault(); zoom(s.z * (1 - e.deltaY / 600)); }}></canvas><input type="range" min="1" max="5" step=".01" .value=${String(s.z)} aria-label="Amplia" @input=${e => zoom(+e.target.value)}></div>
      <button class="btn pri xl" @click=${() => { lim(); this.room.editPlayer(s.id, { f: guarda(retalla(c, s.z, s.x, s.y)) }); this.room.recorda(s.id); this.shut(); }}>Fes-la servir</button>`;
  }
  corregeix(r) { const R = this.room.G.rounds[r]; this.open({ k: 'fix', r, b: { ...R.bids }, w: { ...R.won }, c: { ...R.kp }, t: R.trump }); }
  s_fix(s) {
    const G = this.room.G; if (!G || s.r >= G.played) return nothing; const R = G.rounds[s.r], o = G.order, err = g.checkRound(R.sumB === R.cards ? { ...G.cfg, lliure: true } : G.cfg, R.cards, o.map(p => s.b[p]), o.map(p => s.w[p]));
    const cell = (k, p) => html`<div class="nud"><button aria-label="Menys" ?disabled=${!s[k][p]} @click=${() => { s[k][p]--; this.redraw(); }}>${ico('minus')}</button><output>${s[k][p]}</output><button aria-label="Més" ?disabled=${s[k][p] >= R.cards} @click=${() => { s[k][p]++; this.redraw(); }}>${ico('plus')}</button></div>`;
    return html`<h1>Ronda ${s.r + 1}, ${R.cards === 1 ? '1 carta' : R.cards + ' cartes'}</h1><div class="fix ${G.cfg.cp === 'no' ? '' : 'k'}"><span></span><b>Demana</b><b>Fa</b>${G.cfg.cp === 'no' ? nothing : html`<b>Cartes</b>`}${o.map(p => html`<span class="fp">${cara(this.P(p))}<span>${this.P(p).n}</span></span>${cell('b', p)}${cell('w', p)}${G.cfg.cp === 'no' ? nothing : html`<input type="number" inputmode="numeric" min="0" aria-label="Punts de cartes de ${this.P(p).n}" ?disabled=${!g.wantsPoints(G.cfg, s.b[p], s.w[p])} .value=${String(g.wantsPoints(G.cfg, s.b[p], s.w[p]) ? s.c[p] ?? 0 : 0)} @change=${e => { s.c[p] = Math.max(0, Math.min(g.maxPoints(G.cfg, s.w[p] * o.length), Math.round(+e.target.value) || 0)); this.redraw(); }}>`}`)}</div>
      ${G.cfg.trump ? html`<div class="trump"><span>Trumfo</span>${Object.entries(g.SUITS).map(([k, t]) => html`<button aria-label="${t}" aria-pressed="${s.t === k}" @click=${() => { s.t = s.t === k ? null : k; this.redraw(); }}>${emblem(k)}</button>`)}</div>` : nothing}
      ${err ? html`<p class="left bad">${err}</p>` : nothing}<button class="btn pri xl" ?disabled=${!!err} @click=${() => { this.room.fixRound(s.r, s.b, s.w, s.c, s.t); this.shut(); }}>Desa la correcció</button>`;
  }
}

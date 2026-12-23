import { html, nothing, repeat } from '../vendor/lit.js';
import { emblem, ico } from './icons.js';
import * as g from './game.js';
import { coins, balance, chart, sheet, rules, rulesLine, qr, num, sign, joinUrl, bases } from './views.js';
import { openCamera } from './camera.js';

const buzz = p => { try { navigator.vibrate?.(p); } catch { /* res */ } };

// Interfície d'anotar. La fa servir el mòbil i també el calaix de l'ordinador (embed).
export class Phone {
  constructor(room, redraw, { embed = false, leave } = {}) { Object.assign(this, { room, redraw, embed, leave, tab: 'jugar', pick: null, sheet: null, toast: null, lastPlayed: room.G?.played ?? 0, gid: room.G?.id }); }
  get all() { return this.embed || this.room.seat === 'all'; }
  get me() { const s = this.room.seat; return !this.embed && s && s !== 'all' && s !== 'view' ? s : null; }
  say(t, kind = '') { if (!t) return; this.toast = { t, kind }; clearTimeout(this.tt); this.tt = setTimeout(() => { this.toast = null; this.redraw(); }, kind === 'res' ? 3600 : 3200); this.redraw(); }
  fail(t) { if (t) { buzz([40, 40, 40]); this.say(t, 'bad'); return true; } return false; }
  open(s) { this.sheet = s; this.redraw(); }
  shut = () => { this.sheet = null; this.redraw(); };
  hush() { if (this.toast && /res|list/.test(this.toast.kind)) { this.toast = null; this.redraw(); } } // en tocar la pantalla, fora l'avís del resultat
  P(p) { return this.room.P[p] || { n: '?', c: '#555', e: 'oros' }; }

  sync() { // s'ha tancat una ronda des de qualsevol aparell
    const G = this.room.G; if (G?.id !== this.gid) { this.gid = G?.id; this.lastPlayed = G?.played ?? 0; this.pick = null; if (G) this.tab = 'jugar'; return; }
    if (!G) return;
    if (G.played > this.lastPlayed) {
      const R = G.rounds[G.played - 1]; this.pick = null;
      if (this.me && R.pts[this.me] !== undefined && !this.embed) { const v = R.pts[this.me], hit = R.bids[this.me] === R.won[this.me]; buzz(hit ? [30, 40, 90] : 160); setTimeout(() => this.say(html`<b>${sign(v)}</b> ${hit ? 'Clavada!' : `N'has fet ${R.won[this.me] ?? 0} i en volies ${R.bids[this.me]}`}`, 'res ' + (hit ? 'hit' : 'miss'))); }
    }
    if (G.played > this.lastPlayed && this.all && !this.embed) { const R = G.rounds[G.played - 1]; setTimeout(() => this.say(html`<ul class="rs">${R.turn.map(p => html`<li><span>${this.P(p).n}</span><b>${sign(R.pts[p])}</b></li>`)}</ul>`, 'list')); }
    if (G.round && G.round.r !== this.rr) { this.rr = G.round.r; this.pick = null; }
    this.lastPlayed = G.played;
  }

  render() {
    this.sync(); const room = this.room, G = room.G;
    if (!this.embed && !room.exists) return this.waiting();
    if (!this.embed && !this.seatOk()) return html`${this.who()}${this.overlay()}`;
    const tabs = [['jugar', 'Jugar', 'play'], ['marcador', 'Marcador', 'chart'], ['full', 'Full', 'sheet'], ['sala', 'Sala', 'room']];
    const body = this.tab === 'sala' ? this.sala() : !G ? this.lobby() : this.tab === 'marcador' ? this.marcador() : this.tab === 'full' ? this.full() : G.over ? this.over() : this.jugar();
    return html`<div class="ph ${this.embed ? 'embed' : ''}" @click=${{ handleEvent: () => this.hush(), capture: true }}>
      <header>${this.embed ? html`<b class="hc">Anotar</b>` : html`<button class="seat" @click=${() => this.open({ k: 'who' })}>${this.me ? emblem(this.P(this.me).e) : ico(this.all ? 'all' : 'eye')}<span>${this.me ? this.P(this.me).n : this.all ? 'Apunto pels altres' : 'Només miro'}</span></button><span class="hc code">${room.code}</span>${this.link()}`}</header>
      <main>${body}</main>
      <nav>${tabs.map(([k, t, i]) => html`<button aria-current="${this.tab === k}" @click=${() => { this.tab = k; this.redraw(); }}>${ico(i)}<span>${t}</span></button>`)}</nav></div>${this.overlay()}`;
  }
  link() { const n = this.room.net; return n.up ? html`<i class="dot ok" title="En directe"></i>` : html`<span class="off"><i class="dot"></i>Sense connexió</span>`; }
  seatOk() { const s = this.room.seat; return s === 'all' || s === 'view' || (s && this.room.P[s] && (!this.room.P[s].x || this.room.G?.order.includes(s))); }

  waiting() {
    const late = Date.now() - this.room.born > 7000; if (!late) setTimeout(this.redraw, 1000);
    return html`<div class="ph solo"><div class="big">${late ? html`<h1>No trobo la sala ${this.room.code}</h1><p>${this.room.net.up ? 'Mira si el codi és el que surt a la tele i si la tele la té oberta.' : 'Aquest mòbil no té connexió. Comprova la wifi o les dades.'}</p><button class="btn pri" @click=${() => { this.room.born = Date.now(); this.room.net.wake?.(); this.redraw(); }}>Torna-ho a provar</button><button class="btn" @click=${this.leave}>Posa un altre codi</button>` : html`<div class="spin">${emblem('oros')}</div><h1>Entrant a la sala ${this.room.code}</h1>`}</div></div>`;
  }

  // ——— Qui ets?
  who(modal) {
    const room = this.room, take = s => { room.setSeat(s); this.sheet = null; this.pick = null; this.tab = 'jugar'; this.redraw(); };
    const add = e => { e.preventDefault(); const f = e.target.elements.n, id = room.addPlayer(f.value); if (id) { f.value = ''; take(id); } else if (f.value.trim()) this.say(`Hi caben ${g.MAX_PLAYERS} jugadors com a màxim`, 'bad'); };
    const body = html`<h1>Qui ets?</h1><p class="hint">Tria el teu nom i apuntaràs el teu des d'aquest mòbil.</p>
      ${room.players.length ? html`<div class="picks">${room.players.map(p => html`<button class="pick ${room.seat === p.id ? 'sel' : ''}" style="--c:${p.c}" @click=${() => take(p.id)}>${emblem(p.e)}<b>${p.n}</b>${room.hasPhone(p.id) && room.seat !== p.id ? html`<small>${ico('phone')} ja hi és</small>` : nothing}</button>`)}</div>` : nothing}
      <form class="add" @submit=${add}><label for="nn">${room.players.length ? 'No hi surts? Afegeix-te' : 'Escriu el teu nom'}</label><div><input id="nn" name="n" maxlength="16" autocomplete="off" autocapitalize="words" placeholder="Nom" ?disabled=${!!room.G && !room.G.over}><button class="btn pri" ?disabled=${!!room.G && !room.G.over}>Entra</button></div>${room.G && !room.G.over ? html`<small>La partida ja ha començat. T'hi podràs afegir a la pròxima.</small>` : nothing}</form>
      <div class="alt"><p class="hint">No apuntes el teu?</p><button class="row" @click=${() => take('all')}>${ico('all')}<span><b>Un sol mòbil per a tots</b><small>Aquest apunta per qui no tingui el seu</small></span></button>
      <button class="row" @click=${() => take('view')}>${ico('eye')}<span><b>Només mirar</b></span></button></div>`;
    return modal ? body : html`<div class="ph solo"><main class="who">${body}<button class="lnk" @click=${this.leave}>Surt de la sala ${room.code}</button></main></div>`;
  }

  // ——— Abans de començar
  lobby() {
    const room = this.room, l = room.players;
    const add = e => { e.preventDefault(); const f = e.target.elements.n; if (room.addPlayer(f.value)) f.value = ''; else if (f.value.trim()) this.say(`Hi caben ${g.MAX_PLAYERS} jugadors com a màxim`, 'bad'); };
    return html`<h1>Jugadors</h1><p class="hint">Posa'ls en l'ordre en què jugueu a la taula. Toca'n un per canviar-lo.</p>
      <ol class="plist">${repeat(l, p => p.id, (p, i) => html`<li style="--c:${p.c}"><button class="pl" @click=${() => this.open({ k: 'edit', id: p.id })}>${emblem(p.e)}<b>${p.n}</b>${room.dealer0 === p.id ? html`<small>reparteix primer</small>` : nothing}</button>
        <button class="ib" aria-label="Puja ${p.n}" ?disabled=${!i} @click=${() => room.move(p.id, -1)}>${ico('left')}</button><button class="ib" aria-label="Baixa ${p.n}" ?disabled=${i === l.length - 1} @click=${() => room.move(p.id, 1)}>${ico('right')}</button></li>`)}</ol>
      ${l.length < g.MAX_PLAYERS ? html`<form class="add" @submit=${add}><div><input name="n" maxlength="16" autocomplete="off" autocapitalize="words" placeholder="Afegeix algú sense mòbil" aria-label="Nom del jugador"><button class="btn">Afegeix</button></div></form>` : nothing}
      <button class="row" @click=${() => this.open({ k: 'rules' })}>${ico('gear')}<span><b>Regles i rondes</b><small>${rulesLine(room.cfg)}</small></span></button>
      <button class="btn pri xl" ?disabled=${l.length < 2} @click=${() => room.start()}>${l.length < 2 ? 'Falten jugadors' : 'Comença la partida'}</button>`;
  }

  // ——— Ronda en curs: una sola pregunta a la vegada, i la següent surt sola.
  // Cadascú apunta el seu. Qui no té el mòbil obert, li ho posa l'anotador si n'hi ha i, si no, qualsevol.
  mine(p) { return p === this.me || (!this.room.hasPhone(p) && (this.all || (!!this.me && !this.room.hasScribe()))); }
  loan(p) { return !this.all && p !== this.me ? html`<p class="hint c">${this.P(p).n} no té el mòbil obert: ho podeu posar des de qualsevol.</p>` : nothing; }
  jugar() {
    const room = this.room, G = room.G, R = G.round, view = !this.all && !(this.me && G.order.includes(this.me)), bal = balance(R);
    const q = R.r + R.phase + (R.phase === 'bid' ? R.next : R.nw + '/' + R.todo.length); if (q !== this.q) { this.q = q; setTimeout(() => { const m = document.querySelector('.ph main'); if (m) m.scrollTop = 0; }); } // pregunta nova: a dalt de tot
    return html`<div class="rh"><div class="rc" aria-label="${R.cards} cartes"><b>${R.cards}</b><span>${R.cards === 1 ? 'carta' : 'cartes'}</span></div><div><h2>Ronda ${R.r + 1}<small> de ${G.rounds.length}</small></h2><p>Reparteix ${this.P(R.dealer).n}</p><p><b>${bal.a}</b> ${bal.b}</p></div>${R.trump ? emblem(R.trump) : nothing}</div>
      <section class="pas">${view ? this.watch(R) : { trump: this.qTrump, bid: this.qBid, play: this.qPlay, count: this.qCount }[R.phase].call(this, R)}</section>
      ${this.track(R)}${view ? nothing : this.undoLink()}`;
  }
  undoLink() { const l = this.room.last(); return l ? html`<button class="lnk" @click=${() => { this.room.undo(); this.pick = null; this.tally = null; this.redraw(); }}>${ico('undo')} Desfés: ${l.text}</button>` : nothing; }
  // Per on va la ronda, jugador per jugador
  track(R) {
    const cur = R.phase === 'bid' ? R.next : null;
    return html`<ul class="mini">${R.turn.map(p => { const b = R.bids[p], w = R.won[p], wait = R.phase === 'count' && R.todo.includes(p); return html`<li class="${p === cur || wait ? 'turn' : ''}"><div>${emblem(this.P(p).e)}<span>${this.P(p).n}</span><b>${b === null ? '' : R.phase === 'count' ? html`${w ?? '…'}<small>/${b}</small>` : b}</b></div></li>`; })}</ul>`;
  }
  watch(R) { return html`<div class="msg"><h1>${R.phase === 'bid' ? `Demana ${this.P(R.next).n}` : R.phase === 'play' ? 'Jugant la ronda' : R.phase === 'trump' ? 'Repartint' : 'Comptant'}</h1></div>`; }
  qTrump(R) {
    if (!this.mine(R.dealer) && this.pick !== 't') return this.other(`${this.P(R.dealer).n} reparteix i diu el trumfo`, () => { this.pick = 't'; });
    return html`<h1>Quin trumfo ha sortit?</h1><div class="suits">${Object.entries(g.SUITS).map(([k, t]) => html`<button @click=${() => { buzz(15); this.pick = null; this.room.trump(k); }}>${emblem(k)}<span>${t}</span></button>`)}</div>`;
  }
  other(title, fn, p) { return html`<div class="msg">${p ? emblem(this.P(p).e) : nothing}<h1>${title}</h1><button class="btn sm" @click=${() => { fn(); this.redraw(); }}>Ho poso jo</button></div>`; }
  qBid(R) {
    const p = R.next, P = this.P(p), own = p === this.me && !this.all;
    if (!this.mine(p) && this.pick !== p) {
      const k = R.turn.indexOf(this.me) - R.turn.indexOf(p);
      return html`${this.other(`Demana ${P.n}`, () => { this.pick = p; }, p)}<p class="hint c">${this.all ? 'Ho apunta des del seu mòbil.' : k > 0 ? (k === 1 ? 'Després et toca a tu.' : `D'aquí a ${k} torns et toca a tu.`) : `Tu has demanat ${R.bids[this.me]}.`}</p>`;
    }
    const no = g.forbidden(R, p);
    return html`<div class="ask">${emblem(P.e)}<h1>${R.clash ? 'Ha quadrat: torna a demanar' : own ? 'Quantes en fas?' : `Quantes en fa ${P.n}?`}</h1></div>
      ${this.pad(R.cards, v => { if (this.fail(this.room.bid(p, v))) return; buzz(15); this.pick = null; this.redraw(); }, v => v === no)}
      ${no !== null ? html`<p class="hint c">El ${no} no es pot: la suma quadraria.</p>` : nothing}${this.loan(p)}`;
  }
  pad(max, on, off, hi) { return html`<div class="pad" style="--k:${max > 8 ? 4 : 3}">${Array.from({ length: max + 1 }, (_, v) => html`<button class="${off(v) ? 'no' : ''} ${v === hi ? 'cur' : ''}" aria-label="${off(v) ? v + ', no es pot' : v}" @click=${() => on(v)}>${v}</button>`)}</div>`; }
  qPlay(R) {
    const b = this.me ? R.bids[this.me] : null;
    return html`<div class="msg">${b !== null ? html`<p>Has de fer</p><span class="huge">${b}</span>` : ico('cards')}<h1>Jugueu la ronda</h1><p>Surt ${this.P(R.turn[0]).n}.</p></div><button class="btn pri xl" @click=${() => { buzz(15); this.room.finish(); }}>Ja l'hem jugada</button>`;
  }
  qCount(R) {
    if (R.mismatch) return this.fixCount(R);
    const own = R.todo.includes(this.me) ? this.me : null, p = (this.pick && R.todo.includes(this.pick) ? this.pick : null) ?? (own ?? R.todo.find(q => this.mine(q)));
    if (!p) return html`<div class="msg"><h1>Falta que compti ${R.todo.map(q => this.P(q).n).join(' i ')}</h1><button class="btn sm" @click=${() => { this.pick = R.todo[0]; this.redraw(); }}>Ho poso jo</button></div>`;
    const P = this.P(p), me = p === this.me && !this.all, G = this.room.G;
    if (R.won[p] === null) return html`<div class="ask">${emblem(P.e)}<h1>${me ? 'Quantes bases has fet?' : `Quantes bases ha fet ${P.n}?`}</h1></div>
      ${this.pad(R.cards, v => { if (this.fail(this.room.won(p, v))) return; buzz(15); this.redraw(); }, v => v > R.left)}
      <p class="hint c">${me ? "N'havies" : "N'havia"} demanat ${R.bids[p]}. ${R.left === 1 ? 'Queda 1 base' : `Queden ${R.left} bases`} per repartir.</p>${this.loan(p)}`;
    // Punts de les cartes
    if (this.tally?.p !== p || this.tally.r !== R.r) this.tally = { p, r: R.r, n: {}, txt: null };
    const T = this.tally, sum = T.txt ?? g.RANKS.reduce((s, [r]) => s + (T.n[r] || 0) * G.cfg['v' + r], 0), nc = R.won[p] * G.order.length, hit = R.bids[p] === R.won[p];
    const send = v => { if (this.fail(this.room.points(p, v))) return; buzz(15); this.tally = null; this.redraw(); };
    return html`<div class="ask">${emblem(P.e)}<h1>${hit ? (me ? "L'has clavada!" : `${P.n} l'ha clavada!`) : me ? 'Punts de les teves cartes' : `Punts de les cartes de ${P.n}`}</h1></div>
      <p>${me ? 'Tens' : 'Té'} ${bases(R.won[p])}, ${nc} cartes. Toca cada carta que valgui punts:</p>
      <div class="tally">${g.RANKS.map(([r, t]) => html`<button @click=${() => { if ((T.n[r] || 0) >= 4) { this.fail(`Només hi ha quatre cartes com aquesta`); return; } T.txt = null; T.n[r] = (T.n[r] || 0) + 1; buzz(8); this.redraw(); }}><b>${r}</b><span>${t}</span><em>+${G.cfg['v' + r]}</em>${T.n[r] ? html`<i>${T.n[r]}</i>` : nothing}</button>`)}<button class="clr" aria-label="Torna a zero" @click=${() => { T.n = {}; T.txt = null; this.redraw(); }}>${ico('undo')}<span>A zero</span></button></div>
      <div class="sum"><label for="kp">Total</label><input id="kp" type="number" inputmode="numeric" min="0" .value=${String(sum)} @focus=${e => e.target.select()} @input=${e => { T.n = {}; T.txt = Math.max(0, Math.round(+e.target.value) || 0); this.redraw(); }}><button class="ib cam" aria-label="Comptar-ho amb la càmera" @click=${() => openCamera({ cfg: G.cfg, cards: nc, name: me ? '' : P.n, done: n => { T.n = n; T.txt = null; this.redraw(); } })}>${ico('cam')}<small>Càmera</small></button></div>
      <button class="btn pri xl" @click=${() => send(+sum)}>${+sum ? `Suma ${sum} punts` : 'No té cap carta amb punts'}</button>
      ${p === R.inferred ? html`<button class="lnk" @click=${() => this.open({ k: 'count', w: { ...R.won } })}>No ${me ? 'has' : 'ha'} fet ${bases(R.won[p])}?</button>` : nothing}`;
  }
  fixCount(R) { return html`<h1>No quadra</h1><p>Les bases sumen ${R.sumW} i n'hi ha d'haver ${R.cards}. Repasseu-les.</p><button class="btn pri xl" @click=${() => this.open({ k: 'count', w: { ...R.won } })}>Corregeix les bases</button>`; }
  s_count(s) {
    const R = this.room.G?.round; if (!R) return nothing; const sum = R.turn.reduce((a, p) => a + (s.w[p] ?? 0), 0);
    return html`<h1>Bases de cadascú</h1><p class="${sum === R.cards ? 'hint' : 'bad'}">Sumen ${sum} de ${R.cards}.</p><ul class="wl">${R.turn.map(p => { const w = s.w[p] ?? 0; return html`<li>${emblem(this.P(p).e)}<div><b>${this.P(p).n}</b><small>en volia ${R.bids[p]}</small></div><button class="ib" aria-label="Menys" ?disabled=${!w} @click=${() => { s.w[p] = w - 1; this.redraw(); }}>${ico('minus')}</button><output>${w}</output><button class="ib" aria-label="Més" ?disabled=${w >= R.cards} @click=${() => { s.w[p] = w + 1; this.redraw(); }}>${ico('plus')}</button></li>`; })}</ul><button class="btn pri xl" ?disabled=${sum !== R.cards} @click=${() => { for (const p of R.turn) s.w[p] ??= 0; this.room.setCount(s.w); this.shut(); }}>Desa-ho</button>`;
  }

  // ——— Marcador, full, sala
  stand() { const G = this.room.G; return [...G.order].sort((a, b) => G.totals[b] - G.totals[a]); }
  marcador() {
    const G = this.room.G, last = G.rounds[G.played - 1];
    return html`<ol class="stand">${repeat(this.stand(), p => p, p => html`<li class="${p === this.me ? 'me' : ''}" style="--c:${this.P(p).c}"><i>${G.ranks[p]}</i>${emblem(this.P(p).e)}<b>${this.P(p).n}</b>${last ? html`<em class="${last.pts[p] > 0 ? 'up' : 'dn'}">${sign(last.pts[p])}</em>` : nothing}<strong>${num(G.totals[p])}</strong></li>`)}</ol>
      ${G.played ? html`<div class="paper ch">${chart(this.room, this.embed ? 'emb' : 'ph', .82)}</div>` : html`<p class="hint c">El gràfic surt quan tanqueu la primera ronda.</p>`}`;
  }
  full() { const v = this.room.seat === 'view' && !this.embed; return html`<p class="hint">A cada casella, els punts que porta i les bases fetes de les demanades.${v ? '' : ' Toca una ronda acabada per corregir-la.'}</p><div class="paper sh">${sheet(this.room, { names: this.room.G.order.length < 6, onRow: v ? null : r => { const R = this.room.G.rounds[r]; this.open({ k: 'fix', r, b: { ...R.bids }, w: { ...R.won }, c: { ...R.kp }, t: R.trump }); } })}</div>`; }
  over() {
    const room = this.room, G = room.G, s = this.stand(), w = s.filter(p => G.ranks[p] === 1);
    return html`<div class="msg win">${w.map(p => emblem(this.P(p).e))}<h1>${w.length > 1 ? `Empat: ${w.map(p => this.P(p).n).join(' i ')}` : w[0] === this.me ? 'Has guanyat!' : `Guanya ${this.P(w[0]).n}`}</h1><p>${num(G.totals[w[0]])} punts en ${G.played} rondes</p></div>
      ${this.marcador()}${room.seat === 'view' && !this.embed ? nothing : html`<button class="btn pri xl" @click=${() => room.start(true)}>Revenja</button><button class="btn" @click=${() => room.toLobby()}>Canvia jugadors o regles</button><button class="lnk" @click=${() => room.cut ? room.resume() : room.undo()}>${ico('undo')} ${room.cut ? 'Continua la partida on era' : "Desfés l'última dada"}</button>`}`;
  }
  sala() {
    const room = this.room, G = room.G, ro = room.seat === 'view' && !this.embed;
    return html`<h1>Sala ${room.code}</h1><div class="paper qrp">${qr(room.code)}<p>Escaneja'l amb un altre mòbil per entrar-hi.</p></div>
      <p class="hint c">${room.net.up ? html`<i class="dot ok"></i> Connectat a ${room.net.up} de ${room.net.clients.length} servidors, amb ${room.net.peers.size === 1 ? '1 aparell més' : room.net.peers.size + ' aparells més'}` : html`<i class="dot"></i> Sense connexió: s'apunta en aquest aparell i s'enviarà quan torni`}</p>
      ${navigator.share ? html`<button class="row" @click=${() => navigator.share({ title: 'Potxa', url: joinUrl(room.code) }).catch(() => {})}>${ico('phone')}<span><b>Envia l'enllaç</b><small>Per qui és lluny de la tele</small></span></button>` : nothing}
      ${ro ? nothing : html`<h3>Què es veu a la tele</h3><div class="seg">${[['tauler', 'Tot'], ['grafic', 'Gràfic gran'], ['full', 'Full sencer']].map(([k, t]) => html`<button aria-pressed="${room.view === k}" @click=${() => room.store.set({ tv: k })}>${t}</button>`)}</div>
      ${G && !G.over ? html`<h3>Partida</h3>${G.played ? html`<button class="row" @click=${() => this.ask('Acabar aquí?', `Es donarà per bona la classificació després de ${G.played} rondes.`, 'Acaba la partida', () => { room.finishHere(); this.tab = 'jugar'; })}>${ico('check')}<span><b>Acaba la partida aquí</b><small>Si es fa tard</small></span></button>` : nothing}
      <button class="row dng" @click=${() => this.ask('Tornar a començar?', "S'esborraran els punts d'aquesta partida.", 'Esborra i torna a jugadors', () => { room.toLobby(); this.tab = 'jugar'; })}>${ico('x')}<span><b>Anul·la la partida</b><small>Torna a triar jugadors i regles</small></span></button>` : nothing}`}
      ${room.hist.length ? html`<h3>Partides d'aquesta sala</h3><ul class="hist">${[...room.hist].reverse().slice(0, 12).map(h => html`<li><b>${h.res.filter(r => r.k === 1).map(r => r.n).join(' i ')}</b><span>${h.res.map(r => ({ ...r })).sort((a, b) => b.s - a.s).map(r => `${r.n} ${num(r.s)}`).join(', ')}</span></li>`)}</ul>` : nothing}
      ${this.embed ? nothing : html`<button class="lnk" @click=${this.leave}>Surt de la sala</button>`}`;
  }

  // ——— Fulls que s'obren per sobre
  ask(title, text, yes, fn) { this.open({ k: 'ask', title, text, yes, fn }); }
  overlay() {
    const s = this.sheet;
    return html`${s ? html`<div class="veil ${this.embed ? 'in' : ''}" @click=${e => e.target === e.currentTarget && this.shut()}><div class="over" role="dialog" aria-modal="true"><button class="ib shut" aria-label="Tanca" @click=${this.shut}>${ico('x')}</button>${this['s_' + s.k](s)}</div></div>` : nothing}
      ${this.toast ? html`<div class="toast ${this.toast.kind} ${this.embed ? 'in' : ''}" role="status">${this.toast.t}</div>` : nothing}`;
  }
  s_who() { return this.who(true); }
  s_rules() { return html`<h1>Regles i rondes</h1>${rules(this.room)}<button class="btn pri xl" @click=${this.shut}>Fet</button>`; }
  s_ask(s) { return html`<h1>${s.title}</h1><p>${s.text}</p><button class="btn pri xl" @click=${() => { s.fn(); this.shut(); }}>${s.yes}</button><button class="btn" @click=${this.shut}>No, deixa-ho</button>`; }
  s_edit(s) {
    const room = this.room, p = room.P[s.id]; if (!p || p.x) return nothing;
    return html`<form @submit=${e => { e.preventDefault(); this.shut(); }}><h1 class="eh">${emblem(p.e)}<input aria-label="Nom" maxlength="16" .value=${p.n} @change=${e => e.target.value.trim() && room.editPlayer(s.id, { n: e.target.value.trim().slice(0, 16) })}></h1>
      <div class="ems">${g.EMBLEMS.map(k => html`<button type="button" aria-label="${k}" aria-pressed="${p.e === k}" ?disabled=${room.players.some(q => q.id !== s.id && q.e === k)} @click=${() => room.editPlayer(s.id, { e: k })}>${emblem(k)}</button>`)}</div>
      <div class="cols">${g.COLORS.map((c, i) => html`<button type="button" aria-label="Color ${i + 1}" aria-pressed="${p.c === c}" ?disabled=${room.players.some(q => q.id !== s.id && q.c === c)} style="background:${c}" @click=${() => room.editPlayer(s.id, { c })}></button>`)}</div>
      ${room.dealer0 === s.id ? nothing : html`<button type="button" class="row" @click=${() => { room.store.set({ dealer0: s.id }); this.shut(); }}>${ico('cards')}<span><b>Reparteix primer</b></span></button>`}
      <button type="button" class="row dng" @click=${() => { room.editPlayer(s.id, { x: 1 }); if (room.seat === s.id) room.setSeat(null); this.shut(); }}>${ico('x')}<span><b>Treu ${p.n} de la partida</b></span></button><button class="btn pri xl">Fet</button></form>`;
  }
  s_fix(s) {
    const G = this.room.G; if (!G || s.r >= G.played) return nothing; const R = G.rounds[s.r], o = G.order, err = g.checkRound(G.cfg, R.cards, o.map(p => s.b[p]), o.map(p => s.w[p]));
    const cell = (k, p) => html`<div class="nud"><button aria-label="Menys" ?disabled=${!s[k][p]} @click=${() => { s[k][p]--; this.redraw(); }}>${ico('minus')}</button><output>${s[k][p]}</output><button aria-label="Més" ?disabled=${s[k][p] >= R.cards} @click=${() => { s[k][p]++; this.redraw(); }}>${ico('plus')}</button></div>`;
    return html`<h1>Ronda ${s.r + 1}, ${R.cards === 1 ? '1 carta' : R.cards + ' cartes'}</h1><div class="fix ${G.cfg.cp === 'no' ? '' : 'k'}"><span></span><b>Demana</b><b>Fa</b>${G.cfg.cp === 'no' ? nothing : html`<b>Cartes</b>`}${o.map(p => html`<span class="fp">${emblem(this.P(p).e)}<span>${this.P(p).n}</span></span>${cell('b', p)}${cell('w', p)}${G.cfg.cp === 'no' ? nothing : html`<input type="number" inputmode="numeric" min="0" aria-label="Punts de cartes de ${this.P(p).n}" ?disabled=${!g.wantsPoints(G.cfg, s.b[p], s.w[p])} .value=${String(g.wantsPoints(G.cfg, s.b[p], s.w[p]) ? s.c[p] ?? 0 : 0)} @change=${e => { s.c[p] = Math.max(0, Math.min(g.maxPoints(G.cfg, s.w[p] * o.length), Math.round(+e.target.value) || 0)); this.redraw(); }}>`}`)}</div>
      ${G.cfg.trump ? html`<div class="trump"><span>Trumfo</span>${Object.entries(g.SUITS).map(([k, t]) => html`<button aria-label="${t}" aria-pressed="${s.t === k}" @click=${() => { s.t = s.t === k ? null : k; this.redraw(); }}>${emblem(k)}</button>`)}</div>` : nothing}
      ${err ? html`<p class="left bad">${err}</p>` : nothing}<button class="btn pri xl" ?disabled=${!!err} @click=${() => { this.room.fixRound(s.r, s.b, s.w, s.c, s.t); this.shut(); }}>Desa la correcció</button>`;
  }
}

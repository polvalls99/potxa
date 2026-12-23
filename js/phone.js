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
  P(p) { return this.room.P[p] || { n: '?', c: '#555', e: 'oros' }; }

  sync() { // s'ha tancat una ronda des de qualsevol aparell
    const G = this.room.G; if (G?.id !== this.gid) { this.gid = G?.id; this.lastPlayed = G?.played ?? 0; this.pick = null; if (G) this.tab = 'jugar'; return; }
    if (!G) return;
    if (G.played > this.lastPlayed) {
      const R = G.rounds[G.played - 1]; this.pick = null;
      if (this.me && R.pts[this.me] !== undefined && !this.embed) { const v = R.pts[this.me], hit = R.bids[this.me] === (R.won[this.me] ?? 0); buzz(hit ? [30, 40, 90] : 160); setTimeout(() => this.say(html`<b>${sign(v)}</b> ${hit ? 'Clavada!' : `N'has fet ${R.won[this.me] ?? 0} i en volies ${R.bids[this.me]}`}`, 'res ' + (hit ? 'hit' : 'miss'))); }
    }
    if (G.round && G.round.r !== this.rr) { this.rr = G.round.r; this.pick = null; }
    this.lastPlayed = G.played;
  }

  render() {
    this.sync(); const room = this.room, G = room.G;
    if (!this.embed && !room.exists) return this.waiting();
    if (!this.embed && !this.seatOk()) return html`${this.who()}${this.overlay()}`;
    const tabs = [['jugar', 'Jugar', 'play'], ['marcador', 'Marcador', 'chart'], ['full', 'Full', 'sheet'], ['sala', 'Sala', 'room']];
    const body = this.tab === 'sala' ? this.sala() : !G ? this.lobby() : this.tab === 'marcador' ? this.marcador() : this.tab === 'full' ? this.full() : G.over ? this.over() : this.jugar();
    return html`<div class="ph ${this.embed ? 'embed' : ''}">
      <header>${this.embed ? html`<b class="hc">Anotar</b>` : html`<button class="seat" @click=${() => this.open({ k: 'who' })}>${this.me ? emblem(this.P(this.me).e) : ico(this.all ? 'all' : 'eye')}<span>${this.me ? this.P(this.me).n : this.all ? 'Apunto per tothom' : 'Només miro'}</span></button><span class="hc code">${room.code}</span>${this.link()}`}</header>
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
    const body = html`<h1>Qui ets?</h1>
      ${room.players.length ? html`<div class="picks">${room.players.map(p => html`<button class="pick ${room.seat === p.id ? 'sel' : ''}" style="--c:${p.c}" @click=${() => take(p.id)}>${emblem(p.e)}<b>${p.n}</b>${room.hasPhone(p.id) && room.seat !== p.id ? html`<small>${ico('phone')} ja té mòbil</small>` : nothing}</button>`)}</div>` : nothing}
      <form class="add" @submit=${add}><label for="nn">${room.players.length ? 'No hi surts? Afegeix-te' : 'Escriu el teu nom'}</label><div><input id="nn" name="n" maxlength="16" autocomplete="off" autocapitalize="words" placeholder="Nom" ?disabled=${!!room.G && !room.G.over}><button class="btn pri" ?disabled=${!!room.G && !room.G.over}>Entra</button></div>${room.G && !room.G.over ? html`<small>La partida ja ha començat. T'hi podràs afegir a la pròxima.</small>` : nothing}</form>
      <button class="row" @click=${() => take('all')}>${ico('all')}<span><b>Apunto per tothom</b><small>Aquest mòbil és l'anotador de la partida</small></span></button>
      <button class="row" @click=${() => take('view')}>${ico('eye')}<span><b>Només vull mirar</b><small>Marcador i gràfic, sense apuntar res</small></span></button>`;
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

  // ——— Ronda en curs
  jugar() {
    const room = this.room, G = room.G, R = G.round, me = this.me, seated = me && G.order.includes(me);
    const canAll = this.all, bal = balance(R);
    const target = this.pick ?? (canAll ? (R.phase === 'bid' ? R.next : null) : seated ? me : null);
    return html`<div class="rh"><div class="rc" aria-label="${R.cards} cartes"><b>${R.cards}</b><span>${R.cards === 1 ? 'carta' : 'cartes'}</span></div><div><h2>Ronda ${R.r + 1}<small> de ${G.rounds.length}</small></h2><p><b>${bal.a}</b> ${bal.b}</p><p>Reparteix ${this.P(R.dealer).n}</p></div></div>
      ${G.cfg.trump && (seated || canAll) ? html`<div class="trump ${R.needTrump ? 'need' : ''}"><span>Trumfo</span>${Object.entries(g.SUITS).map(([k, t]) => html`<button aria-label="${t}" aria-pressed="${R.trump === k}" @click=${() => room.trump(k)}>${emblem(k)}</button>`)}</div>` : nothing}
      ${R.phase === 'bid' ? this.bidding(R, target, canAll, seated) : this.playing(R, target, canAll, seated)}`;
  }
  pad(R, pid) {
    const no = g.forbidden(R, pid), cur = R.bids[pid];
    return html`<div class="pad" style="--k:${R.cards > 8 ? 4 : 3}">${Array.from({ length: R.cards + 1 }, (_, v) => html`<button class="${v === no ? 'no' : ''} ${v === cur ? 'cur' : ''}" aria-label="${v === no ? v + ', no es pot' : v}" @click=${() => { if (this.fail(this.room.bid(pid, v))) return; buzz(15); this.pick = null; this.redraw(); }}>${v}</button>`)}</div>${no !== null ? html`<p class="hint c">El ${no} no es pot: la suma quadraria.</p>` : nothing}`;
  }
  bidding(R, t, canAll, seated) {
    const P = this.P(t), mine = t === this.me, turn = R.next === t, lone = !canAll && !seated;
    const wait = !lone && !canAll && mine && !turn && R.bids[t] === null;
    let top;
    if (lone) top = html`<div class="msg"><h1>Demana ${this.P(R.next).n}</h1></div>`;
    else if (wait) top = html`<div class="msg">${emblem(this.P(R.next).e)}<h1>Demana ${this.P(R.next).n}</h1><p>${R.turn.indexOf(t) - R.turn.indexOf(R.next) === 1 ? 'Després et toca a tu.' : `Falten ${R.turn.indexOf(t) - R.turn.indexOf(R.next)} torns perquè et toqui.`}</p></div>`;
    else if (mine && !turn && !this.pick) top = html`<div class="msg"><p>Has demanat</p><span class="huge">${R.bids[t]}</span><h1>${R.next ? `Ara demana ${this.P(R.next).n}` : ''}</h1><button class="btn sm" @click=${() => { this.pick = t; this.redraw(); }}>Canvia-ho</button></div>`;
    else top = html`<div class="ask">${emblem(P.e)}<h1>${mine ? (R.clash ? 'Ha quadrat: torna a demanar' : 'Quantes en fas?') : `Quantes en fa ${P.n}?`}</h1></div>${this.pad(R, t)}`;
    return html`${top}<ul class="mini">${R.turn.map(p => html`<li class="${p === R.next ? 'turn' : ''} ${p === t ? 'sel' : ''}"><button ?disabled=${lone || !(p === R.next || R.bids[p] !== null)} @click=${() => { this.pick = p === t && this.pick ? null : p; this.redraw(); }}>${emblem(this.P(p).e)}<span>${this.P(p).n}</span><b>${R.bids[p] ?? (p === R.next ? '…' : '')}</b></button></li>`)}</ul>
      ${R.nb && !lone ? html`<button class="lnk" @click=${() => { room_unbid(this); }}>${ico('undo')} Esborra l'última demanada</button>` : nothing}`;
  }
  setWon(p, v) { if (!this.fail(this.room.won(p, v))) buzz(12); }
  cam(p) { const G = this.room.G, R = G.round; openCamera({ players: G.order.length, cards: R.cards, name: p === this.me ? '' : this.P(p).n, max: R.cards - R.sumW + (R.won[p] ?? 0), done: v => this.setWon(p, v) }); }
  playing(R, t, canAll, seated) {
    const lone = !canAll && !seated, left = R.cards - R.sumW;
    const row = p => { const P = this.P(p), w = R.won[p] ?? 0; return html`<li style="--c:${P.c}" class="${w === R.bids[p] ? 'eq' : w > R.bids[p] ? 'gt' : ''}">${emblem(P.e)}<div><b>${P.n}</b><small>${w} de ${R.bids[p]}</small></div>${lone ? coins(R.bids[p], w) : html`<button class="ib" aria-label="Treu una base a ${P.n}" ?disabled=${!w} @click=${() => this.setWon(p, w - 1)}>${ico('minus')}</button><output>${w}</output><button class="ib add1" aria-label="Una base per a ${P.n}" @click=${() => this.setWon(p, w + 1)}>${ico('plus')}</button><button class="ib cam" aria-label="Compta les cartes de ${P.n} amb la càmera" @click=${() => this.cam(p)}>${ico('cam')}</button>`}</li>`; };
    let top = nothing;
    if (seated && !canAll) {
      const p = this.me, w = R.won[p] ?? 0, b = R.bids[p];
      top = html`<div class="mine"><div class="mb">${coins(b, w)}<p>${w === b ? (b ? "Ja les tens. Ni una més!" : 'No en vols cap. Aguanta!') : w < b ? `Te'n ${b - w === 1 ? 'falta 1' : 'falten ' + (b - w)}` : `Te'n ${w - b === 1 ? 'sobra 1' : 'sobren ' + (w - b)}`}</p></div>
        <div class="tap"><button class="ib" aria-label="Treu-ne una" ?disabled=${!w} @click=${() => this.setWon(p, w - 1)}>${ico('minus')}</button><button class="plus1" @click=${() => this.setWon(p, w + 1)}><b>${w}</b><span>He fet una base</span></button><button class="ib cam" aria-label="Compta-les amb la càmera" @click=${() => this.cam(p)}>${ico('cam')}<small>Compta</small></button></div></div>`;
    }
    const others = seated && !canAll ? R.turn.filter(p => p !== this.me) : R.turn;
    return html`${top}${R.canClose ? (lone ? nothing : html`<button class="btn pri xl go" @click=${() => this.room.close()}>${ico('check')} Quadra. Tanca la ronda</button>`) : html`<p class="left ${left < 0 ? 'bad' : ''}">${left > 0 ? html`${left === 1 ? 'Queda' : 'Queden'} <b>${bases(left)}</b> per apuntar` : left < 0 ? html`Hi ha <b>${bases(-left)}</b> de més` : R.needTrump ? 'Falta dir quin trumfo hi ha hagut' : ''}</p>`}
      <ul class="wl">${others.map(row)}</ul>
      ${lone ? nothing : html`<button class="lnk" @click=${() => this.open({ k: 'rebid' })}>${ico('undo')} Corregeix el que s'ha demanat</button>`}`;
  }

  // ——— Marcador, full, sala
  stand() { const G = this.room.G; return [...G.order].sort((a, b) => G.totals[b] - G.totals[a]); }
  marcador() {
    const G = this.room.G, last = G.rounds[G.played - 1];
    return html`<ol class="stand">${repeat(this.stand(), p => p, p => html`<li class="${p === this.me ? 'me' : ''}" style="--c:${this.P(p).c}"><i>${G.ranks[p]}</i>${emblem(this.P(p).e)}<b>${this.P(p).n}</b>${last ? html`<em class="${last.pts[p] > 0 ? 'up' : 'dn'}">${sign(last.pts[p])}</em>` : nothing}<strong>${num(G.totals[p])}</strong></li>`)}</ol>
      ${G.played ? html`<div class="paper ch">${chart(this.room, this.embed ? 'emb' : 'ph', .82)}</div>` : html`<p class="hint c">El gràfic surt quan tanqueu la primera ronda.</p>`}`;
  }
  full() { const v = this.room.seat === 'view' && !this.embed; return html`<p class="hint">A cada casella, els punts que porta i les bases fetes de les demanades.${v ? '' : ' Toca una ronda acabada per corregir-la.'}</p><div class="paper sh">${sheet(this.room, { names: this.room.G.order.length < 6, onRow: v ? null : r => { const R = this.room.G.rounds[r]; this.open({ k: 'fix', r, b: { ...R.bids }, w: Object.fromEntries(this.room.G.order.map(p => [p, R.won[p] ?? 0])), t: R.trump }); } })}</div>`; }
  over() {
    const room = this.room, G = room.G, s = this.stand(), w = s.filter(p => G.ranks[p] === 1);
    return html`<div class="msg win">${w.map(p => emblem(this.P(p).e))}<h1>${w.length > 1 ? `Empat: ${w.map(p => this.P(p).n).join(' i ')}` : w[0] === this.me ? 'Has guanyat!' : `Guanya ${this.P(w[0]).n}`}</h1><p>${num(G.totals[w[0]])} punts en ${G.played} rondes</p></div>
      ${this.marcador()}${room.seat === 'view' && !this.embed ? nothing : html`<button class="btn pri xl" @click=${() => room.start(true)}>Revenja</button><button class="btn" @click=${() => room.toLobby()}>Canvia jugadors o regles</button><button class="lnk" @click=${() => room.cut ? room.resume() : room.reopen()}>${ico('undo')} ${room.cut ? 'Continua la partida on era' : "Reobre l'última ronda"}</button>`}`;
  }
  sala() {
    const room = this.room, G = room.G, ro = room.seat === 'view' && !this.embed;
    return html`<h1>Sala ${room.code}</h1><div class="paper qrp">${qr(room.code)}<p>Escaneja'l amb un altre mòbil per entrar-hi.</p></div>
      ${navigator.share ? html`<button class="row" @click=${() => navigator.share({ title: 'Potxa', url: joinUrl(room.code) }).catch(() => {})}>${ico('phone')}<span><b>Envia l'enllaç</b><small>Per qui és lluny de la tele</small></span></button>` : nothing}
      ${ro ? nothing : html`<h3>Què es veu a la tele</h3><div class="seg">${[['tauler', 'Tot'], ['grafic', 'Gràfic gran'], ['full', 'Full sencer']].map(([k, t]) => html`<button aria-pressed="${room.view === k}" @click=${() => room.store.set({ tv: k })}>${t}</button>`)}</div>
      ${G && !G.over ? html`<h3>Partida</h3>${G.played ? html`<button class="row" @click=${() => this.ask("Reobrir l'última ronda?", `La ronda ${G.played} tornarà a estar en joc i podràs corregir les bases.`, 'Reobre-la', () => { room.reopen(); this.tab = 'jugar'; })}>${ico('undo')}<span><b>Reobre l'última ronda</b></span></button><button class="row" @click=${() => this.ask('Acabar aquí?', `Es donarà per bona la classificació després de ${G.played} rondes.`, 'Acaba la partida', () => { room.finishHere(); this.tab = 'jugar'; })}>${ico('check')}<span><b>Acaba la partida aquí</b><small>Si es fa tard</small></span></button>` : nothing}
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
      <div class="ems">${g.EMBLEMS.map(k => html`<button type="button" aria-label="${k}" aria-pressed="${p.e === k}" @click=${() => room.editPlayer(s.id, { e: k })}>${emblem(k)}</button>`)}</div>
      <div class="cols">${g.COLORS.map((c, i) => html`<button type="button" aria-label="Color ${i + 1}" aria-pressed="${p.c === c}" style="background:${c}" @click=${() => room.editPlayer(s.id, { c })}></button>`)}</div>
      ${room.dealer0 === s.id ? nothing : html`<button type="button" class="row" @click=${() => { room.store.set({ dealer0: s.id }); this.shut(); }}>${ico('cards')}<span><b>Reparteix primer</b></span></button>`}
      <button type="button" class="row dng" @click=${() => { room.editPlayer(s.id, { x: 1 }); if (room.seat === s.id) room.setSeat(null); this.shut(); }}>${ico('x')}<span><b>Treu ${p.n} de la partida</b></span></button><button class="btn pri xl">Fet</button></form>`;
  }
  s_rebid() { // corregir demanades sense perdre les bases ja apuntades
    const R = this.room.G?.round; if (!R) return nothing;
    return html`<h1>Què s'ha demanat</h1><p class="hint">${R.hook ? `La suma no pot donar ${R.cards}. ` : ''}Ara suma ${R.sumB}.</p><ul class="wl">${R.turn.map(p => { const no = g.forbidden(R, p), b = R.bids[p] ?? 0, nx = d => { let v = b + d; if (v === no) v += d; return v; }, go = d => { const v = nx(d); if (v >= 0 && v <= R.cards) this.fail(this.room.bid(p, v)); }; return html`<li style="--c:${this.P(p).c}">${emblem(this.P(p).e)}<div><b>${this.P(p).n}</b></div><button class="ib" aria-label="Menys" ?disabled=${nx(-1) < 0} @click=${() => go(-1)}>${ico('minus')}</button><output>${b}</output><button class="ib" aria-label="Més" ?disabled=${nx(1) > R.cards} @click=${() => go(1)}>${ico('plus')}</button></li>`; })}</ul><button class="btn pri xl" @click=${this.shut}>Fet</button>`;
  }
  s_fix(s) {
    const G = this.room.G; if (!G || s.r >= G.played) return nothing; const R = G.rounds[s.r], o = G.order, err = g.checkRound(G.cfg, R.cards, o.map(p => s.b[p]), o.map(p => s.w[p]));
    const cell = (k, p) => html`<div class="nud"><button aria-label="Menys" ?disabled=${!s[k][p]} @click=${() => { s[k][p]--; this.redraw(); }}>${ico('minus')}</button><output>${s[k][p]}</output><button aria-label="Més" ?disabled=${s[k][p] >= R.cards} @click=${() => { s[k][p]++; this.redraw(); }}>${ico('plus')}</button></div>`;
    return html`<h1>Ronda ${s.r + 1}, ${R.cards === 1 ? '1 carta' : R.cards + ' cartes'}</h1><div class="fix"><span></span><b>Demanades</b><b>Fetes</b>${o.map(p => html`<span class="fp">${emblem(this.P(p).e)}${this.P(p).n}</span>${cell('b', p)}${cell('w', p)}`)}</div>
      ${G.cfg.trump ? html`<div class="trump"><span>Trumfo</span>${Object.entries(g.SUITS).map(([k, t]) => html`<button aria-label="${t}" aria-pressed="${s.t === k}" @click=${() => { s.t = s.t === k ? null : k; this.redraw(); }}>${emblem(k)}</button>`)}</div>` : nothing}
      ${err ? html`<p class="left bad">${err}</p>` : nothing}<button class="btn pri xl" ?disabled=${!!err} @click=${() => { this.room.fixRound(s.r, s.b, s.w, s.t); this.shut(); }}>Desa la correcció</button>`;
  }
}
function room_unbid(ph) { ph.room.unbid(); ph.pick = null; ph.redraw(); }

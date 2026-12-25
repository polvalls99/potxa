// Una sala oberta en aquest dispositiu: estat + connexió + accions.
import { t as _t } from './idioma.js';
import { Store } from './store.js';
import { Net, mem, load, save } from './net.js';
import * as g from './game.js';
import { foto, rep } from './fotos.js';
import { coneguda } from './cares.js';
import { una } from './baralles.js';
import { clau } from './historial.js';

export const uid = (n = 6) => [...crypto.getRandomValues(new Uint8Array(n))].map(v => 'abcdefghijkmnpqrstuvwxyz23456789'[v % 32]).join('');
export let dev = mem.get('dev', null); if (!dev) mem.set('dev', (dev = uid(8)));
// Cada pestanya compta com un dispositiu: tele i mòbil poden conviure al mateix navegador.
const tab = dev + uid(3);

export class Room {
  constructor(code, role) {
    this.code = code; this.role = role;
    this.store = new Store(tab); load(code, this.store);
    this.seat = role === 'tv' ? null : mem.get('seat.' + code, null);
    this.net = new Net(code, this.store, { id: tab, info: () => ({ role, seat: this.seat, d: dev }) });
    this.born = Date.now();
    this.net.onFoto = o => rep(o, m => this.net.send(m), () => { this.compute(); this.store.emit(); });
    this.compute(); this.store.sub(() => this.compute());
  }
  get exists() { return !!this.store.get('cfg'); }
  compute() {
    const s = this.store;
    this.cfg = { ...g.DEFAULT_CFG, ...g.upgrade(s.get('cfg')) };
    // Les regles queden desades a cada aparell, també si les ha canviat un altre: la pròxima sala surt igual.
    if (s.get('cfg')) { const j = JSON.stringify(this.cfg); if (j !== this.saved) { this.saved = j; mem.set('regles4', this.cfg); } }
    this.P = {};
    for (const k of s.keys('p:')) { const v = s.get(k); if (v) this.P[k.slice(2)] = { id: k.slice(2), ...v }; }
    this.players = Object.values(this.P).filter(p => !p.x).sort((a, b) => a.o - b.o || (a.id < b.id ? -1 : 1));
    // Dos que entren alhora poden sortir amb el mateix dibuix o color: el segon agafa el primer que quedi lliure.
    for (const [k, l] of [['c', g.COLORS], ['e', g.EMBLEMS]]) { const used = new Set(); for (const p of this.players) { if (used.has(p[k]) || !l.includes(p[k])) p[k] = l.find(v => !used.has(v) && !this.players.some(q => q[k] === v)) ?? p[k]; used.add(p[k]); } }
    // L'estil és de tota la sala, i cada aparell recorda l'últim per a la pròxima
    const e = s.get('estil'); this.estil = g.ESTILS[e] ? e : mem.get('estil', 'blocs'); if (g.ESTILS[e] && mem.get('estil', null) !== e) mem.set('estil', e);
    for (const p of this.players) { p.c0 = p.c; p.c = g.ESTILS[this.estil][1][g.COLORS.indexOf(p.c)] ?? p.c; }
    const manca = []; for (const p of Object.values(this.P)) if (p.f && !(p.img = foto(p.f))) manca.push(p.f); this.demana(manca);
    this.baralla = s.get('baralla') || { t: 1, n: 'Fournier' }; const u = s.get('baralla')?.t; if (u && u !== this.bu) { this.bu = u; mem.set('baralla.ult', u); }
    this.G = g.deriveGame(s.get('game'), s.get);
    this.view = s.get('tv') || 'tauler';
    const d = s.get('dealer0'); this.dealer0 = this.players.some(p => p.id === d) ? d : this.players[0]?.id;
    if (this.G?.over && this.G.played) this.record();
    this.hist = s.keys('hist:').map(k => ({ id: k.slice(5), ...s.get(k) })).filter(h => h.res && (h.id !== this.G?.id || this.G.over)).sort((a, b) => a.t - b.t);
    this.wins = {}; for (const h of this.hist) for (const r of h.res) if (r.k === 1) this.wins[r.p] = (this.wins[r.p] || 0) + 1;
  }
  // Les cares que encara no té aquest aparell es demanen als altres, i s'insisteix fins que arriben
  demana(l) { this.manca = l; if (!l.length || this.fq) return; const go = () => { if (!this.manca.length || this.net.dead) { this.fq = null; return; } this.net.send({ k: 'fq', l: this.manca }); this.fq = setTimeout(go, 1700); }; this.fq = setTimeout(go, 400); }
  record() {
    const G = this.G, k = 'hist:' + G.id, old = this.store.get(k);
    const res = G.order.map(p => ({ p, n: this.P[p]?.n || '?', s: G.totals[p], k: G.ranks[p] }));
    if (JSON.stringify(old?.res) !== JSON.stringify(res)) queueMicrotask(() => this.store.set({ [k]: { t: old?.t || this.store.get('game').t || 0, r: G.played, res } }));
  }
  cares() { return Object.fromEntries(this.players.map(p => [clau(p.n), p])); } // qui és avui a la sala, per posar cara als noms de l'historial
  setSeat(v) { this.seat = v; mem.set('seat.' + this.code, v); this.net.hello(true); }
  phones() { return [...this.net.peers.values()].filter(p => p.role === 'mob'); }
  hasScribe() { return this.phones().some(p => p.seat === 'all'); }
  hasPhone(pid) { return this.seat === pid || this.phones().some(p => p.seat === pid); }

  create() { const b = una(mem.get('baralla.ult', 1)); this.store.seed({ ...(b ? { baralla: { t: b.t, n: b.n } } : {}), estil: this.estil, cfg: { ...g.DEFAULT_CFG, ...g.upgrade(mem.get('regles4', null)) } }); }
  setBaralla(t, n) { this.store.set({ baralla: { t: t || 1, n: t ? n : 'Fournier' } }); }
  setCfg(o) { this.store.set({ cfg: { ...this.cfg, ...o } }); }
  // Dos amb el mateix nom es barrejarien a l'historial, i gairebé sempre és algú que ja hi era i s'ha tornat a apuntar
  homonim(name, id) { const c = clau(name || ''); return c ? this.players.find(p => p.id !== id && clau(p.n) === c) : null; }
  addPlayer(name) {
    if (this.homonim(name)) return null;
    if (this.players.length >= g.MAX_PLAYERS) return null;
    const n = String(name || '').trim().slice(0, 16); if (!n) return null;
    const id = uid(5), o = Math.max(0, ...this.players.map(p => p.o)) + 1, sap = !!coneguda(n);
    this.store.set({ ['p:' + id]: { n, ...this.vestit(n), ...(sap ? {} : { a: 1 }), o } }); // a: cara provisional, per si algun altre aparell el coneix d'altres dies
    if (!sap) setTimeout(() => { const p = this.P[id]; if (p?.a && !this.net.dead) this.editPlayer(id, { a: null }); }, 4000);
    return id;
  }
  raw(id) { const { id: _, c0, img, ...p } = this.P[id]; return { ...p, c: c0 ?? p.c }; } // tal com es desa, amb el color de base
  editPlayer(id, o) { this.store.set({ ['p:' + id]: { ...this.raw(id), ...o } }); }
// La cara i el color de sempre d'aquest nom, si estan lliures; si no, un personatge a l'atzar i el primer color que quedi
  vestit(n, id) {
    const altres = this.players.filter(p => p.id !== id), v = coneguda(n) ?? {}, C = g.COLORS.filter(c => !altres.some(p => p.c0 === c)), E = g.EMBLEMS.filter(e => !altres.some(p => p.e === e));
    return { c: C.includes(v.c) ? v.c : C[0] ?? g.COLORS[0], e: E.includes(v.e) ? v.e : E[Math.floor(Math.random() * E.length)], f: v.f ?? null };
  }
  recorda(id) { const p = this.P[id]; if (p?.a) this.editPlayer(id, { a: null }); }
  move(id, d) {
    const l = this.players.map(p => p.id), i = l.indexOf(id), j = (i + d + l.length) % l.length;
    l.splice(i, 1); l.splice(j, 0, id);
    const o = {}; l.forEach((p, k) => { o['p:' + p] = { ...this.raw(p), o: k + 1 }; }); this.store.set(o);
  }
  start(again) {
    const order = this.players.map(p => p.id); if (order.length < 2) return;
    let d = Math.max(0, order.indexOf(this.dealer0));
    if (again) { const prev = this.store.get('game'); d = (order.indexOf(prev.order[prev.dealer]) + 1) % order.length; }
    this.store.set({ dealer0: order[d], tv: 'tauler', game: { id: uid(6), t: Date.now(), order, dealer: d, seq: g.buildRounds(this.cfg, order.length), cfg: this.cfg } });
  }
  // A mitja partida: les rondes jugades i la d'ara es queden, i les que falten es tornen a repartir
  canviaRondes(N) {
    const G = this.G, s = this.store.get('game'); if (!G || G.over) return; const c = G.current + 1, m = g.maxCards(G.cfg, G.order.length);
    this.store.set({ game: { ...s, seq: g.reparteix(G.seq.slice(0, c), Math.max(c, Math.min(60, N)), m, G.cfg.shape) }, ['end:' + G.id]: null });
  }
  // Fins a quantes cartes es puja, també a mitja partida
  canviaMax(M) {
    const G = this.G, s = this.store.get('game'); if (!G || G.over) return; M = Math.max(1, Math.min(this.topMax(), M));
    this.store.set({ game: { ...s, seq: g.rampa(G.seq.slice(0, G.current + 1), M, G.cfg.shape), cfg: { ...G.cfg, max: M } }, ['end:' + G.id]: null });
  }
  topMax() { return Math.floor(this.G.cfg.deck / this.G.order.length); }
  // El comandament de la tele: el porta el primer mòbil que entra, i se'l poden passar
  get mana() { return this.store.get('mana') ?? null; }
  get mano() { return this.mana === dev; }
  agafa() { this.store.set({ mana: dev }); }
  quiMana() { const p = this.phones().find(q => q.d === this.mana); return p ? this.P[p.seat]?.n ?? 'un altre mòbil' : null; }
  tele() { return [...this.net.peers.values()].find(p => p.role === 'tv'); }
  ordre(o) { this.net.send({ k: 'r', o, n: uid(8) }); }
  toLobby() { this.store.set({ game: null }); }
  finishHere() { const G = this.G; if (G && G.played) this.store.set({ ['end:' + G.id]: G.played }); }
  resume() { this.store.set({ ['end:' + this.G.id]: null }); }
  get cut() { const e = this.store.get('end:' + this.G?.id); return Number.isInteger(e) && e < this.store.get('game').seq.length; }

  // ——— Ronda en curs. Cada acció torna un text si no es pot fer.
  key(k, p) { return `${k}:${this.G.id}:${this.G.round.r}${p ? ':' + p : ''}`; }
  bid(pid, v) {
    const R = this.G?.round; if (!R) return '';
    if (v !== null && v === g.forbidden(R, pid)) return _t`No pot ser ${v}: quadraria la ronda`;
    this.store.set({ [this.key('b', pid)]: v }); return '';
  }
  finish() { if (this.G?.round?.phase === 'play') this.store.set({ [this.key('f')]: true }); }
  won(pid, v) {
    const R = this.G?.round; if (!R || !R.allBid) return '';
    if (v !== null && v === R.won[pid] && pid !== R.inferred) return ''; // el mateix d'abans: no es perd cap recompte
    const others = R.turn.reduce((s, p) => s + (p === pid || p === R.inferred ? 0 : R.won[p] ?? 0), 0);
    if (v !== null && (v < 0 || v > R.cards - others)) return R.cards - others <= 0 ? _t`Ja hi ha les ${R.cards} bases repartides` : _t`Com a molt en poden ser ${R.cards - others}`;
    const o = { [this.key('w', pid)]: v }; // si canvien les bases, els punts de cartes que en depenien s'han de tornar a dir
    for (const p of R.turn) if (p === pid || R.won[p] === null || p === R.inferred) o[this.key('k', p)] = null;
    this.store.set(o); return '';
  }
  // Correcció lliure quan no quadra: aquí sí que es deixa passar de la suma mentre s'arregla.
  setCount(won) { const o = { [this.key('f')]: true }; for (const p of this.G.order) { o[this.key('w', p)] = won[p]; if (won[p] !== this.G.round.won[p]) o[this.key('k', p)] = null; } this.store.set(o); }
  // ids: quines cartes ha vist la càmera ({ t: baralla, l: [posicions] }), per avisar si dos compten la mateixa.
  points(pid, v, ids = null) {
    const G = this.G, R = G?.round; if (!R) return '';
    const mx = g.maxPoints(G.cfg, R.won[pid] * G.order.length), all = g.maxPoints(G.cfg, 20), rest = all - G.order.reduce((s, p) => s + (p === pid ? 0 : R.kp[p] ?? 0), 0);
    if (v > Math.min(mx, rest)) return v > mx ? _t`Amb ${R.won[pid] * G.order.length} cartes, com a molt són ${mx} punts` : _t`Entre tots passaríeu dels ${all} punts de la baralla`;
    this.store.set({ [this.key('k', pid)]: v, [this.key('i', pid)]: ids }); return '';
  }
  taken(pid) { const m = new Map(), G = this.G; for (const p of G.order) { const s = p !== pid && G.round.kp[p] !== null && this.store.get(this.key('i', p)); if (s?.l) for (const i of s.l) m.set(s.t + ':' + i, this.P[p]?.n || '?'); } return m; }
  trump(t) { if (this.G?.round) this.store.set({ [this.key('t')]: t }); }
  // L'última dada entrada, sigui des de l'aparell que sigui.
  last(val = () => true) {
    const G = this.G; if (!G) return null; let best = null;
    for (const [k, e] of this.store.m) { const m = /^(b|w|k|f|t):([^:]+):(\d+)(?::(.+))?$/.exec(k); if (m && m[2] === G.id && e[0] !== null && e[0] !== false && +m[3] < G.rounds.length && val(m[1], m[4], +m[3]) && (!best || e[1] > best.t || (e[1] === best.t && +m[3] > best.r))) best = { k, t: e[1], v: e[0], kind: m[1], r: +m[3], p: m[4] }; }
    if (!best) return null; const n = this.P[best.p]?.n;
    best.text = { b: _t`${n} demana ${best.v}`, w: _t`${n} n'ha fet ${best.v}`, k: _t`${n}, ${best.v} punts de cartes`, f: 'ronda jugada', t: 'el trumfo' }[best.kind]; return best;
  }
  // El que pot desfer un mòbil: només el que ha apuntat ell. Primer, l'última dada de totes si és seva; si no, la seva d'aquesta fase de la ronda.
  meva(meu) {
    const R = this.G?.round, l = this.last(); if (!l || !l.p || meu(l.p)) return l; if (!R) return null;
    return this.last((k, p, r) => p && r === R.r && meu(p) && (R.phase === 'count' ? k === 'w' || k === 'k' : k === 'b'));
  }
  undo(l = this.last()) { if (l) this.store.set({ [l.k]: null, [`end:${this.G.id}`]: null }); }
  fixRound(r, bids, won, kp, trump) {
    const G = this.G, o = { [`f:${G.id}:${r}`]: true }; if (G.cfg.trump) o[`t:${G.id}:${r}`] = trump;
    for (const p of G.order) { o[`b:${G.id}:${r}:${p}`] = bids[p]; o[`w:${G.id}:${r}:${p}`] = won[p]; o[`k:${G.id}:${r}:${p}`] = g.wantsPoints(G.cfg, bids[p], won[p]) ? kp[p] ?? 0 : null; }
    this.store.set(o);
  }
  leave() { this.net.close(); }
}
export { mem, save };

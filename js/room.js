// Una sala oberta en aquest dispositiu: estat + connexió + accions.
import { Store } from './store.js';
import { Net, mem, load, save } from './net.js';
import * as g from './game.js';

export const uid = (n = 6) => [...crypto.getRandomValues(new Uint8Array(n))].map(v => 'abcdefghijkmnpqrstuvwxyz23456789'[v % 32]).join('');
let dev = mem.get('dev', null); if (!dev) mem.set('dev', (dev = uid(8)));
// Cada pestanya compta com un dispositiu: tele i mòbil poden conviure al mateix navegador.
const tab = dev + uid(3);

export class Room {
  constructor(code, role) {
    this.code = code; this.role = role;
    this.store = new Store(tab); load(code, this.store);
    this.seat = role === 'tv' ? null : mem.get('seat.' + code, null);
    this.net = new Net(code, this.store, { id: tab, info: () => ({ role, seat: this.seat }) });
    this.born = Date.now();
    this.compute(); this.store.sub(() => this.compute());
  }
  get exists() { return !!this.store.get('cfg'); }
  compute() {
    const s = this.store;
    this.cfg = { ...g.DEFAULT_CFG, ...s.get('cfg') };
    this.P = {};
    for (const k of s.keys('p:')) { const v = s.get(k); if (v) this.P[k.slice(2)] = { id: k.slice(2), ...v }; }
    this.players = Object.values(this.P).filter(p => !p.x).sort((a, b) => a.o - b.o || (a.id < b.id ? -1 : 1));
    this.G = g.deriveGame(s.get('game'), s.get);
    this.view = s.get('tv') || 'tauler';
    const d = s.get('dealer0'); this.dealer0 = this.players.some(p => p.id === d) ? d : this.players[0]?.id;
    if (this.G?.over && this.G.played) this.record();
    this.hist = s.keys('hist:').map(k => ({ id: k.slice(5), ...s.get(k) })).filter(h => h.res && (h.id !== this.G?.id || this.G.over)).sort((a, b) => a.t - b.t);
    this.wins = {}; for (const h of this.hist) for (const r of h.res) if (r.k === 1) this.wins[r.p] = (this.wins[r.p] || 0) + 1;
  }
  record() {
    const G = this.G, k = 'hist:' + G.id, old = this.store.get(k);
    const res = G.order.map(p => ({ p, n: this.P[p]?.n || '?', s: G.totals[p], k: G.ranks[p] }));
    if (JSON.stringify(old?.res) !== JSON.stringify(res)) queueMicrotask(() => this.store.set({ [k]: { t: old?.t || this.store.get('game').t || 0, r: G.played, res } }));
  }
  setSeat(v) { this.seat = v; mem.set('seat.' + this.code, v); this.net.hello(true); }
  phones() { return [...this.net.peers.values()].filter(p => p.role === 'mob'); }
  hasPhone(pid) { return this.seat === pid || this.phones().some(p => p.seat === pid); }

  create() { this.store.set({ cfg: { ...g.DEFAULT_CFG, ...mem.get('regles', {}) } }); }
  setCfg(o) { const c = { ...this.cfg, ...o }; mem.set('regles', c); this.store.set({ cfg: c }); }
  addPlayer(name) {
    if (this.players.length >= g.MAX_PLAYERS) return null;
    const n = String(name || '').trim().slice(0, 16); if (!n) return null;
    const free = (l, k) => l.find(v => !this.players.some(p => p[k] === v)) ?? l[this.players.length % l.length];
    const id = uid(5), o = Math.max(0, ...this.players.map(p => p.o)) + 1;
    this.store.set({ ['p:' + id]: { n, c: free(g.COLORS, 'c'), e: free(g.EMBLEMS, 'e'), o } });
    return id;
  }
  editPlayer(id, o) { const { id: _, ...p } = this.P[id]; this.store.set({ ['p:' + id]: { ...p, ...o } }); }
  move(id, d) {
    const l = this.players.map(p => p.id), i = l.indexOf(id), j = (i + d + l.length) % l.length;
    l.splice(i, 1); l.splice(j, 0, id);
    const o = {}; l.forEach((p, k) => { const { id: _, ...v } = this.P[p]; o['p:' + p] = { ...v, o: k + 1 }; }); this.store.set(o);
  }
  start(again) {
    const order = this.players.map(p => p.id); if (order.length < 2) return;
    let d = Math.max(0, order.indexOf(this.dealer0));
    if (again) { const prev = this.store.get('game'); d = (order.indexOf(prev.order[prev.dealer]) + 1) % order.length; }
    this.store.set({ dealer0: order[d], tv: 'tauler', game: { id: uid(6), t: Date.now(), order, dealer: d, seq: g.buildRounds(this.cfg, order.length), cfg: this.cfg } });
  }
  toLobby() { this.store.set({ game: null }); }
  finishHere() { const G = this.G; if (G && G.played) this.store.set({ ['end:' + G.id]: G.played }); }
  resume() { this.store.set({ ['end:' + this.G.id]: null }); }
  get cut() { const e = this.store.get('end:' + this.G?.id); return Number.isInteger(e) && e < this.store.get('game').seq.length; }

  // ——— Ronda en curs. Cada acció torna un text si no es pot fer.
  bid(pid, v) {
    const G = this.G, R = G?.round; if (!R) return '';
    if (v !== null && v === g.forbidden(R, pid)) return `No pot ser ${v}: quadraria la ronda`;
    this.store.set({ [`b:${G.id}:${R.r}:${pid}`]: v }); return '';
  }
  unbid() { const R = this.G?.round; if (!R) return; const l = R.turn.filter(p => R.bids[p] !== null); if (l.length) this.bid(l.at(-1), null); }
  won(pid, v) {
    const G = this.G, R = G?.round; if (!R || !R.allBid) return '';
    v = Math.max(0, v); const cur = R.won[pid] ?? 0;
    if (v > cur && R.sumW - cur + v > R.cards) return R.sumW >= R.cards ? `Ja hi ha les ${R.cards} bases apuntades. Resta'n una a qui en tingui de més.` : R.cards - R.sumW === 1 ? 'Només queda 1 base per apuntar' : `Només queden ${R.cards - R.sumW} bases per apuntar`;
    this.store.set({ [`w:${G.id}:${R.r}:${pid}`]: v }); return '';
  }
  close() { const G = this.G; if (G?.round?.canClose) this.store.set({ [`c:${G.id}:${G.round.r}`]: true }); }
  reopen() { const G = this.G; if (G && G.played > 0) { const r = G.played - 1; this.store.set({ [`c:${G.id}:${r}`]: false, [`end:${G.id}`]: null }); } }
  trump(t) { const G = this.G; if (G?.round) this.store.set({ [`t:${G.id}:${G.round.r}`]: G.round.trump === t ? null : t }); }
  fixRound(r, bids, won, trump) {
    const G = this.G, o = { [`t:${G.id}:${r}`]: trump, [`c:${G.id}:${r}`]: true };
    for (const p of G.order) { o[`b:${G.id}:${r}:${p}`] = bids[p]; o[`w:${G.id}:${r}:${p}`] = won[p]; }
    this.store.set(o);
  }
  leave() { this.net.close(); }
}
export { mem, save };

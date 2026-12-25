import { t as _t } from './idioma.js';
import { GENT } from './personatges.js';
// Motor de la potxa: funcions pures, sense pantalla ni xarxa.
// Tot es dedueix de l'estat compartit; no es desa mai cap punt ja calculat.

// Cada jugador és un color: a la tele la seva carta, i al mòbil tota la pantalla quan li toca. Tots aguanten text fosc al damunt.
export const COLORS = ['#ff8463', '#6cb8ff', '#5fd6a4', '#ffc83d', '#ff9bc8', '#b3a1ff', '#c3e35c', '#ddd8ea'];
// Els estils i, per a cada un, el to de cada color: el que es desa és sempre el de COLORS.
export const ESTILS = {
  blocs: ['Blocs', COLORS, '#16131d'],
  tinta: ['Tinta', ['#e63b25', '#2b6cd4', '#1f8a5b', '#a86f00', '#c2469b', '#6a4ce2', '#5f7f12', '#141414'], '#eceded'],
  tapet: ['Tapet', ['#e0a458', '#7fb7c9', '#9fc29a', '#e3cf8e', '#d98c9b', '#b7a3cf', '#c5cf7c', '#d5cfbf'], '#10261f'],
};
export const EMBLEMS = Object.keys(GENT);
export const SUITS = { oros: 'Oros', copa: 'Copes', espasa: 'Espases', basto: 'Bastos', cap: 'Sense trumfo' };
export const MAX_PLAYERS = 8;

export const DEFAULT_CFG = {
  deck: 48,          // cartes de la baralla
  shape: 'tornada', // tornada (la de casa) | classica | anada | mida (llista pròpia)
  rondes: 0,         // un nombre exacte de rondes; 0 = les que surtin de pujar fins al màxim i baixar
  max: 8,            // fins a quantes cartes es puja (la partida de casa: d'1 a 8 i tornar a 1); 0 = tantes com es pugui
  custom: '',
  hit: 10, per: 5, miss: 5,
  full: 0,           // potxa (demanar-les totes i fer-les, amb 5 cartes o més): 0 res | 2 doble | 100 cent punts
  oros: 1, copes: 1, // multiplicadors segons el trumfo
  trump: false,      // preguntar i ensenyar el trumfo de cada ronda
  cp: 'encert',      // punts de les cartes guanyades: encert (només qui la clava) | sempre | no
  v1: 11, v3: 10, v12: 4, v11: 3, v10: 2,
  ver: 7,
};
// Sales desades amb versions anteriors: el rei val 4 i les rondes són pujar, repetir el màxim i baixar.
export const upgrade = c => {
  if (!c || c.ver >= 7) return c;
  if (c.ver === 6) return { ...c, ver: 7 };
  if (c.ver >= 4) return { ...c, rondes: 0, max: 8, ver: 7 };
  const o = { ...c, deck: 48, trump: false, oros: 1, copes: 1, rondes: 0, max: 8, ver: 7 }; // sempre amb les 48 i sense preguntar el trumfo
  if (!c.ver) o.v12 = 4;
  if (!(c.ver >= 3) && c.shape === 'classica') o.shape = 'tornada';
  return o;
};
export const RANKS = [[1, 'As'], [3, 'Tres'], [12, 'Rei'], [11, 'Cavall'], [10, 'Sota']];

// Màxim que poden sumar `n` cartes (quatre de cada).
export function maxPoints(cfg, n) {
  const v = RANKS.map(([r]) => cfg['v' + r]).sort((a, b) => b - a).flatMap(x => [x, x, x, x]);
  return v.slice(0, Math.max(0, n)).reduce((a, b) => a + b, 0);
}
export const wantsPoints = (cfg, bid, won) => cfg.cp !== 'no' && won > 0 && (cfg.cp === 'sempre' || bid === won);

export const maxCards = (cfg, n) => {
  const m = Math.floor(cfg.deck / Math.max(2, n));
  return Math.max(1, cfg.max > 0 ? Math.min(cfg.max, m) : m);
};

// Allarga o escurça a partir de les rondes ja repartides: es puja mentre es pot i s'acaba baixant fins a 1 (o només es puja).
export function reparteix(fetes, N, m, shape) {
  const c = fetes.at(-1) ?? 0, k = N - fetes.length;
  return [...fetes, ...Array.from({ length: Math.max(0, k) }, (_, i) => Math.max(1, Math.min(c + i + 1, m, shape === 'anada' ? m : k - i)))];
}
// A mitja partida, canviar fins a quantes cartes es puja: les rondes fetes i la d'ara es queden, i de la d'ara es puja fins a M i es torna a baixar.
export function rampa(fetes, M, shape) {
  const c = fetes.at(-1), abans = fetes.at(-2) ?? 0, puja = Array.from({ length: Math.max(0, M - c) }, (_, i) => c + i + 1); if (shape === 'anada') return [...fetes, ...puja];
  const dalt = M > c ? M : abans < c ? Math.min(M, c) : Math.min(M, c - 1); // el màxim es juga dos cops
  return [...fetes, ...puja, ...Array.from({ length: Math.max(0, dalt) }, (_, i) => dalt - i)];
}
export const topRondes = (cfg, n) => maxCards(cfg, n) * (cfg.shape === 'anada' ? 1 : 2);

export function buildRounds(cfg, n) {
  const m = maxCards(cfg, n);
  const up = [], down = [];
  for (let i = 2; i < m; i++) { up.push(i); down.unshift(i); }
  const rep = (v, k) => Array(k).fill(v);
  if (cfg.shape === 'mida') {
    const l = parseCustom(cfg.custom, n, cfg.deck);
    if (l.length) return l;
  }
  if (cfg.rondes > 0 && cfg.shape !== 'classica') return reparteix([], cfg.rondes, m, cfg.shape);
  if (m === 1) return rep(1, n);
  if (cfg.shape === 'anada') return [1, ...up, m];
  if (cfg.shape !== 'classica') return [1, ...up, m, m, ...down, 1];
  return [...rep(1, n), ...up, ...rep(m, n), ...down, 1];
}

export function parseCustom(txt, n, deck) {
  const top = Math.floor(deck / Math.max(2, n));
  return String(txt || '').split(/[^0-9]+/).filter(Boolean).map(Number).filter(v => v >= 1 && v <= top).slice(0, 80);
}


export function multiplier(cfg, trump) {
  return trump === 'oros' ? cfg.oros : trump === 'copa' ? cfg.copes : 1;
}

export function score(cfg, cards, bid, won, trump, pts = 0) {
  const k = multiplier(cfg, trump), extra = wantsPoints(cfg, bid, won) ? (pts || 0) * k : 0;
  if (bid === won) {
    if (cfg.full && bid === cards && cards >= 5) return (cfg.full === 100 ? 100 : (cfg.hit + cfg.per * won) * 2 * k) + extra;
    return (cfg.hit + cfg.per * won) * k + extra;
  }
  return extra - cfg.miss * Math.abs(bid - won) * k;
}

const int = v => (Number.isInteger(v) && v >= 0 ? v : null);

// `get` llegeix una clau de l'estat compartit. Retorna tota la partida deduïda.
export function deriveGame(game, get) {
  if (!game || !game.id) return null;
  const { id, order, seq } = game, cfg = { ...DEFAULT_CFG, ...upgrade(game.cfg) };
  const n = order.length;
  const totals = Object.fromEntries(order.map(p => [p, 0]));
  const cut = get(`end:${id}`);
  const last = Number.isInteger(cut) ? Math.min(cut, seq.length) : seq.length;
  const rounds = [];
  let current = -1;
  for (let r = 0; r < last; r++) {
    const cards = seq[r];
    const dealer = (game.dealer + r) % n;
    const turn = order.map((_, i) => order[(dealer + 1 + i) % n]); // l'últim és qui reparteix
    const bids = {}, won = {}, pts = {}, tot = {};
    let sumB = 0, nb = 0, sumW = 0, nw = 0;
    for (const p of order) {
      const b = int(get(`b:${id}:${r}:${p}`)), w = int(get(`w:${id}:${r}:${p}`));
      bids[p] = b !== null && b <= cards ? b : null;
      won[p] = w !== null && w <= cards ? w : null;
      if (bids[p] !== null) { sumB += bids[p]; nb++; }
      if (won[p] !== null) { sumW += won[p]; nw++; }
    }
    const trump = cfg.trump ? get(`t:${id}:${r}`) || null : null;
    const clash = nb === n && sumB === cards && !nw && get(`f:${id}:${r}`) !== true; // si ja s'ha jugat, no es reobre. Dos mòbils alhora poden arribar aquí
    const allBid = nb === n && !clash;
    // Si només falta un jugador, les bases que queden són seves: no cal preguntar-ho.
    let inferred = null;
    if (allBid && nw === n - 1 && sumW <= cards) { inferred = order.find(p => won[p] === null); won[inferred] = cards - sumW; sumW = cards; nw = n; }
    const kp = {}, askK = {};
    for (const p of order) { kp[p] = int(get(`k:${id}:${r}:${p}`)); askK[p] = won[p] !== null && wantsPoints(cfg, bids[p], won[p]); }
    const mismatch = allBid && nw === n && sumW !== cards;
    const counted = allBid && nw === n && !mismatch;
    const closed = counted && order.every(p => !askK[p] || kp[p] !== null);
    const ended = nw > 0 || get(`f:${id}:${r}`) === true;
    // El pas en què som. Tot surt de les dades, així que tots els aparells van a l'una.
    const phase = closed ? 'closed' : cfg.trump && !trump && !nb ? 'trump' : !allBid ? 'bid' : !ended ? 'play' : 'count';
    const R = {
      r, cards, dealer: order[dealer], turn, bids, won, kp, askK, inferred, sumB, sumW, nb, nw, trump, clash, allBid, mismatch, closed,
      next: clash ? order[dealer] : turn.find(p => bids[p] === null) ?? null,
      left: cards - (inferred ? sumW - won[inferred] : sumW), phase, pts, tot,
      todo: phase === 'count' ? turn.filter(p => won[p] === null || (askK[p] && kp[p] === null)) : [],
    };
    if (closed && current === -1) {
      for (const p of order) { pts[p] = score(cfg, cards, bids[p], won[p], trump, kp[p]); totals[p] += pts[p]; tot[p] = totals[p]; }
    } else if (current === -1) current = r;
    rounds.push(R);
  }
  const played = current === -1 ? rounds.length : current;
  return {
    id, order, seq: seq.slice(0, last), cfg, rounds, current, played, totals,
    over: current === -1, round: current === -1 ? null : rounds[current],
    ranks: rank(order, totals),
  };
}

export function rank(order, totals) {
  const out = {};
  for (const p of order) out[p] = 1 + order.filter(q => totals[q] > totals[p]).length;
  return out;
}

// Número que no pot demanar aquest jugador ara mateix (o null).
export function forbidden(R, pid) {
  const others = R.turn.filter(p => p !== pid);
  if (others.some(p => R.bids[p] === null)) return null;
  const v = R.cards - others.reduce((s, p) => s + R.bids[p], 0);
  return v >= 0 && v <= R.cards ? v : null;
}

export function checkRound(cfg, cards, bids, won) {
  const sb = bids.reduce((a, b) => a + b, 0), sw = won.reduce((a, b) => a + b, 0);
  if (!cfg.lliure && sb === cards) return _t`Les demanades sumen ${sb}, i no poden sumar ${cards}`;
  if (sw !== cards) return _t`Les bases fetes sumen ${sw} i n'hi ha d'haver ${cards}`;
  return '';
}

export function stats(G) {
  const s = {};
  for (const p of G.order) {
    const a = { hits: 0, over: 0, under: 0, streak: 0, best: 0, asked: 0, zeros: 0, topRound: 0, lead: 0, low: 0 };
    let run = 0;
    for (const R of G.rounds.slice(0, G.played)) {
      const b = R.bids[p], w = R.won[p] ?? 0;
      a.asked += b;
      if (b === w) { a.hits++; run++; a.best = Math.max(a.best, run); if (!b) a.zeros++; }
      else { run = 0; if (w > b) a.over += w - b; else a.under += b - w; }
      a.topRound = Math.max(a.topRound, R.pts[p]);
      a.low = Math.min(a.low, R.tot[p]);
      if (G.order.every(q => R.tot[p] >= R.tot[q])) a.lead++;
    }
    a.streak = run; s[p] = a;
  }
  return s;
}

export function awards(G) {
  const s = stats(G), out = [];
  const best = (k, min, title, txt) => {
    const top = Math.max(...G.order.map(p => s[p][k]));
    const who = G.order.filter(p => s[p][k] === top);
    if (top >= min && who.length <= 2) out.push({ key: k, who, title, text: txt(top) });
  };
  const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  best('hits', 1, 'Més punteria', v => `${pl(v, 'ronda clavada', 'rondes clavades')} de ${G.played}`);
  best('best', 3, 'La millor ratxa', v => _t`${v} rondes seguides clavant-la`);
  best('topRound', 20, 'La ronda més bona', v => _t`${v} punts de cop`);
  best('over', 3, 'Massa bases', v => _t`${v} de més en tota la partida`);
  best('under', 3, 'Massa optimisme', v => _t`${v} bases demanades que no van arribar`);
  best('asked', 5, 'Qui més demana', v => _t`${v} bases demanades en total`);
  best('zeros', 3, 'Especialista en no fer-ne cap', v => _t`${v} zeros clavats`);
  return out;
}

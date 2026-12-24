// De la imatge a les cartes. Serveix igual dins del worker i als tests de Node.
// 1) Una xarxa petita troba cada carta i en diu el contorn sencer, encara que hi hagi dits o una altra carta al damunt.
// 2) Una altra en treu l'empremta per zones: 6×4 caselles amb 16 nombres cada una i un pes que diu si es veu bé.
//    En comparar dues cartes només compten les zones que es veuen a totes dues.
export const N = 384, G = N / 4, BIG = 1024, K = 16, Z = 24, ED = Z * (K + 1);
export async function loadNet(wasm, weights) {
  const { instance: { exports: x } } = await WebAssembly.instantiate(wasm, {}), n1 = new Uint32Array(weights, 0, 1)[0], h = new Uint16Array(weights, 4), M = x.memory;
  const load = (from, to, at) => { const f = new Float32Array(M.buffer, at, to - from); for (let i = from; i < to; i++) { const v = h[i], s = v >> 15 ? -1 : 1, e = (v >> 10) & 31, m = v & 1023; f[i - from] = e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * 2 ** -14 * (m / 1024); } };
  load(0, n1, x.weights()); load(n1, h.length, x.weights2());
  // rgba de N×N → les cartes: centre de la part que es veu (x, y) i rectangle sencer f (de 0 a 1 respecte del costat)
  const find = (rgba, th = .2) => {
    const n = N * N, p = new Float32Array(M.buffer, x.input(), 3 * n); for (let i = 0; i < n; i++) { p[i] = rgba[i * 4 + 2] / 127.5 - 1; p[n + i] = rgba[i * 4 + 1] / 127.5 - 1; p[2 * n + i] = rgba[i * 4] / 127.5 - 1; }
    const o = new Float32Array(M.buffer, x.run(), 7 * G * G), g2 = G * G, lt = Math.log(th / (1 - th)), at = (a, b) => (a < 0 || b < 0 || a >= G || b >= G ? -99 : o[b * G + a]), out = [];
    for (let y = 0; y < G; y++) for (let k = 0; k < G; k++) {
      const q = y * G + k, v = o[q]; if (v < lt) continue; let top = true;
      for (let j = -1; j <= 1 && top; j++) for (let i = -1; i <= 1; i++) if ((i || j) && (at(k + i, y + j) > v || (at(k + i, y + j) === v && (j < 0 || (!j && i < 0))))) { top = false; break; }
      if (!top) continue; const X = k * 4 + 2, Y = y * 4 + 2, e = t => o[t * g2 + q];
      out.push({ x: X / N, y: Y / N, v: 1 / (1 + Math.exp(-v)), f: { x: (X + e(1) * 40) / N, y: (Y + e(2) * 40) / N, l: 128 * Math.exp(Math.min(2, e(3))) / N, w: 83 * Math.exp(Math.min(2, e(4))) / N, a: Math.atan2(e(6), e(5)) / 2 } });
    }
    out.sort((a, b) => b.v - a.v); return out.filter((p, i) => !out.slice(0, i).some(q => same(p.f, q.f))); // dos pics de la mateixa carta
  };
  const image = rgba => new Uint8Array(M.buffer, x.image(), BIG * BIG * 4).set(rgba);
  // empremta de la carta del rectangle f de la imatge gran, dreta i del revés
  const print = f => { x.crop(f.x * BIG, f.y * BIG, Math.cos(f.a), Math.sin(f.a), f.l * BIG, f.w * BIG); const o = new Float32Array(M.buffer, x.emb(), 2 * ED); for (const t of [0, ED]) for (let z = t + Z * K; z < t + ED; z++) o[z] = 1 / (1 + Math.exp(-o[z])); return [o.slice(0, ED), o.slice(ED)]; };
  return { find, image, print, read: (small, big, th) => { const p = find(small, th); if (p.length) image(big); for (const q of p) q.e = print(q.f); return p; } };
}
const same = (a, b) => { const d = Math.hypot(a.x - b.x, a.y - b.y), t = Math.abs(Math.sin(a.a - b.a)); return d < .2 * Math.min(a.l, b.l) && t < .35 && Math.min(a.l, b.l) / Math.max(a.l, b.l) > .7; };
// Semblança de dues empremtes, de −1 a 1
export const dot = (a, b) => { let s = 0, n = .05; for (let z = 0; z < Z; z++) { const w = a[Z * K + z] * b[Z * K + z]; let d = 0; for (let k = z * K, e = k + K; k < e; k++) d += a[k] * b[k]; s += w * d; n += w; } return s / n; };
// Quina part de la carta s'ha vist, de 0 a 1
export const part = a => { let s = 0; for (let z = Z * K; z < ED; z++) s += a[z]; return s / Z; };
// El conjunt de moltes mirades: a cada zona hi pesen més les vegades que es veia bé. Si el dit es mou, la carta es va completant.
class Sum {
  constructor() { this.f = new Float32Array(Z * K); this.w = new Float32Array(Z); this.q = new Float32Array(Z); }
  add(e) { for (let z = 0; z < Z; z++) { const w = e[Z * K + z]; this.w[z] += w; this.q[z] += w * w; for (let k = z * K, n = k + K; k < n; k++) this.f[k] += w * w * e[k]; } }
  get out() { const o = new Float32Array(ED); for (let z = 0; z < Z; z++) { let s = 0; for (let k = z * K, n = k + K; k < n; k++) s += this.f[k] ** 2; s = 1 / (Math.sqrt(s) || 1); for (let k = z * K, n = k + K; k < n; k++) o[k] = this.f[k] * s; o[Z * K + z] = this.q[z] / (this.w[z] || 1); } return o; }
}
export const pack = e => Int8Array.from(e, v => Math.max(-127, Math.min(127, Math.round(v * 127))));
export const unpack = b => { const o = Float32Array.from(b, v => v / 127); for (let z = 0; z < Z; z++) { let s = 0; for (let k = z * K, n = k + K; k < n; k++) s += o[k] ** 2; s = 1 / (Math.sqrt(s) || 1); for (let k = z * K, n = k + K; k < n; k++) o[k] *= s; } return o; };
// la més semblant d'una llista de { e }
export const nearest = (l, t) => { let r = { s: -1, c: null }; for (const c of l) { const s = Math.max(dot(c.e, t.m), dot(c.e, t.m2)); if (s > r.s) r = { s, c }; } return r; };

// ——— El recompte. Segueix cada carta mentre es veu, suma el que en diu cada imatge i només decideix quan ho té clar.
export const T = { no: .5, nova: .62, l: .15, v: .2 };
// [imatges seguides, semblança, distància amb la segona]: com menys s'hi assembla, més vegades ho ha de confirmar
// i només si es veu prou sencera (part): les que treuen el cap per sota d'una altra s'esperen que els toqui. Val més trigar una mica que inventar-se'n cap.
const PAL = [3, .1];
const SURE = [[2, .65, .22], [3, .58, .15]];
export class Count {
  constructor(deck, o = {}) { Object.assign(this, { deck, all: deck.length >= 40, o: { ...T, ...o }, tracks: [], others: [], got: new Map() }); }
  // Una imatge. Retorna les que s'acaben de comptar; a cada punt hi deixa `id` (posició a la baralla) o `no` (sense valor).
  get rest() { return this.others.filter(q => q.n > 0).length; }
  step(pts) {
    const { deck, o } = this, free = new Set(this.tracks), news = [];
    for (const p of pts) {
      let b = null, bs = -1; for (const t of free) { const d = Math.hypot(t.f.x - p.f.x, t.f.y - p.f.y) / Math.max(t.f.l, p.f.l); if (d > .6) continue; const s0 = dot(t.m, p.e[0]), s1 = dot(t.m, p.e[1]), s = Math.max(s0, s1) - d * .4; if (s > bs) { bs = s; b = t; } }
      // Al munt, la carta següent surt al mateix lloc que l'anterior: si la imatge ja s'assembla clarament a una altra, és una de nova i no s'hi suma.
      if (b && b.id !== undefined) { const c = d => Math.max(dot(d.e, p.e[0]), dot(d.e, p.e[1])), own = c(deck[b.id]); if (deck.some((d, j) => j !== b.id && c(d) > own + (o.salt ?? .1))) bs = 0; }
      if (b && bs > .45) free.delete(b); else { b = { sum: [new Sum(), new Sum()], n: 0, m: p.e[0] }; this.tracks.push(b); }
      const i = b.n && dot(b.m, p.e[1]) > dot(b.m, p.e[0]) ? 1 : 0; b.sum[0].add(p.e[i]); b.sum[1].add(p.e[1 - i]); b.n++; b.miss = 0; b.f = p.f; b.v = p.v; b.p = p;
      b.m = b.sum[0].out; p.t = b;
      Object.assign(b, { m2: b.sum[1].out, part: part(b.m) }); b.l = deck.map((d, j) => [Math.max(dot(d.e, b.m), dot(d.e, b.m2)), j]).sort((x, y) => y[0] - x[0]);
    }
    for (const t of free) if (++t.miss > 2) this.tracks.splice(this.tracks.indexOf(t), 1);
    // Cada carta és única: si dues que es veuen alhora s'assemblen a la mateixa, se la queda la que més, i l'altra es compara amb la resta.
    const used = new Set(), vis = pts.map(p => p.t).sort((x, y) => (y.l[0]?.[0] ?? 0) - (x.l[0]?.[0] ?? 0));
    for (const t of vis) {
      const l = t.l.filter(q => !used.has(q[1])), s = l[0]?.[0] ?? 0; t.s = s; t.gap = s - (l[1]?.[0] ?? 0);
      // El que importa és el número: si és clar, n'hi ha prou que el pal ho sigui una mica (només serveix per no comptar-la dos cops)
      const c = l.length ? deck[l[0][1]].r : 0; t.gn = s - (l.find(q => deck[q[1]].r !== c)?.[0] ?? 0); const u = o.pal || PAL;
      t.id = t.f.l > o.l && t.v > o.v && t.part > (o.part ?? .65) && (o.sure || SURE).some(([n, a, g]) => t.n >= n && s > a && t.gn > g && (t.gap > g || (c && t.n >= u[0] && t.gap > u[1]))) ? l[0][1] : undefined; if (t.id !== undefined) used.add(t.id);
      t.no = t.id === undefined && t.n > 1 && s < (this.all ? .3 : o.no); if (t.id !== undefined && t.oth) { t.oth.n--; t.oth = null; }
    }
    for (const p of pts) { const t = p.t; Object.assign(p, { id: t.id, no: t.no, s: t.s, gap: t.gap }); if (t.id !== undefined && !this.got.has(t.id)) { this.got.set(t.id, p); news.push(p); } }
    // Si no es coneix tota la baralla, les que no valen punts també es distingeixen entre elles, per saber si s'han vist totes.
    if (!this.all) for (const t of vis) if (t.no && t.n > 2 && !t.oth) { const c = this.others.filter(q => q.n > 0 && !vis.some(z => z.oth === q)), q = nearest(c, t); if (q.s > o.nova) t.oth = q.c; else { t.oth = { e: t.m, n: 1 }; this.others.push(t.oth); } }
    return news;
  }
}

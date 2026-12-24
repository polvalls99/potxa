// De la imatge a les cartes. Serveix igual dins del worker i als tests de Node.
// 1) Una xarxa petita troba cada carta i en diu el contorn sencer, encara que hi hagi dits o una altra carta al damunt.
// 2) Una altra en treu l'empremta: 64 nombres que surten gairebé iguals per a la mateixa carta i diferents per a qualsevol altra.
export const N = 384, G = N / 4, BIG = 1024, ED = 64;
export async function loadNet(wasm, weights) {
  const { instance: { exports: x } } = await WebAssembly.instantiate(wasm, {}), n1 = new Uint32Array(weights, 0, 1)[0], h = new Uint16Array(weights, 4), M = x.memory;
  const load = (from, to, at) => { const f = new Float32Array(M.buffer, at, to - from); for (let i = from; i < to; i++) { const v = h[i], s = v >> 15 ? -1 : 1, e = (v >> 10) & 31, m = v & 1023; f[i - from] = e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * 2 ** -14 * (m / 1024); } };
  load(0, n1, x.weights()); load(n1, h.length, x.weights2());
  // rgba de N×N → les cartes: centre de la part que es veu (x, y) i rectangle sencer f (de 0 a 1 respecte del costat)
  const find = (rgba, th = .3) => {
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
  const print = f => { x.crop(f.x * BIG, f.y * BIG, Math.cos(f.a), Math.sin(f.a), f.l * BIG, f.w * BIG); const o = new Float32Array(M.buffer, x.emb(), 2 * ED); return [o.slice(0, ED), o.slice(ED)]; };
  return { find, image, print, read: (small, big, th) => { const p = find(small, th); if (p.length) image(big); for (const q of p) q.e = print(q.f); return p; } };
}
const same = (a, b) => { const d = Math.hypot(a.x - b.x, a.y - b.y), t = Math.abs(Math.sin(a.a - b.a)); return d < .2 * Math.min(a.l, b.l) && t < .35 && Math.min(a.l, b.l) / Math.max(a.l, b.l) > .7; };
export const dot = (a, b) => { let s = 0; for (let i = 0; i < ED; i++) s += a[i] * b[i]; return s; };
export const unit = a => { let s = 0; for (const v of a) s += v * v; s = 1 / (Math.sqrt(s) || 1); return Float32Array.from(a, v => v * s); };
export const pack = e => Int8Array.from(e, v => Math.max(-127, Math.min(127, Math.round(v * 254)))), unpack = b => unit(b);
// la més semblant d'una llista de { e }
export const nearest = (l, t) => { let r = { s: -1, c: null }; for (const c of l) { const s = Math.max(dot(c.e, t.m), dot(c.e, t.m2)); if (s > r.s) r = { s, c }; } return r; };
const add = (a, b) => { for (let i = 0; i < ED; i++) a[i] += b[i]; };

// ——— El recompte. Segueix cada carta mentre es veu, suma el que en diu cada imatge i només decideix quan ho té clar.
export const T = { no: .5, nova: .62, l: .15, v: .3 };
// [imatges seguides, semblança, distància amb la segona]: com menys s'hi assembla, més vegades ho ha de confirmar
const SURE = [[2, .68, .09], [3, .55, .12], [4, .47, .16]];
export class Count {
  constructor(deck, o = {}) { Object.assign(this, { deck, all: deck.length >= 40, o: { ...T, ...o }, tracks: [], others: [], got: new Map() }); }
  // Una imatge. Retorna les que s'acaben de comptar; a cada punt hi deixa `id` (posició a la baralla) o `no` (sense valor).
  get rest() { return this.others.filter(q => q.n > 0).length; }
  step(pts) {
    const { deck, o } = this, free = new Set(this.tracks), news = [];
    for (const p of pts) {
      let b = null, bs = -1; for (const t of free) { const d = Math.hypot(t.f.x - p.f.x, t.f.y - p.f.y) / Math.max(t.f.l, p.f.l); if (d > .6) continue; const s0 = dot(t.m, p.e[0]), s1 = dot(t.m, p.e[1]), s = Math.max(s0, s1) - d * .4; if (s > bs) { bs = s; b = t; } }
      if (b && bs > .45) free.delete(b); else { b = { sum: [new Float32Array(ED), new Float32Array(ED)], n: 0, m: p.e[0] }; this.tracks.push(b); }
      const i = b.n && dot(b.m, p.e[1]) > dot(b.m, p.e[0]) ? 1 : 0; add(b.sum[0], p.e[i]); add(b.sum[1], p.e[1 - i]); b.n++; b.miss = 0; b.f = p.f; b.v = p.v; b.occ = Math.max(0, Math.hypot(p.x - p.f.x, p.y - p.f.y) / p.f.l - .07); // com més descentrada la part que es veu, més tapada està
      b.m = unit(b.sum[0]); p.t = b;
      Object.assign(b, { m2: unit(b.sum[1]) }); b.l = deck.map((d, j) => [Math.max(dot(d.e, b.m), dot(d.e, b.m2)), j]).sort((x, y) => y[0] - x[0]);
    }
    for (const t of free) if (++t.miss > 2) this.tracks.splice(this.tracks.indexOf(t), 1);
    // Cada carta és única: si dues que es veuen alhora s'assemblen a la mateixa, se la queda la que més, i l'altra es compara amb la resta.
    const used = new Set(), vis = pts.map(p => p.t).sort((x, y) => (y.l[0]?.[0] ?? 0) - (x.l[0]?.[0] ?? 0));
    for (const t of vis) {
      const l = t.l.filter(q => !used.has(q[1])), s = l[0]?.[0] ?? 0; t.s = s; t.gap = s - (l[1]?.[0] ?? 0); t.id = t.f.l > o.l && t.v > o.v && (o.sure || SURE).some(([n, a, g]) => t.n >= n && s > a + (o.occ ?? .5) * t.occ && t.gap > g) ? l[0][1] : undefined; if (t.id !== undefined) used.add(t.id);
      t.no = t.id === undefined && t.n > 1 && s < (this.all ? .3 : o.no); if (t.id !== undefined && t.oth) { t.oth.n--; t.oth = null; }
    }
    for (const p of pts) { const t = p.t; Object.assign(p, { id: t.id, no: t.no, s: t.s, gap: t.gap }); if (t.id !== undefined && !this.got.has(t.id)) { this.got.set(t.id, p); news.push(p); } }
    // Si no es coneix tota la baralla, les que no valen punts també es distingeixen entre elles, per saber si s'han vist totes.
    if (!this.all) for (const t of vis) if (t.no && t.n > 2 && !t.oth) { const c = this.others.filter(q => q.n > 0 && !vis.some(z => z.oth === q)), q = nearest(c, t); if (q.s > o.nova) t.oth = q.c; else { t.oth = { e: t.m, n: 1 }; this.others.push(t.oth); } }
    return news;
  }
}

// Xarxa → cartes. Serveix igual dins del worker i als tests de Node.
export const N = 384, G = N / 4, CLASS = [0, 1, 3, 10, 11, 12]; // número de carta de cada classe; 0 = sense valor
export async function loadNet(wasm, weights) {
  const { instance: { exports: x } } = await WebAssembly.instantiate(wasm, {});
  const h = new Uint16Array(weights), f = new Float32Array(x.memory.buffer, x.weights(), h.length);
  for (let i = 0; i < h.length; i++) { const s = h[i] >> 15 ? -1 : 1, e = (h[i] >> 10) & 31, m = h[i] & 1023; f[i] = e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * 2 ** -14 * (m / 1024); }
  const g2 = G * G, run = rgba => { const n = N * N, p = new Float32Array(x.memory.buffer, x.input(), 3 * n); for (let i = 0; i < n; i++) { p[i] = rgba[i * 4 + 2] / 127.5 - 1; p[n + i] = rgba[i * 4 + 1] / 127.5 - 1; p[2 * n + i] = rgba[i * 4] / 127.5 - 1; } const o = x.run(); return [new Float32Array(x.memory.buffer, o, 7 * g2).slice(), new Float32Array(x.memory.buffer, x.geom(), 3 * g2).slice()]; };
  const turn = d => { const o = new Uint8ClampedArray(d.length); for (let i = 0, l = N * N; i < l; i++) for (let c = 0; c < 4; c++) o[(l - 1 - i) * 4 + c] = d[i * 4 + c]; return o; }; // mitja volta
  const sig = v => 1 / (1 + Math.exp(-v));
  // rgba de N×N → [{x, y, v, c, s, l, a}]: centre de 0 a 1, confiança, número de carta i la seva, llargada i angle de la carta.
  // `fine` també mira la foto del revés i en fa la mitjana.
  return (rgba, fine, th = 0.3) => {
    const pr = new Float32Array(10 * g2);
    const add = ([o, q], back) => { for (let i = 0; i < g2; i++) { const j = back ? g2 - 1 - i : i; pr[i] += sig(o[j]); let m = 0; const e = []; for (let k = 1; k < 7; k++) m += e[k] = Math.exp(Math.min(30, o[k * g2 + j])); for (let k = 1; k < 7; k++) pr[k * g2 + i] += e[k] / m; for (let k = 0; k < 3; k++) pr[(7 + k) * g2 + i] += q[k * g2 + j]; } };
    add(run(rgba)); let w = 1; if (fine) { add(run(turn(rgba)), true); w = 2; }
    const at = (a, b) => (a < 0 || b < 0 || a >= G || b >= G ? 0 : pr[b * G + a]), out = [];
    for (let y = 0; y < G; y++) for (let k = 0; k < G; k++) {
      const p = y * G + k, v = pr[p]; if (v / w < th) continue; let top = true;
      for (let j = -1; j <= 1 && top; j++) for (let i = -1; i <= 1; i++) if ((i || j) && (at(k + i, y + j) > v || (at(k + i, y + j) === v && (j < 0 || (!j && i < 0))))) { top = false; break; }
      if (!top) continue; let b = 1; for (let c = 2; c < 7; c++) if (pr[c * g2 + p] > pr[b * g2 + p]) b = c;
      // centre afinat amb els veïns
      const dx = (at(k + 1, y) - at(k - 1, y)) / (4 * v - 2 * at(k + 1, y) - 2 * at(k - 1, y) + 1e-6), dy = (at(k, y + 1) - at(k, y - 1)) / (4 * v - 2 * at(k, y + 1) - 2 * at(k, y - 1) + 1e-6);
      out.push({ x: (k + .5 + Math.max(-.5, Math.min(.5, dx))) / G, y: (y + .5 + Math.max(-.5, Math.min(.5, dy))) / G, v: v / w, c: CLASS[b - 1], s: pr[b * g2 + p] / w, l: Math.exp(pr[7 * g2 + p] / w) / 3, a: Math.atan2(pr[9 * g2 + p], pr[8 * g2 + p]) / 2 });
    }
    out.sort((a, b) => b.v - a.v); return out.filter((p, i) => !out.slice(0, i).some(q => Math.hypot(p.x - q.x, p.y - q.y) < Math.max(.03, .22 * Math.min(p.l, q.l)))); // dos pics de la mateixa carta
  };
}

// Mira la imatge tal com és i també més petita: les cartes enganxades a la càmera només s'entenen de lluny.
const Z = .55;
function far(a) { const o = new Uint8ClampedArray(a.length), m = (1 - Z) / 2 * N, k = i => Math.max(0, Math.min(N - 1, Math.round((i - m) / Z))); for (let y = 0; y < N; y++) for (let x = 0, v = k(y) * N; x < N; x++) { const s = (v + k(x)) * 4, t = (y * N + x) * 4; o[t] = a[s]; o[t + 1] = a[s + 1]; o[t + 2] = a[s + 2]; o[t + 3] = 255; } return o; }
export function find(net, rgba, o = {}) {
  const A = net(rgba, o.turn ?? true), B = net(far(rgba)).map(p => ({ ...p, x: (p.x - .5) / Z + .5, y: (p.y - .5) / Z + .5, l: p.l / Z })).filter(p => p.x > 0 && p.y > 0 && p.x < 1 && p.y < 1);
  const lim = o.lim ?? .46, near = (p, q, k) => Math.hypot(p.x - q.x, p.y - q.y) < k * q.l, big = B.filter(p => p.l > lim), out = [];
  for (const p of big) out.push({ ...p, alt: A.find(q => near(q, p, .3)) });
  for (const p of A) if (!big.some(q => near(p, q, .42))) out.push({ ...p, alt: B.find(q => near(q, p, .3)) });
  for (const p of B) if (p.v > .5 && !out.some(q => near(p, q, .4) || near(q, p, .4))) out.push(p);
  return out;
}
// Quina carta de la baralla és cadascuna. `seen`: les que ja s'havien reconegut a la imatge anterior.
export function read(net, small, img, S, deck, seen, o = {}) {
  const pts = find(net, small, o);
  for (const p of pts) {
    const f = fit(img, S, p), was = seen?.find(h => Math.hypot(h.x - p.x, h.y - p.y) < .05); let q;
    // Al mateix lloc on n'hi havia una: només cal veure si encara és aquella o la mateixa figura d'un altre pal.
    if (was) { const r = deck[was.i]?.r; q = match(img, S, f, deck.filter(t => t.r === r), true); if (q.s > .72 && q.i === was.i && q.ig > .03) { Object.assign(p, { c: q.r, i: q.i, m: q.s, s: 1, f }); continue; } }
    q = match(img, S, f, deck, true); if (q.s > .5) q = match(img, S, f, deck); let g = f; // primer una ullada, i a fons si s'hi assembla
    if (q.s < .85 && p.alt) { const h = fit(img, S, { ...p.alt, c: p.c }), z = match(img, S, h, deck); if (z.s > q.s) { q = z; g = h; } }
    if (q.s > .7) Object.assign(p, { c: q.r, i: q.i, m: q.s, f: g, s: q.ig > (o.ig ?? .035) && ((q.s > .78 && q.gap > .05) || q.gap > .15) ? 1 : .5 }); else { p.s = q.s > .62 ? .5 : 1; p.c = 0; p.m = q.s; } // no s'assembla a cap de les que valen punts
  }
  // cada carta és única a la baralla: si en surten dues d'iguals, la bona és la que s'hi assembla més
  for (const p of pts) if (p.i !== undefined && pts.some(q => q !== p && q.i === p.i && q.m > p.m)) { p.c = 0; p.s = .5; p.i = undefined; }
  return pts;
}

// ——— Comparar amb la baralla de casa. Cada carta es posa dreta i es redueix a TW×TH punts, sense brillantor ni contrast.
export const TW = 18, TH = 28, TN = TW * TH * 3;
// Ajusta el rectangle a la vora de la carta: just a dins ha de ser tot igual (el marge) i just a fora ha de canviar.
export function fit(rgba, S, p) {
  const K = 9, px = (x, y) => { x = x < 0 ? 0 : x >= S ? S - 1 : x | 0; y = y < 0 ? 0 : y >= S ? S - 1 : y | 0; return (y * S + x) * 4; };
  const grade = (x, y, a, l) => {
    const ux = Math.cos(a), uy = Math.sin(a), H = l * S / 2, W = H * .65, din = [], sum = [0, 0, 0], g = []; let sq = 0, n = 0;
    for (const [L, C, vert] of [[H, W, 1], [W, H, 0]]) for (const sg of [-1, 1]) { let e = 0; for (let i = 0; i < K; i++) {
      const c = ((i + .5) / K * 2 - 1) * C * .84, m = Math.max(1.5, l * S * .022), A = sg * (L - m), B = sg * (L + m), f = r => vert ? px(x * S + ux * r - uy * c, y * S + uy * r + ux * c) : px(x * S - uy * r + ux * c, y * S + ux * r + uy * c), j = f(A), k = f(B), k2 = f(sg * (L + 2.6 * m));
      let d = 0, d2 = 0; for (let t = 0; t < 3; t++) { const v = rgba[j + t]; d += Math.abs(v - rgba[k + t]); d2 += Math.abs(v - rgba[k2 + t]); sum[t] += v; sq += v * v; } n++; e += Math.min(d, d2, 120); } /* dos punts a fora: la ratlla del requadre no és la vora */ g.push(e / K); }
    let v = sq / n; for (const t of sum) v -= (t / n) ** 2; g.sort((a, b) => a - b);
    return (g[0] * 1.5 + g[1] + g[2] + g[3] * .5) / 4 - .9 * Math.sqrt(Math.max(0, v)); // la pitjor vora és la que mana
  };
  let b = { x: p.x, y: p.y, a: p.a, l: p.l }; const s0 = grade(b.x, b.y, b.a, b.l); let s = s0;
  const scan = (as, ls, ds) => { const o = b; for (const t of as) for (const k of ls) for (const dx of ds) for (const dy of ds) { const q = { x: o.x + dx * o.l, y: o.y + dy * o.l, a: o.a + t, l: o.l * k }, v = grade(q.x, q.y, q.a, q.l); if (v > s) { s = v; b = q; } } };
  const R = (n, d) => Array.from({ length: 2 * n + 1 }, (_, i) => (i - n) * d);
  scan(R(5, .1), [.76, .83, .91, 1, 1.09, 1.19, 1.3], [-.08, -.04, 0, .04, .08]); scan(R(2, .035), [.95, 1, 1.05], [-.02, 0, .02]); scan(R(2, .015), [.98, 1, 1.02], [-.01, 0, .01]);
  return s > 8 && s > s0 + 2 ? { ...p, ...b, ok: 1 } : p;
}
export function patch(rgba, S, p, o = {}, TW = 18, TH = 28) { // imatge de S×S
  const L = p.l * S * (o.k || 1), a = p.a + (o.t || 0), ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux, W = L * .65 * .9, H = L * .9, cx = (p.x + (o.dx || 0) * p.l) * S, cy = (p.y + (o.dy || 0) * p.l) * S, out = new Float32Array(TW * TH * 3);
  const sub = H / TH > 3 ? 2 : 1; // dues mostres per costat si la carta és gran
  for (let j = 0, q = 0; j < TH; j++) for (let i = 0; i < TW; i++, q += 3) for (let sj = 0; sj < sub; sj++) for (let si = 0; si < sub; si++) {
    const h = ((j + (sj + .5) / sub) / TH - .5) * H, w = ((i + (si + .5) / sub) / TW - .5) * W, x = Math.max(0, Math.min(S - 1, Math.round(cx + ux * h + vx * w))), y = Math.max(0, Math.min(S - 1, Math.round(cy + uy * h + vy * w))), z = (y * S + x) * 4;
    out[q] += rgba[z]; out[q + 1] += rgba[z + 1]; out[q + 2] += rgba[z + 2];
  }
  return norm(out);
}
function norm(o) { // cada color amb la seva mitjana, i un sol contrast per a tots tres
  const TN = o.length; for (let c = 0; c < 3; c++) { let m = 0; for (let i = c; i < TN; i += 3) m += o[i]; m /= TN / 3; for (let i = c; i < TN; i += 3) o[i] -= m; }
  let s = 0; for (let i = 0; i < TN; i++) s += o[i] * o[i]; s = 1 / (Math.sqrt(s) || 1); for (let i = 0; i < TN; i++) o[i] *= s; return o;
}
const dot = (a, b) => { let s = 0; for (let i = 0, n = a.length; i < n; i++) s += a[i] * b[i]; return s; };
const half = d => { const w = TW / 2, h = TH / 2, o = new Float32Array(w * h * 3); for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) for (let c = 0; c < 3; c++) o[((y >> 1) * w + (x >> 1)) * 3 + c] += d[(y * TW + x) * 3 + c]; return norm(o); };
// deck: [{ r: número, d: Float32Array }] → la carta que més s'hi assembla
export function match(rgba, S, p, deck, quick) {
  const best = new Map(); let set = deck, small = true;
  const look = o => { const q = small ? patch(rgba, S, p, o, TW / 2, TH / 2) : patch(rgba, S, p, o); for (const t of set) { const s = dot(q, small ? (t.h ??= half(t.d)) : t.d), b = best.get(t); if (!b) best.set(t, { s, o }); else if (s > b.s) { b.s = s; b.o = o; } } };
  // Primer en petit contra tota la baralla; després en gran només contra les que més s'hi assemblen.
  for (const hf of [0, Math.PI]) for (const t of [-.36, -.24, -.12, 0, .12, .24, .36]) for (const k of [.8, .89, 1, 1.12, 1.25]) for (const [dx, dy] of Math.abs(t) > .2 ? [[0, 0]] : [[0, 0], [.05, 0], [-.05, 0], [0, .05], [0, -.05]]) look({ t: hf + t, k, dx, dy });
  if (!quick) {
    const top = [...best].sort((a, b) => b[1].s - a[1].s).slice(0, 5); best.clear(); small = false; set = top.map(q => q[0]); const from = top.map(q => q[1].o); for (const o of from) look(o);
    for (const t of set.slice(0, 4)) for (let w = 0, z = 1; w < 2; w++, z = .5) { const o = best.get(t).o; for (const a of [-.06, 0, .06]) for (const k of [-.055, 0, .055]) for (const dx of [-.025, 0, .025]) for (const dy of [-.025, 0, .025]) look({ t: o.t + a * z, k: o.k * (1 + k * z), dx: o.dx + dx * z, dy: o.dy + dy * z }); }
  }
  const l = [...best].map(([t, b]) => ({ r: t.r, i: t.i, s: b.s + (t.r === p.c ? .08 * p.s : 0) })).sort((a, b) => b.s - a.s), one = l[0], two = l.find(q => q.r !== one.r); if (!one) return { s: 0, gap: 0 };
  return { r: one.r, i: one.i, s: one.s, gap: one.s - (two?.s ?? 0), ig: one.s - (l[1]?.s ?? 0) }; // ig: distància amb la segona carta, encara que sigui la mateixa figura d'un altre pal
}
export const pack = d => { const o = new Int8Array(TN); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < TN; i++) o[i] = Math.round(d[i] / m * 127); return o; };
export const unpack = b => norm(Float32Array.from(b));

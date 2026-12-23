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
export function patch(rgba, S, p, o = {}) { // imatge de S×S
  const L = p.l * S * (o.k || 1), a = p.a + (o.t || 0), ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux, W = L * .65 * .9, H = L * .9, cx = (p.x + (o.dx || 0) * p.l) * S, cy = (p.y + (o.dy || 0) * p.l) * S, out = new Float32Array(TN);
  const sub = H / TH > 3 ? 2 : 1; // dues mostres per costat si la carta és gran
  for (let j = 0, q = 0; j < TH; j++) for (let i = 0; i < TW; i++, q += 3) for (let sj = 0; sj < sub; sj++) for (let si = 0; si < sub; si++) {
    const h = ((j + (sj + .5) / sub) / TH - .5) * H, w = ((i + (si + .5) / sub) / TW - .5) * W, x = Math.max(0, Math.min(S - 1, Math.round(cx + ux * h + vx * w))), y = Math.max(0, Math.min(S - 1, Math.round(cy + uy * h + vy * w))), z = (y * S + x) * 4;
    out[q] += rgba[z]; out[q + 1] += rgba[z + 1]; out[q + 2] += rgba[z + 2];
  }
  return norm(out);
}
function norm(o) { // cada color amb la seva mitjana, i un sol contrast per a tots tres
  for (let c = 0; c < 3; c++) { let m = 0; for (let i = c; i < TN; i += 3) m += o[i]; m /= TN / 3; for (let i = c; i < TN; i += 3) o[i] -= m; }
  let s = 0; for (let i = 0; i < TN; i++) s += o[i] * o[i]; s = 1 / (Math.sqrt(s) || 1); for (let i = 0; i < TN; i++) o[i] *= s; return o;
}
const dot = (a, b) => { let s = 0; for (let i = 0; i < TN; i++) s += a[i] * b[i]; return s; };
// deck: [{ r: número, d: Float32Array }] → la carta que més s'hi assembla
export function match(rgba, S, p, deck, quick) {
  const best = new Map(), look = o => { const q = patch(rgba, S, p, o); let top = -1; for (const t of deck) { const s = dot(q, t.d); const b = best.get(t); if (!b) best.set(t, { s, o }); else if (s > b.s) { b.s = s; b.o = o; } top = Math.max(top, s); } return top; };
  for (const half of [0, Math.PI]) for (const t of [-.36, -.24, -.12, 0, .12, .24, .36]) for (const k of [.8, .89, 1, 1.12, 1.25]) for (const [dx, dy] of Math.abs(t) > .2 ? [[0, 0]] : [[0, 0], [.05, 0], [-.05, 0], [0, .05], [0, -.05]]) look({ t: half + t, k, dx, dy });
  if (!quick) for (const [, b] of [...best].sort((a, b) => b[1].s - a[1].s).slice(0, 4)) { let o = b.o; for (let w = 0; w < 2; w++) { const z = w ? .5 : 1; for (const t of [-.06, 0, .06]) for (const k of [-.055, 0, .055]) for (const dx of [-.025, 0, .025]) for (const dy of [-.025, 0, .025]) look({ t: o.t + t * z, k: o.k * (1 + k * z), dx: o.dx + dx * z, dy: o.dy + dy * z }); o = b.o; } }
  const l = [...best].map(([t, b]) => ({ r: t.r, i: t.i, s: b.s + (t.r === p.c ? .08 * p.s : 0) })).sort((a, b) => b.s - a.s), one = l[0], two = l.find(q => q.r !== one.r);
  return { r: one.r, i: one.i, s: one.s, gap: one.s - (two?.s ?? 0) };
}
export const pack = d => { const o = new Int8Array(TN); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < TN; i++) o[i] = Math.round(d[i] / m * 127); return o; };
export const unpack = b => norm(Float32Array.from(b));

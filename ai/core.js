// Xarxa → cartes. Serveix igual dins del worker i als tests de Node.
export const N = 384, G = N / 4, CLASS = [0, 1, 3, 10, 11, 12]; // número de carta de cada classe; 0 = sense valor
export async function loadNet(wasm, weights) {
  const { instance: { exports: x } } = await WebAssembly.instantiate(wasm, {});
  const h = new Uint16Array(weights), f = new Float32Array(x.memory.buffer, x.weights(), h.length);
  for (let i = 0; i < h.length; i++) { const s = h[i] >> 15 ? -1 : 1, e = (h[i] >> 10) & 31, m = h[i] & 1023; f[i] = e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * 2 ** -14 * (m / 1024); }
  const run = rgba => { const n = N * N, p = new Float32Array(x.memory.buffer, x.input(), 3 * n); for (let i = 0; i < n; i++) { p[i] = rgba[i * 4 + 2] / 127.5 - 1; p[n + i] = rgba[i * 4 + 1] / 127.5 - 1; p[2 * n + i] = rgba[i * 4] / 127.5 - 1; } return new Float32Array(x.memory.buffer, x.run(), 7 * G * G).slice(); };
  const turn = d => { const o = new Uint8ClampedArray(d.length); for (let i = 0, l = N * N; i < l; i++) for (let c = 0; c < 4; c++) o[(l - 1 - i) * 4 + c] = d[i * 4 + c]; return o; }; // mitja volta
  const sig = v => 1 / (1 + Math.exp(-v)), g2 = G * G;
  // rgba de N×N → [{x, y, v, c}] amb x i y de 0 a 1 i c = número de carta. `fine` també mira la foto del revés i en fa la mitjana.
  return (rgba, fine, th = 0.35) => {
    const o = run(rgba), pr = new Float32Array(7 * g2);
    const add = (o, back) => { for (let i = 0; i < g2; i++) { const j = back ? g2 - 1 - i : i; pr[i] += sig(o[j]); let m = 0; const e = []; for (let k = 1; k < 7; k++) m += e[k] = Math.exp(Math.min(30, o[k * g2 + j])); for (let k = 1; k < 7; k++) pr[k * g2 + i] += e[k] / m; } };
    add(o); let w = 1; if (fine) { add(run(turn(rgba)), true); w = 2; }
    const at = (a, b) => (a < 0 || b < 0 || a >= G || b >= G ? 0 : pr[b * G + a]), out = [];
    for (let y = 0; y < G; y++) for (let k = 0; k < G; k++) {
      const v = pr[y * G + k]; if (v / w < th) continue; let top = true;
      for (let j = -1; j <= 1 && top; j++) for (let i = -1; i <= 1; i++) if ((i || j) && (at(k + i, y + j) > v || (at(k + i, y + j) === v && (j < 0 || (!j && i < 0))))) { top = false; break; }
      if (!top) continue; let b = 1; for (let c = 2; c < 7; c++) if (pr[c * g2 + y * G + k] > pr[b * g2 + y * G + k]) b = c;
      out.push({ x: (k + .5) / G, y: (y + .5) / G, v: v / w, c: CLASS[b - 1], s: pr[b * g2 + y * G + k] / w });
    }
    out.sort((a, b) => b.v - a.v); return out.filter((p, i) => !out.slice(0, i).some(q => Math.hypot(p.x - q.x, p.y - q.y) < .035)); // dos pics de la mateixa carta
  };
}

// Xarxa → punts. Serveix igual dins del worker i als tests de Node.
export async function loadNet(wasm, weights) {
  const { instance: { exports: x } } = await WebAssembly.instantiate(wasm, {});
  const h = new Uint16Array(weights), f = new Float32Array(x.memory.buffer, x.weights(), h.length);
  for (let i = 0; i < h.length; i++) { const s = h[i] >> 15 ? -1 : 1, e = (h[i] >> 10) & 31, m = h[i] & 1023; f[i] = e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * 2 ** -14 * (m / 1024); }
  const N = 320, G = 80;
  const heat = rgba => { const p = new Float32Array(x.memory.buffer, x.input(), 3 * N * N); for (let i = 0, n = N * N; i < n; i++) { p[i] = rgba[i * 4 + 2] / 127.5 - 1; p[n + i] = rgba[i * 4 + 1] / 127.5 - 1; p[2 * n + i] = rgba[i * 4] / 127.5 - 1; } return Float32Array.from(new Float32Array(x.memory.buffer, x.run(), G * G), v => 1 / (1 + Math.exp(-v))); };
  const flip = d => { const o = new Uint8ClampedArray(d.length); for (let y = 0; y < N; y++) for (let k = 0; k < N; k++) for (let c = 0; c < 4; c++) o[(y * N + k) * 4 + c] = d[(y * N + N - 1 - k) * 4 + c]; return o; };
  // rgba de 320×320 → punts de 0 a 1. `fine` mira també la imatge en mirall i en fa la mitjana.
  return (rgba, fine, th = 0.35) => {
    let h = heat(rgba); if (fine) { const q = heat(flip(rgba)); h = h.map((v, i) => { const y = (i / G) | 0, k = i % G; return (v + q[y * G + G - 1 - k]) / 2; }); }
    const at = (a, b) => (a < 0 || b < 0 || a >= G || b >= G ? 0 : h[b * G + a]), out = [];
    for (let y = 0; y < G; y++) for (let k = 0; k < G; k++) {
      const v = h[y * G + k]; if (v < th) continue; let top = true;
      for (let j = -1; j <= 1 && top; j++) for (let i = -1; i <= 1; i++) if ((i || j) && (at(k + i, y + j) > v || (at(k + i, y + j) === v && (j < 0 || (!j && i < 0))))) { top = false; break; }
      if (top) out.push({ x: (k + .5) / G, y: (y + .5) / G, v });
    }
    return out;
  };
}

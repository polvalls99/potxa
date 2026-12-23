let ac, on = true;
export const sound = {
  get on() { return on; }, set on(v) { on = v; },
  unlock() { try { ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume(); } catch { /* sense so */ } },
  tone(f, t = 0, d = .12, v = .12, type = 'triangle') {
    if (!on || !ac || ac.state !== 'running') return; const o = ac.createOscillator(), a = ac.createGain(), s = ac.currentTime + t;
    o.type = type; o.frequency.value = f; a.gain.setValueAtTime(0, s); a.gain.linearRampToValueAtTime(v, s + .008); a.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(a).connect(ac.destination); o.start(s); o.stop(s + d + .02);
  },
  coin() { this.tone(988); this.tone(1319, .07, .22); }, knock() { this.tone(190, 0, .09, .2, 'sine'); this.tone(150, .05, .09, .14, 'sine'); },
  deal() { [523, 659, 784].forEach((f, i) => this.tone(f, i * .09, .2)); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, i * .13, .32, .14)); },
};

// ——— Música: una guitarra feta aquí mateix, corda a corda. No es descarrega res.
const hz = n => 440 * 2 ** ((n - 69) / 12), BPM = 100, STEP = 60 / BPM / 2; // corxeres
const CH = { Am: [45, 57, 60, 64, 69], G: [43, 55, 59, 62, 67], F: [41, 53, 57, 60, 65], E: [40, 56, 59, 64, 68], Dm: [38, 57, 62, 65, 69], C: [48, 55, 60, 64, 67] };
const FORM = ['Am', 'G', 'F', 'E', 'Am', 'G', 'F', 'E', 'Dm', 'Am', 'E', 'Am', 'F', 'C', 'E', 'E'];
const ARP = [[0, 3, 2, 4, 1, 3, 2, 3], [0, 2, 3, 4, 3, 2, 1, 2]]; // quina corda toca a cada corxera
const TUNE = { // compàs: [corxera, nota, durada en corxeres]
  4: [[0, 76, 3], [3, 74, 1], [4, 72, 2], [6, 71, 2]], 5: [[0, 74, 3], [3, 72, 1], [4, 71, 4]], 6: [[0, 72, 2], [2, 71, 2], [4, 69, 2], [6, 65, 2]], 7: [[0, 68, 3], [3, 71, 1], [4, 76, 4]],
  8: [[0, 77, 2], [2, 76, 1], [3, 74, 3], [6, 69, 2]], 9: [[0, 76, 2], [2, 74, 1], [3, 72, 5]], 10: [[0, 71, 1], [1, 72, 1], [2, 74, 2], [4, 71, 2], [6, 68, 2]], 11: [[0, 69, 6]], 14: [[0, 80, 2], [2, 77, 1], [3, 76, 3], [6, 74, 2]], 15: [[0, 76, 1], [1, 74, 1], [2, 72, 1], [3, 71, 1], [4, 68, 4]],
};
const strings = new Map();
function pluck(ctx, n) { // corda polsada (Karplus-Strong)
  const k = n + '@' + ctx.sampleRate; if (strings.has(k)) return strings.get(k);
  const sr = ctx.sampleRate, P = sr / hz(n) - .5, N = Math.floor(P), fr = P - N, len = Math.floor(sr * 1.9), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0), damp = n < 50 ? .4985 : n > 70 ? .4965 : .4978;
  let z = 0; for (let i = 0; i <= N; i++) { z += .55 * (Math.random() * 2 - 1 - z); d[i] = z; } // pua suau
  const at = i => d[i - N] * (1 - fr) + (i - N - 1 >= 0 ? d[i - N - 1] : 0) * fr; for (let i = N + 1; i < len; i++) d[i] = damp * (at(i) + at(i - 1));
  let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < len; i++) d[i] *= Math.min(1, (len - i) / (sr * .3)) / m; strings.set(k, b); return b;
}
let clap;
function hit(ctx, out, t, v) { if (!clap || clap.sampleRate !== ctx.sampleRate) { clap = ctx.createBuffer(1, ctx.sampleRate * .09, ctx.sampleRate); const d = clap.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 9); } const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = .9; s.buffer = clap; a.gain.value = v; s.connect(f).connect(a).connect(out); s.start(t); }
function note(ctx, out, t, n, v, len = 1.6) { const s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = pluck(ctx, n); a.gain.setValueAtTime(v, t); a.gain.setValueAtTime(v, t + len * .8); a.gain.linearRampToValueAtTime(0, t + len); s.connect(a).connect(out); s.start(t); s.stop(t + len + .02); }
export function bar(ctx, out, i, t) { // un compàs de la cançó
  const k = i % 16, c = CH[FORM[k]], p = ARP[k % 2];
  for (let s = 0; s < 8; s++) { const at = t + (s + (s % 2 ? .08 : 0)) * STEP; note(ctx, out, at, c[p[s]], s ? .2 + (s === 4 ? .05 : 0) : .42); if (i >= 4 && (s === 2 || s === 6 || (s === 5 && k % 4 === 3))) hit(ctx, out, at, s === 5 ? .1 : .2); }
  note(ctx, out, t + 4 * STEP, c[0] + (k % 2 ? 0 : 7), .26); if (i >= 4) for (const [s, n, l] of TUNE[k] || []) note(ctx, out, t + s * STEP, n, .36, Math.min(1.8, l * STEP + .25));
}
export const BAR = STEP * 8;
let bus, tm, nx = 0, bi = 0, lv = 1;
export const music = {
  want: false, get on() { return !!tm; },
  // `level`: 1 a la portada i a la sala, més fluixa mentre es juga
  start() { this.want = true; sound.unlock(); if (tm || !ac) return; bus = ac.createGain(); bus.gain.value = 0; bus.connect(ac.destination); bus.gain.linearRampToValueAtTime(.9 * lv, ac.currentTime + .8); nx = ac.currentTime + .12; bi = 0; const go = () => { if (ac.state !== 'running') return; if (nx < ac.currentTime - .1) nx = ac.currentTime + .1; while (nx < ac.currentTime + 1.2) { bar(ac, bus, bi++, nx); nx += BAR; } }; tm = setInterval(go, 250); go(); },
  stop(keep) { if (!keep) this.want = false; if (!tm) return; clearInterval(tm); tm = null; const b = bus; b.gain.cancelScheduledValues(ac.currentTime); b.gain.setTargetAtTime(0, ac.currentTime, .12); setTimeout(() => b.disconnect(), 900); },
  level(v) { if (v === lv) return; lv = v; if (tm) { bus.gain.cancelScheduledValues(ac.currentTime); bus.gain.setTargetAtTime(.9 * lv, ac.currentTime, .6); } },
};
document.addEventListener('visibilitychange', () => { if (document.hidden) music.stop(true); else if (music.want) music.start(); });

let ac, on = true, out; try { on = localStorage['potxa.so'] !== '0'; } catch { /* sense memòria */ }
const soroll = {};
function noise() { const k = ac.sampleRate; if (!soroll[k]) { const b = soroll[k] = ac.createBuffer(1, k, k), d = b.getChannelData(0); for (let i = 0; i < k; i++) d[i] = Math.random() * 2 - 1; } return soroll[k]; }
// Els sons, tots fets aquí. La idea: fusta i cartó, mai pitos. Curts i fluixos, i cada un vol dir una cosa.
export const sound = {
  get on() { return on; }, set on(v) { on = v; try { localStorage['potxa.so'] = v ? '1' : '0'; } catch { /* res */ } },
  unlock() { try { if (!ac) { ac = new AudioContext(); ac.onstatechange = () => dispatchEvent(new Event('potxa:draw')); } if (ac.state !== 'running') ac.resume()?.catch?.(() => {}); } catch { /* sense so */ } },
  // El navegador no deixa sonar res fins que es toca la pàgina: cal dir-ho, perquè des del sofà no es nota
  get locked() { return on && (!ac || ac.state !== 'running'); },
  get ok() { if (!on || !ac || ac.state !== 'running') return false; if (!out) { out = ac.createGain(); out.gain.value = 1.9; const k = ac.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 6; out.connect(k).connect(ac.destination); } return true; },
  // làmina de marimba
  lam(f, t = 0, v = .22, d = .5) { if (!this.ok) return; const s = ac.currentTime + t; for (const [m, a, l] of [[1, 1, 1], [3.93, .28, .3], [9.6, .09, .12]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v * a, s + .004); g.gain.exponentialRampToValueAtTime(.0001, s + d * l); o.connect(g).connect(out); o.start(s); o.stop(s + d * l + .03); } },
  // fregadís de cartó
  frec(t = 0, v = .3, f = 2600, d = .09, Q = .8, to = f) { if (!this.ok) return; const s = ac.currentTime + t, b = ac.createBufferSource(), p = ac.createBiquadFilter(), g = ac.createGain(); b.buffer = noise(); p.type = 'bandpass'; p.Q.value = Q; p.frequency.setValueAtTime(f, s); p.frequency.exponentialRampToValueAtTime(to, s + d); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + d * .12); g.gain.exponentialRampToValueAtTime(.0001, s + d); b.connect(p).connect(g).connect(out); b.start(s, Math.random() * .5, d + .05); },
  cop(f = 160, t = 0, v = .3, d = .12) { if (!this.ok) return; const s = ac.currentTime + t, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f * 1.7, s); o.frequency.exponentialRampToValueAtTime(f, s + .03); g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(g).connect(out); o.start(s); o.stop(s + d + .02); },
  carta(t = 0, v = .3) { this.frec(t, v * 1.5, 1500, .11, .7, 4200); this.cop(150, t + .07, v * .5, .07); },
  coin() { this.carta(); this.lam(880, .06, .13, .35); }, // cau una carta amb punts
  nou() { this.lam(523, 0, .16); this.lam(784, .09, .16); }, // entra algú
  toc(n = 0) { this.cop(200, 0, .3, .1); this.frec(0, .12, 1900, .04); this.lam([262, 294, 330, 392, 440, 523, 587, 659, 784][Math.min(8, n)], .02, .26, .45); }, // demana: com més bases, més agut
  barreja(t = 0) { for (let i = 0; i < 20; i++) this.frec(t + .55 * (1 - (1 - i / 20) ** 1.7), .1 + i * .006, 2000 + i * 90, .028, 1.2); this.carta(t + .72, .34); }, // es reparteix
  jugueu() { this.lam(392, 0, .17); this.lam(587, .11, .18, .6); }, // ja ha demanat tothom
  clavada(i = 0, t = 0) { const f = 523 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][i % 8] / 12); this.lam(f, t, .2, .55); this.lam(f * 1.5, t + .07, .17, .6); },
  falla(t = 0) { this.cop(98, t, .34, .2); this.lam(155.6, t, .15, .3); this.lam(146.8, t + .09, .13, .35); },
  lider() { [659, 784, 988, 1319].forEach((f, i) => this.lam(f, i * .075, .16, .7)); }, // canvia qui va primer
  teu() { this.lam(659, 0, .2, .5); this.lam(880, .12, .2, .6); }, // et toca (al mòbil)
  no() { this.cop(120, 0, .35, .09); this.cop(105, .12, .35, .11); }, // no es pot
  redoble() { for (let i = 0; i < 34; i++) this.frec(i * .042, .05 + i * .006, 900 + (i % 2) * 260, .05, .6); this.cop(82, 1.46, .5, .4); this.lam(392, 1.46, .2, .8); this.lam(784, 1.46, .14, .9); }, // última ronda
  deal() { this.barreja(); }, knock() { this.toc(); },
  win() { const n = [[523, 0], [659, .13], [784, .26], [1047, .4], [784, .6], [1047, .74], [1319, .9]]; for (const [f, t] of n) { this.lam(f, t, .2, .9); this.lam(f / 2, t, .14, .9); } [1047, 1319, 1568, 2093].forEach((f, i) => this.lam(f, 1.15 + i * .05, .13, 1.6)); this.cop(82, 1.15, .4, .5); },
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
  want: false, ok: true, get on() { return !!tm; },
  // Només sona mentre es prepara la partida: en començar s'apaga a poc a poc, i torna si es torna a la sala
  permet(v) { if (v === this.ok) return; this.ok = v; if (!v) this.stop(true, .5); else if (this.want && !document.hidden) this.start(); },
  // `level`: 1 a la portada i a la sala, més fluixa mentre es juga
  start() { this.want = true; sound.unlock(); if (tm || !ac || !this.ok) return; bus = ac.createGain(); bus.gain.value = 0; bus.connect(ac.destination); bus.gain.linearRampToValueAtTime(.9 * lv, ac.currentTime + .8); nx = ac.currentTime + .12; bi = 0; const go = () => { if (ac.state !== 'running') return; if (nx < ac.currentTime - .1) nx = ac.currentTime + .1; while (nx < ac.currentTime + 1.2) { bar(ac, bus, bi++, nx); nx += BAR; } }; tm = setInterval(go, 250); go(); },
  stop(keep, t = .12) { if (!keep) this.want = false; if (!tm) return; clearInterval(tm); tm = null; const b = bus; b.gain.cancelScheduledValues(ac.currentTime); b.gain.setTargetAtTime(0, ac.currentTime, t); setTimeout(() => b.disconnect(), t * 5000 + 900); },
  level(v) { if (v === lv) return; lv = v; if (tm) { bus.gain.cancelScheduledValues(ac.currentTime); bus.gain.setTargetAtTime(.9 * lv, ac.currentTime, .6); } },
};
document.addEventListener('visibilitychange', () => { if (document.hidden) music.stop(true); else if (music.want) music.start(); });

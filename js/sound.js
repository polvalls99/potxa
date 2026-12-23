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

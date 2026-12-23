// Estat compartit sense servidor: un mapa clau → [valor, instant, dispositiu].
// Guanya sempre l'escriptura més nova, així que és igual en quin ordre arribin els missatges
// o si un mòbil s'adorm i torna: tothom acaba amb el mateix.
export class Store {
  constructor(dev) { this.dev = dev; this.m = new Map(); this.subs = new Set(); this.clock = 0; this.onLocal = null; this._h = null; }
  get = k => { const e = this.m.get(k); return e ? e[0] : undefined; };
  keys(prefix) { return [...this.m.keys()].filter(k => k.startsWith(prefix)); }
  tick() { this.clock = Math.max(this.clock + 1, Date.now()); return this.clock; }
  set(obj) {
    const d = {}, t = this.tick();
    for (const [k, v] of Object.entries(obj)) {
      if (JSON.stringify(this.get(k)) === JSON.stringify(v)) continue;
      d[k] = [v, t, this.dev]; this.m.set(k, d[k]);
    }
    if (Object.keys(d).length) { this._h = null; this.onLocal?.(d); this.emit(); }
  }
  // Valors de sortida: qualsevol dada de debò que arribi després hi passa per sobre.
  seed(obj) { for (const [k, v] of Object.entries(obj)) if (!this.m.has(k)) this.m.set(k, [v, 1, this.dev]); this._h = null; this.onLocal?.(Object.fromEntries(Object.keys(obj).map(k => [k, this.m.get(k)]))); this.emit(); }
  static ok(e) { return Array.isArray(e) && e.length === 3 && Number.isFinite(e[1]) && typeof e[2] === 'string'; }
  merge(d, quiet) {
    let ch = false;
    for (const [k, e] of Object.entries(d || {})) {
      if (!Store.ok(e) || e[1] > 1e15) continue; // un aparell amb l'hora malament també compta: mana l'ordre, no el rellotge
      const c = this.m.get(k);
      if (c && (c[1] > e[1] || (c[1] === e[1] && c[2] >= e[2]))) continue;
      this.m.set(k, e); this.clock = Math.max(this.clock, e[1]); ch = true;
    }
    if (ch) { this._h = null; if (!quiet) this.emit(); }
    return ch;
  }
  // Només la partida en curs: les acabades ja viuen a hist:*
  live(k) { const g = this.get('game')?.id, m = /^(b|w|k|f|t|end):([^:]+)/.exec(k); return !m || m[2] === g; }
  dump() { const o = {}; for (const [k, e] of this.m) if (this.live(k)) o[k] = e; return o; }
  hash() {
    if (this._h !== null) return this._h;
    let a = 0, n = 0;
    for (const [k, e] of this.m) if (this.live(k)) {
      let h = 2166136261; const s = k + e[1] + e[2];
      for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
      a = (a + (h >>> 0)) >>> 0; n++;
    }
    return (this._h = n + '.' + a.toString(36));
  }
  sub(f) { this.subs.add(f); return () => this.subs.delete(f); }
  emit() { for (const f of this.subs) f(); }
}

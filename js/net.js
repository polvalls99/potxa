// Connexió en directe. La web és estàtica (GitHub Pages), així que els missatges passen per
// servidors públics de missatgeria (MQTT). Se'n fan servir quatre alhora: si en cau un, no es nota.
// Tot va xifrat amb una clau que surt del codi de sala.
import mqtt from '../vendor/mqtt.esm.js';

const PUBLIC = ['wss://mqtt.eclipseprojects.io:443/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const BROKERS = () => { const q = local && new URLSearchParams(location.search).get('broker'); return q ? q.split(',') : PUBLIC; };
// ?prova: aquesta pestanya fa veure que és un altre aparell (sense drecera entre pestanyes i amb memòria a part).
const PROVA = new URLSearchParams(location.search).has('prova'), PRE = PROVA ? 'potxa.prova.' : 'potxa.';
const te = new TextEncoder(), td = new TextDecoder();

export const ALPHA = 'ABCDEFGHJKLMNPQRTUVWXY346789';
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(5))].map(v => ALPHA[v % ALPHA.length]).join('');
export const cleanCode = s => String(s || '').toUpperCase().replace(/O/g, 'Q').replace(/[^A-Z0-9]/g, '').slice(0, 5);

async function derive(code) {
  // Derivació lenta expressament: així no surt a compte provar codis un per un per llegir els missatges d'altri.
  const base = await crypto.subtle.importKey('raw', te.encode(code), 'PBKDF2', false, ['deriveBits']);
  const b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode('potxa/2'), iterations: 300000 }, base, 384));
  const key = await crypto.subtle.importKey('raw', b.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { key, topic: 'potxa2/' + [...b.slice(32)].map(v => v.toString(16).padStart(2, '0')).join('') };
}

export class Net {
  constructor(code, store, me) {
    Object.assign(this, { code, store, me, peers: new Map(), clients: [], up: 0, subs: new Set(), synced: false });
    store.onLocal = d => { this.send({ k: 'd', e: d }); this.saveSoon(); this.snapSoon(); };
    this.ready = this.start();
  }
  async start() {
    const { key, topic } = await derive(this.code);
    if (this.dead) return;
    this.key = key; this.topic = topic;
    if (window.BroadcastChannel && !PROVA) { this.bc = new BroadcastChannel(topic); this.bc.onmessage = e => this.recv(e.data); }
    this.clients = BROKERS().map(url => {
      const c = mqtt.connect(url, { protocolVersion: 4, clean: true, keepalive: 25, reconnectPeriod: 2500, connectTimeout: 9000, clientId: 'potxa_' + Math.random().toString(36).slice(2, 12), queueQoSZero: false, resubscribe: false });
      c.on('connect', () => c.subscribe([topic + '/d', topic + '/s', topic + '/b'], { qos: 0 }, () => { this.count(); this.hello(true); this.snapSoon(); if (this.deck) this.send({ k: 'b', d: this.deck }, true); }));
      c.on('message', async (_, p) => this.recv(await this.open(p)));
      for (const e of ['close', 'offline', 'error']) c.on(e, () => this.count());
      return c;
    });
    this.hello(true);
    this.beat = setInterval(() => { this.hello(); this.prune(); }, 6000);
    this.wake = () => { if (document.visibilityState === 'visible') { this.clients.forEach(c => !c.connected && c.reconnect()); this.hello(true); } };
    document.addEventListener('visibilitychange', this.wake); addEventListener('online', this.wake); addEventListener('pageshow', this.wake);
    // En tancar la pestanya, s'avisa a l'instant (ja xifrat, que després no hi ha temps).
    const bye = await this.seal({ k: 'x', f: this.me.id }); this.gone = () => { this.desa(); this.bc?.postMessage({ k: 'x', f: this.me.id }); for (const c of this.clients) if (c.connected) c.publish(this.topic + '/d', bye, { qos: 0 }); }; addEventListener('pagehide', this.gone);
  }
  count() { const n = this.clients.filter(c => c.connected).length; if (n !== this.up) { this.up = n; this.note(); } }
  async seal(o) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const b = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, te.encode(JSON.stringify(o))));
    const out = new Uint8Array(12 + b.length); out.set(iv); out.set(b, 12); return out;
  }
  async open(p) {
    try { const u = new Uint8Array(p); return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, this.key, u.slice(12)))); } catch { return null; }
  }
  async send(o, retain) {
    if (!this.key || this.dead) return;
    o.f = this.me.id;
    this.bc?.postMessage(o);
    const p = await this.seal(o);
    for (const c of this.clients) if (c.connected) c.publish(this.topic + (retain ? (o.k === 'b' ? '/b' : '/s') : '/d'), p, { qos: 0, retain: !!retain });
  }
  hello(ask) { this.send({ k: 'h', h: this.store.hash(), i: this.me.info(), a: ask ? 1 : 0 }); }
  recv(o) {
    if (!o || o.f === this.me.id || this.dead) return;
    if (o.k === 'd' || o.k === 's') {
      const ch = this.store.merge(o.e);
      if (o.k === 's') this.synced = true;
      if (ch) this.saveSoon();
    } else if (o.k === 'h') {
      const isNew = !this.peers.has(o.f);
      this.peers.set(o.f, { ...o.i, t: Date.now() });
      if (isNew || o.a) this.note();
      if (o.a || isNew) this.hello();
      if (o.h !== this.store.hash() && this.store.m.size) {
        clearTimeout(this.fix);
        this.fix = setTimeout(() => this.send({ k: 's', e: this.store.dump() }), 60 + Math.random() * 350);
      }
      this.note();
    } else if (o.k === 'b') this.onDeck?.(o.d);
    else if (o.k === 'gq' || o.k === 'g') this.onHist?.(o);
    else if (o.k === 'bq') this.onAsk?.(o.t);
    else if (o.k === 'f' || o.k === 'fq') this.onFoto?.(o);
    else if (o.k === 'c') this.onCast?.(o); // el que algú està comptant amb la càmera, només per ensenyar-ho a la tele
    else if (o.k === 'r') { if (this.vistes?.includes(o.n)) return; this.vistes = [o.n, ...(this.vistes ?? [])].slice(0, 20); this.onOrdre?.(o.o); } // el comandament de la tele; arriba per cada servidor i només compta un cop
    else if (o.k === 'x') { this.peers.delete(o.f); this.note(); }
  }
  sendDeck(d) { this.deck = d; if (this.up) this.send({ k: 'b', d }, true); }
  // Còpia que es queda al servidor: qui entri més tard rep la partida encara que no hi hagi ningú.
  snapSoon() { clearTimeout(this.sn); if (this.store.m.size) this.sn = setTimeout(() => this.send({ k: 's', e: this.store.dump() }, true), 700); }
  desa() { if (!this.esborrany) save(this.code, this.store); } // la sala de la portada no es desa fins que hi entra algú
  saveSoon() { clearTimeout(this.sv); this.sv = setTimeout(() => this.desa(), 150); }
  prune() { let c = false; for (const [k, p] of this.peers) if (Date.now() - p.t > 20000) { this.peers.delete(k); c = true; } if (c) this.note(); }
  sub(f) { this.subs.add(f); return () => this.subs.delete(f); }
  note() { for (const f of this.subs) f(); }
  close() {
    this.send({ k: 'x' }); this.desa(); this.dead = true; clearInterval(this.beat); clearTimeout(this.sn); clearTimeout(this.fix);
    document.removeEventListener('visibilitychange', this.wake); removeEventListener('online', this.wake); removeEventListener('pageshow', this.wake); removeEventListener('pagehide', this.gone);
    setTimeout(() => { this.clients.forEach(c => c.end(true)); this.bc?.close(); }, 200);
  }
}

// ——— Còpia al dispositiu
export const mem = {
  get(k, d) { try { const v = localStorage.getItem(PRE + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch { /* ple o bloquejat */ } },
  del(k) { try { localStorage.removeItem(PRE + k); } catch { /* res */ } },
};
export function save(code, store) {
  if (!store.m.size) return;
  mem.set('sala.' + code, store.dump());
  const l = mem.get('sales', []).filter(s => s.code !== code);
  l.unshift({ code, t: Date.now() });
  l.splice(6).forEach(s => mem.del('sala.' + s.code));
  mem.set('sales', l);
}
export const load = (code, store) => store.merge(mem.get('sala.' + code, null), true);

// html i svg de lit, però traduint el text de cada plantilla i els textos que s'hi posen. En català no fa res.
import { html as H, svg as S } from '../vendor/lit.js'; export * from '../vendor/lit.js';
import { idioma, tr, _troba } from './idioma.js';
const M = '\u0001', TAG = /<!--[\s\S]*?-->|<\/?[a-zA-Z](?:[^>"']|"[^"]*"|'[^']*')*>/g, AT = /(\s(?:aria-label|title|placeholder|alt)=")([^"]*)(")/g, memo = new WeakMap();
const frase = x => { const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(x), k = m[2].replace(/\s+/g, ' ').replaceAll(M, '{}'); if (!/\p{L}/u.test(k)) return x; const v = _troba(k); return v === undefined ? x : m[1] + v.replaceAll('{}', M) + m[3]; };
function prepara(s) {
  const l = idioma(), c = memo.get(s) ?? {}; if (c[l]) return c[l]; memo.set(s, c);
  const j = s.join(M), text = []; let out = '', at = 0, n = 0; const compta = (x, si) => { for (const ch of x) if (ch === M) text[n++] = si; };
  for (const m of j.matchAll(TAG)) { const x = j.slice(at, m.index); compta(x, true); out += frase(x); const g = m[0]; let a = 0; for (const q of g.matchAll(AT)) { compta(g.slice(a, q.index), false); compta(q[0], true); a = q.index + q[0].length; } compta(g.slice(a), false); out += g.replace(AT, (_, i, v, f) => i + frase(v) + f); at = m.index + g.length; }
  const x = j.slice(at); compta(x, true); out += frase(x); const p = out.split(M); if (p.length !== s.length) return (c[l] = { s, text }); p.raw = p; return (c[l] = { s: p, text });
}
const fa = f => (s, ...v) => { if (idioma() === 'ca') return f(s, ...v); const p = prepara(s); return f(p.s, ...v.map((x, i) => (p.text[i] ? tr(x) : x))); };
export const html = fa(H), svg = fa(S);

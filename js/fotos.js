// Les cares. A l'estat compartit només hi va una clau curta; la foto (200×200) es passa d'aparell a aparell quan algú la demana i no es queda a cap servidor.
import { mem } from './net.js';
const OK = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/, MAX = 40000;
const F = new Map(); for (const [k, d] of mem.get('fotos', [])) F.set(k, d);
const clau = d => { let a = 2166136261, b = 5381; for (let i = 0; i < d.length; i++) { a = Math.imul(a ^ d.charCodeAt(i), 16777619); b = Math.imul(b, 33) ^ d.charCodeAt(i); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const desa = () => mem.set('fotos', [...F].slice(-24));
export const foto = k => (k ? F.get(k) : undefined);
export function guarda(d) { const k = clau(d); F.delete(k); F.set(k, d); desa(); return k; }
// Missatges: { k: 'fq', l: [claus que em falten] } i { k: 'f', h: clau, d: foto }
const dites = new Map();
export function rep(o, send, nova) {
  if (o.k === 'f') { dites.set(o.h, Date.now()); if (typeof o.d === 'string' && o.d.length < MAX && OK.test(o.d) && clau(o.d) === o.h && !F.has(o.h)) { guarda(o.d); nova(); } }
  else if (Array.isArray(o.l)) for (const h of o.l.slice(0, 8)) if (F.has(h)) setTimeout(() => { if (Date.now() - (dites.get(h) ?? 0) > 1500) { dites.set(h, Date.now()); send({ k: 'f', h, d: F.get(h) }); } }, Math.random() * 500); // que no responguin tots alhora
}
// D'un fitxer a una imatge manejable, ja dreta
export async function obre(file) {
  const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 1000 / Math.min(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close?.(); return c;
}
// Retall rodó: z = ampliació, (x, y) = centre, de 0 a 1
export function retalla(c, z, x, y) { const s = Math.min(c.width, c.height) / z, o = document.createElement('canvas'); o.width = o.height = 200; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, 200, 200); g.drawImage(c, x * c.width - s / 2, y * c.height - s / 2, s, s, 0, 0, 200, 200); return o.toDataURL('image/jpeg', .82); }

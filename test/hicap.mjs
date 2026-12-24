// A cada pas de la partida, res del que s'ha de tocar no pot quedar tallat ni amagat, a cap mida de mòbil
import { createRequire } from 'node:module'; import assert from 'node:assert/strict';
const { chromium } = createRequire(process.env.DEPS + '/')('playwright-core');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), U = 'http://localhost:8100/?broker=ws://localhost:8101', OUT = process.env.OUT;
// Amb les barres del navegador posades: iPhone SE, 13 mini, 13-15, Plus, Pro Max, i Androids
const SZ = [[320, 454], [360, 560], [375, 548], [375, 629], [390, 655], [390, 664], [393, 670], [412, 730], [430, 750], [390, 844]];
const mals = []; let k = 0;
for (const estil of (process.env.ESTILS || 'blocs,tinta,tapet').split(',')) for (const n of (process.env.N || '3,5,8').split(',').map(Number)) {
  const p = await b.newPage({ viewport: { width: 390, height: 655 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); p.on('pageerror', e => mals.push(String(e)));
  const c = Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRTUVWXY346789'[Math.random() * 28 | 0]).join('');
  await p.goto(U + '#tv/' + c); await p.waitForSelector('.lob'); await p.evaluate(([n, estil]) => { const r = window.__potxa.room; r.store.set({ estil }); r.setCfg({ rondes: 0 }); for (const x of ['Pol', 'Irene', 'Nil', 'Àvia Montserrat', 'Tieta', 'Quim', 'Bernat Ferrer', 'Núria'].slice(0, n)) r.addPlayer(x); }, [n, estil]); await p.waitForTimeout(500);
  await p.goto(U + '&x=1#' + c); await p.click('text=Un sol mòbil per a tots'); await p.click('text=Comença la partida'); await p.waitForSelector('.pad');
  const mira = async pas => { for (const [w, h] of SZ) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(40);
    const r = await p.evaluate(() => { const m = document.querySelector('.ph main'), M = m.getBoundingClientRect(); return { sobra: m.scrollHeight - m.clientHeight, tall: [...m.querySelectorAll('.pas button')].filter(e => { const q = e.getBoundingClientRect(); return q.bottom > M.bottom + 1 || q.top < M.top - 1; }).map(e => e.textContent.trim().slice(0, 18)) }; });
    if (r.tall.length || r.sobra > 1) mals.push(`${estil} ${n}j ${w}x${h} ${pas}: sobren ${r.sobra}, tallat: ${r.tall}`);
    if (OUT && ((w === 390 && h === 655) || h === 454)) await p.screenshot({ path: `${OUT}/${estil}-${n}-${pas}-${h}.png` }); } };
  const N = await p.evaluate(() => window.__potxa.room.G.round.cards ? 1 : 0); assert.ok(N);
  for (let r = 0; r < 14; r++) {
    const c = await p.evaluate(() => { const { room } = window.__potxa; return room.G?.over ? null : room.G.round.cards; }); if (!c) break;
    const veu = r === 2 || r === 7 || (n === 3 && c === 12);
    if (veu) await mira('demana' + c);
    await p.evaluate(() => { const { room } = window.__potxa, o = room.G.round; const T = [...o.turn]; T.forEach((q, i) => { for (const v of [i ? 0 : 1, 1, 0, 2]) { room.bid(q, v); if (room.G.round.bids[q] != null) break; } }); }); await p.waitForTimeout(120);
    if (veu) await mira('juga' + c);
    await p.evaluate(() => window.__potxa.room.finish()); await p.waitForTimeout(120); if (veu) await mira('bases' + c);
    await p.evaluate(() => { const { room } = window.__potxa, R = room.G.round, T = R.turn; const w = {}; let q = R.cards; T.forEach((x, i) => { w[x] = i === T.length - 1 ? q : Math.min(q, R.bids[x]); q -= w[x]; }); room.setCount(w); }); await p.waitForTimeout(150);
    for (let g = 0; g < n; g++) { const te = await p.evaluate(() => !!document.querySelector('.tally')); if (!te) break; if (veu && g < 2) await mira('punts' + c + '.' + g); await p.evaluate(() => document.querySelector('.pas .pri').click()); await p.waitForTimeout(120); k++; }
  }
  await p.close();
}
console.log(mals.length ? mals.slice(0, 60).join('\n') + `\n${mals.length} MAL` : `OK (${k} comptatges)`); await b.close(); process.exit(mals.length ? 1 : 0);

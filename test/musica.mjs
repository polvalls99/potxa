// La música només sona mentre es prepara la partida. Els efectes de so no es toquen.
import { createRequire } from 'node:module'; import assert from 'node:assert/strict';
const { chromium } = createRequire(process.env.DEPS + '/')('playwright-core'); const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errs = []; p.on('pageerror', e => errs.push(e.message));
const st = () => p.evaluate(async () => { const { music, sound } = await import('./js/sound.js'); return [music.on, music.want, sound.on]; }), G = f => p.evaluate(f);
await p.goto('http://localhost:8100/?broker=ws://localhost:8101'); await p.click('text=Obre una sala'); await p.waitForSelector('.lob'); await p.click('.logo'); await p.waitForTimeout(400); assert.deepEqual(await st(), [true, true, true], 'a la sala sona');
await G(() => { const r = window.__potxa.room; r.addPlayer('A'); r.addPlayer('B'); r.start(); }); await p.waitForTimeout(400); assert.deepEqual(await st(), [false, true, true], 'jugant, no');
await p.mouse.click(400, 300); await p.keyboard.press('m'); await p.waitForTimeout(300); assert.deepEqual(await st(), [false, true, true], 'ni tocant la pantalla'); assert.equal(await p.locator('.tools [title*="música"]').count(), 0);
await G(() => document.dispatchEvent(new Event('visibilitychange'))); assert.equal((await st())[0], false);
await G(() => window.__potxa.room.toLobby()); await p.waitForTimeout(400); assert.equal((await st())[0], true, 'torna a la sala');
await p.keyboard.press('m'); await p.waitForTimeout(200); assert.deepEqual((await st()).slice(0, 2), [false, false]);
assert.deepEqual(errs, []); console.log('OK'); await b.close(); process.exit(0);

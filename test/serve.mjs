// Servidor de proves: la web i un servidor de missatges local. NODE_PATH amb aedes i ws.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const req = createRequire(process.env.DEPS + '/'); const A = req('aedes'), { WebSocketServer, createWebSocketStream } = req('ws');
const root = path.resolve(import.meta.dirname, '..'), T = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', wasm: 'application/wasm', woff2: 'font/woff2', webmanifest: 'application/json' };
http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? '' : b); }); }).listen(8100);
const broker = A.Aedes.createBroker ? await A.Aedes.createBroker() : new A.Aedes();
for (const p of [8101, 8102]) { const s = http.createServer(); new WebSocketServer({ server: s, handleProtocols: () => 'mqtt' }).on('connection', (w, q) => broker.handle(createWebSocketStream(w), q)); s.listen(p); }
console.log('a punt');

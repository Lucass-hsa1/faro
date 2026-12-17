// Servidor local do dist com os mesmos cabeçalhos da produção. Uso: node servir.mjs [porta]
import http from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
const { slug } = JSON.parse(await readFile(new URL('../app/projeto.json', import.meta.url))), D = new URL('../app/dist/', import.meta.url).pathname
const T = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' }
http.createServer(async (q, s) => {
  let u = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (!u.startsWith(`/${slug}/`) || u.includes('..')) return s.writeHead(404).end(); u = u.slice(slug.length + 2); if (!u || u.endsWith('/')) u += 'index.html'
  const i = await stat(D + u).catch(() => null); if (!i?.isFile()) return s.writeHead(404).end()
  s.writeHead(200, { 'content-type': T[u.split('.').pop()] ?? 'application/octet-stream', 'content-length': i.size, 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', 'access-control-allow-origin': '*' }); createReadStream(D + u).pipe(s)
}).listen(Number(process.argv[2] ?? 4173), '127.0.0.1')

// Mede download, carga e tempo por foto no Chrome real (WASM). Uso: node navegador.mjs <modelo> <computador|celular>
import http from 'node:http'
import { createReadStream, statSync } from 'node:fs'
import { readFile, writeFile, readdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { MODELOS } from './modelos.mjs'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? '/root/automax-robo-web/node_modules/playwright-core')
const R = new URL('../../', import.meta.url).pathname
const [nome, perfil] = process.argv.slice(2), M = MODELOS[nome]
const tipos = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm', json: 'application/json', png: 'image/png' }
const baixado = {}
const PAG = '<!doctype html><meta charset=utf-8><script type="importmap">{"imports":{"onnxruntime-web/webgpu":"/ort/ort.webgpu.bundle.min.mjs","onnxruntime-web":"/ort/ort.webgpu.bundle.min.mjs","onnxruntime-common":"/ortc/index.js"}}</script><p>ok'
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname)
  const h = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }
  if (u === '/') return s.writeHead(200, { ...h, 'content-type': 'text/html' }).end(PAG)
  const base = { '/t/': 'node_modules/@huggingface/transformers/dist/', '/ort/': 'node_modules/onnxruntime-web/dist/', '/ortc/': 'node_modules/onnxruntime-common/dist/esm/', '/m/': '.cache/modelos/', '/f/': '.cache/teste/' }
  const p = Object.keys(base).find((b) => u.startsWith(b))
  if (!p || u.includes('..')) return s.writeHead(404, h).end()
  const a = R + base[p] + u.slice(p.length)
  try { const t = statSync(a); if (!t.isFile()) throw 0; baixado[u] = t.size; s.writeHead(200, { ...h, 'content-type': tipos[a.split('.').pop()] ?? 'application/octet-stream', 'content-length': t.size }); createReadStream(a).pipe(s) } catch { s.writeHead(404, h).end() }
})
await new Promise((r) => srv.listen(0, '127.0.0.1', r))
const exe = `/root/.cache/ms-playwright/chromium-1254/${(await readdir('/root/.cache/ms-playwright/chromium-1254')).find((d) => d.startsWith('chrome-'))}/chrome`
const b = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu'] })
try {
  const ctx = await b.newContext(perfil === 'celular' ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : {})
  const pg = await ctx.newPage(); pg.on('pageerror', (e) => console.log('erro', e.message)); await pg.goto(`http://127.0.0.1:${srv.address().port}/`)
  if (perfil === 'celular') await (await ctx.newCDPSession(pg)).send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const fotos = JSON.parse(await readFile(R + 'bancada/teste.json')).filter((x) => x.especie).filter((_, i) => i % 40 === 0).slice(0, 8)
  const r = await pg.evaluate(async ({ M, fotos, fios }) => {
    const T = await import('/t/transformers.web.js')
    T.env.allowRemoteModels = false; T.env.allowLocalModels = true; T.env.localModelPath = '/m/'; T.env.useBrowserCache = false
    T.env.backends.onnx.wasm.wasmPaths = '/ort/'; T.env.backends.onnx.wasm.numThreads = fios; T.env.backends.onnx.wasm.proxy = false
    const t0 = performance.now(), proc = await T.AutoProcessor.from_pretrained(M.hub)
    const V = { clip: T.CLIPVisionModelWithProjection, siglip: T.SiglipVisionModel, dino: T.AutoModel }[M.tipo]
    const m = await V.from_pretrained(M.hub, { dtype: M.dtype, device: 'wasm' }), carga = performance.now() - t0, tempos = [], vetores = []
    for (const f of fotos) {
      const i = await T.RawImage.read('/f/' + f.arquivo); const a = performance.now()
      const x = await proc(i), p = performance.now(), o = await m(x), c = performance.now()
      tempos.push({ preparo: p - a, modelo: c - p }); vetores.push({ id: f.id, v: Array.from((o.image_embeds ?? o.pooler_output ?? o.last_hidden_state).data.slice(0, 768)) })
    }
    return { carga, tempos, vetores, isolado: crossOriginIsolated }
  }, { M, fotos, fios: perfil === 'celular' ? 1 : 4 })
  const med = (k) => { const v = r.tempos.slice(1).map((t) => t[k]).sort((a, b) => a - b); return Math.round(v[v.length >> 1]) }
  const tam = (re) => +(Object.entries(baixado).filter(([k]) => re.test(k)).reduce((s, [, v]) => s + v, 0) / 1e6).toFixed(1)
  const linha = { modelo: nome, perfil, modeloMB: tam(/^\/m\//), motorMB: tam(/wasm$/), cargaMs: Math.round(r.carga), primeiraMs: Math.round(r.tempos[0].preparo + r.tempos[0].modelo), preparoMs: med('preparo'), modeloMs: med('modelo'), fios: perfil === 'celular' ? 1 : 4, isolado: r.isolado }
  console.log(JSON.stringify(linha))
  const arq = R + 'bancada/resultados/navegador.json', ant = JSON.parse(await readFile(arq, 'utf8').catch(() => '[]')).filter((x) => !(x.modelo === nome && x.perfil === perfil))
  await writeFile(arq, JSON.stringify([...ant, linha], null, 1))
  await writeFile(R + `.cache/nav-${nome}.json`, JSON.stringify(r.vetores))
} finally { await b.close(); srv.close() }

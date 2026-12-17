// Junta as imagens rotuladas, tira repetidas e sugere o tipo de cada uma (pelúcia, carta...) para revisão humana.
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { env, RawImage, AutoProcessor, AutoTokenizer, CLIPVisionModelWithProjection, CLIPTextModelWithProjection } from '@huggingface/transformers'
const C = new URL('../../.cache/', import.meta.url); env.cacheDir = new URL('modelos/', C).pathname
const esp = JSON.parse(await readFile(new URL('especies.json', C))).slice(0, 151)
const chave = (s) => s.toLowerCase().replace(/[^a-z]/g, '')
const porNome = new Map(esp.map((e) => [chave(e.nome), e.id]))
const alias = { nidoranf: 29, nidoranm: 32, mrmime: 122, farfetchd: 83 }
const unicas = new Map(), semPar = new Set()
for (const s of ['test', 'valid', 'train']) for (const d of await readdir(new URL(`kr/${s}/`, C), { withFileTypes: true })) {
  if (!d.isDirectory()) continue
  const k = chave(d.name), id = porNome.get(k) ?? alias[k]
  if (!id) { semPar.add(d.name); continue }
  for (const f of (await readdir(new URL(`kr/${s}/${encodeURIComponent(d.name)}/`, C))).sort()) {
    const h = f.split('_jpg')[0]; if (!unicas.has(h)) unicas.set(h, { hash: h, id, arq: `kr/${s}/${d.name}/${f}` })
  }
}
const itens = [...unicas.values()]
console.log('únicas', itens.length, 'espécies', new Set(itens.map((i) => i.id)).size, 'sem par', [...semPar])
const H = 'Xenova/clip-vit-base-patch32', TIPOS = { pelucia: 'a photo of a plush toy', brinquedo: 'a photo of a plastic figure toy', carta: 'a pokemon trading card', desenho: 'a hand drawn pencil sketch', cosplay: 'a photo of a person in costume', render: 'a 3d render game screenshot', arte: 'a digital cartoon illustration on white background', pixel: 'pixel art sprite' }
const tok = await AutoTokenizer.from_pretrained(H), T = await CLIPTextModelWithProjection.from_pretrained(H, { dtype: 'q8' })
const n = (v) => { const m = Math.hypot(...v); return Array.from(v, (x) => x / m) }
const te = (await T(tok(Object.values(TIPOS), { padding: 'max_length', truncation: true }))).text_embeds, D = te.dims[1]
const tv = Object.keys(TIPOS).map((_, i) => n(te.data.slice(i * D, (i + 1) * D)))
const proc = await AutoProcessor.from_pretrained(H), V = await CLIPVisionModelWithProjection.from_pretrained(H, { dtype: 'q8' })
const t0 = Date.now()
for (let i = 0; i < itens.length; i += 8) {
  const lote = itens.slice(i, i + 8)
  const e = (await V(await proc(await Promise.all(lote.map((x) => RawImage.read(new URL(x.arq, C).pathname)))))).image_embeds
  lote.forEach((x, j) => {
    const v = n(e.data.slice(j * D, (j + 1) * D)), s = tv.map((t) => 100 * t.reduce((a, b, k) => a + b * v[k], 0)), mx = Math.max(...s)
    const p = s.map((z) => Math.exp(z - mx)), tot = p.reduce((a, b) => a + b); const b = p.indexOf(Math.max(...p))
    x.tipo = Object.keys(TIPOS)[b]; x.conf = +(p[b] / tot).toFixed(3)
  })
  if (i % 800 === 0) console.log(i, Math.round((Date.now() - t0) / 1000) + 's')
}
await writeFile(new URL('triagem.json', C), JSON.stringify(itens))
const c = {}; for (const x of itens) c[x.tipo] = (c[x.tipo] ?? 0) + 1; console.log(c); process.exit()

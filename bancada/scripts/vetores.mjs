// Uso: node vetores.mjs <modelo> <refs|texto|teste>   -> .cache/vetores/<modelo>.<parte>.json
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'
import { env, RawImage, AutoProcessor, AutoTokenizer, AutoModel, CLIPVisionModelWithProjection, CLIPTextModelWithProjection, SiglipVisionModel, SiglipTextModel } from '@huggingface/transformers'
import { MODELOS } from './modelos.mjs'
const C = new URL('../../.cache/', import.meta.url)
env.cacheDir = new URL('modelos/', C).pathname
const [nome, parte] = process.argv.slice(2), M = MODELOS[nome]
const TOTAL = Number(process.env.TOTAL ?? 151)
const lista = JSON.parse(await readFile(new URL('especies.json', C)))
const especies = lista.slice(0, TOTAL)
const norm = (v) => { const n = Math.hypot(...v); return Array.from(v, (x) => +(x / n).toFixed(5)) }
const saida = async (d) => { await mkdir(new URL('vetores/', C), { recursive: true }); await writeFile(new URL(`vetores/${nome}.${parte}.json`, C), JSON.stringify(d)) }

if (parte === 'texto') {
  const tok = await AutoTokenizer.from_pretrained(M.hub)
  const T = M.tipo === 'clip' ? CLIPTextModelWithProjection : SiglipTextModel
  const modelo = await T.from_pretrained(M.hub, { dtype: M.dtypeTexto })
  const FRASES = ['{} pokemon', 'a photo of a {} pokemon plush toy', 'a photo of a {} pokemon figure', 'a drawing of the pokemon {}', 'a {} pokemon card']
  const out = []
  for (const e of especies) {
    const n = e.nome.replace('nidoran-f', 'female nidoran').replace('nidoran-m', 'male nidoran').replace('mr-mime', 'mr. mime').replace('farfetchd', "farfetch'd").replace('-', ' ')
    const entrada = tok(FRASES.map((f) => f.replace('{}', n)), { padding: 'max_length', truncation: true, ...(M.tipo === 'siglip' ? { max_length: 64 } : {}) })
    const r = await modelo(entrada), t = r.text_embeds ?? r.pooler_output, d = t.dims.at(-1)
    const soma = new Float64Array(d)
    for (let i = 0; i < FRASES.length; i++) norm(t.data.slice(i * d, (i + 1) * d)).forEach((x, k) => (soma[k] += x))
    out.push({ id: e.id, v: norm(soma) })
  }
  await saida(out); console.log(nome, parte, out.length); process.exit()
}

const proc = await AutoProcessor.from_pretrained(M.hub)
const V = { clip: CLIPVisionModelWithProjection, siglip: SiglipVisionModel, dino: AutoModel }[M.tipo]
const modelo = await V.from_pretrained(M.hub, { dtype: M.dtype })
async function vetor(png) {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const r = await modelo(await proc(new RawImage(new Uint8ClampedArray(data), info.width, info.height, info.channels)))
  if (M.tipo !== 'dino') return norm((r.image_embeds ?? r.pooler_output).data)
  const h = r.last_hidden_state; return norm(h.data.slice(0, h.dims[2]))
}
// Arte recortada, centralizada num quadrado com folga e fundo liso.
async function arte(arq, fundo, kernel = 'lanczos3') {
  const corte = await sharp(arq).ensureAlpha().trim({ threshold: 5 }).toBuffer()
  return sharp(corte).resize(400, 400, { fit: 'contain', kernel, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extend({ top: 24, bottom: 24, left: 24, right: 24, background: { r: 0, g: 0, b: 0, alpha: 0 } }).flatten({ background: fundo }).png().toBuffer()
}
const out = [], t0 = performance.now()
if (parte === 'refs') {
  for (const e of especies) for (const f of ['oficial', 'home', 'sprite'])
    out.push({ id: e.id, fonte: f, v: await vetor(await arte(new URL(`refs/${f}/${e.id}.png`, C).pathname, '#f4f4f4', f === 'sprite' ? 'nearest' : 'lanczos3')) })
} else {
  const itens = JSON.parse(await readFile(new URL('../teste.json', import.meta.url)))
  for (const it of itens) {
    const bruta = sharp(new URL(`teste/${it.arquivo}`, C).pathname).rotate()
    const buf = await bruta.png().toBuffer(), m = await sharp(buf).metadata(), lado = Math.min(m.width, m.height)
    const q = (l) => sharp(buf).extract({ left: (m.width - l) >> 1, top: (m.height - l) >> 1, width: l, height: l }).png().toBuffer()
    const vs = []
    for (const l of [lado, Math.round(lado * 0.7)]) vs.push(await vetor(await q(l)))
    // foto inteira, com faixas, para não cortar o objeto
    vs.push(await vetor(await sharp(buf).resize(448, 448, { fit: 'contain', background: '#808080' }).png().toBuffer()))
    out.push({ id: it.id, vs })
  }
}
await saida(out); console.log(nome, parte, out.length, ((performance.now() - t0) / 1000).toFixed(1) + 's'); process.exit()

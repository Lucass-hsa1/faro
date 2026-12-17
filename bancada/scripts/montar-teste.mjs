// Monta o conjunto de teste a partir da seleção feita no olho. Imagens ficam em .cache/teste; a lista vai para o git.
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
const C = new URL('../../.cache/', import.meta.url), T = new URL('teste/', C)
await mkdir(T, { recursive: true }); await mkdir(new URL('commons/', C), { recursive: true })
const tri = JSON.parse(await readFile(new URL('triagem.json', C)))
// mesma ordenação da folha de conferência
const folha = (tipo, por) => { const c = {}; return tri.filter((x) => x.tipo === tipo).sort((a, b) => b.conf - a.conf)
  .filter((x) => (c[x.id] = (c[x.id] ?? 0) + 1) <= por).sort((a, b) => a.id - b.id || (a.hash < b.hash ? -1 : 1)) }
const PEL = [0,1,3,4,5,7,8,9,10,11,12,13,15,18,19,26,31,37,39,44,45,48,49,50,51,52,53,58,59,60,62,64,67,68,69,71,75,76,79,80,85,86,87,89,90,91,92,95,96,97,98,99,100,101,102,103,109,112,115,116,117,118,119,120,121,122,124,125,126,128,134,137,138,139,140,141,142,143,144,145,146,147,148,152,153,155,156,157,159,164,165,166,167,168,169,170,171,172,177,178,179,181,182,183,184,185,186,187,188,189,190,191,193,194,195,197,198,199,200,204,205,206,207,208,210,211,212,213,214,215,216,217,218,220,223,224,225,226,227,228,229,230,231,232,233,234,235]
const BRI = [0,1,2,3,4,5,6,8,9,12,13,15,16,17,18,21,22,23,24,26,27,29,30,31,32,33,34,35,36,38,39,40,44,49,50,51,59,60,62,63,65,67,68,69,70,71,74,75,76,77,78,79,80,81,84,85,86,91,92,93,94,96,97,99,100,101]
const DES = [0,1,2,3,5,7]
const out = []
const add = (id, especie, tipo, arquivo, fonte) => out.push({ id, especie, tipo, arquivo, fonte })
const KR = 'https://huggingface.co/datasets/keremberke/pokemon-classification (só uso local; autoria das fotos não informada)'
async function copia(x, tipo) {
  const id = `${tipo}-${x.id}-${createHash('sha1').update(x.hash).digest('hex').slice(0, 6)}`
  // tira as faixas pretas que o conjunto original acrescentou
  const b = await sharp(new URL(x.arq, C).pathname).trim({ background: '#000', threshold: 12 }).png().toBuffer().catch(() => sharp(new URL(x.arq, C).pathname).png().toBuffer())
  await sharp(b).toFile(new URL(`${id}.png`, T).pathname); add(id, x.id, tipo, `${id}.png`, `${KR} ${x.hash}`); return { id, b, x }
}
const fis = []
for (const i of PEL) fis.push(await copia(folha('pelucia', 2)[i], 'pelucia'))
for (const i of BRI) fis.push(await copia(folha('brinquedo', 2)[i], 'brinquedo'))
for (const i of DES) await copia(folha('desenho', 2)[i], 'desenho')
for (const x of folha('carta', 1).filter((_, i) => i % 4 < 2)) await copia(x, 'carta')
// Fotos de coisas que não são Pokémon, com licença aberta
const cand = JSON.parse(await readFile(new URL('candidatas.json', C))).filter((x) => x.grupo.startsWith('nao:') && !x.imagem.endsWith('.gif'))
const creditos = [], naoArq = [], porGrupo = {}
for (const x of cand) {
  if ((porGrupo[x.grupo] = (porGrupo[x.grupo] ?? 0) + 1) > 4) continue // 4 por assunto
  const f = new URL(`commons/${x.id}`, C)
  let b = await readFile(f).catch(() => null)
  if (!b) { const r = await fetch(x.imagem, { headers: { 'User-Agent': 'image-search-benchmark/0.1' } }); if (!r.ok) { console.log('falha', r.status, x.id); await new Promise((s) => setTimeout(s, 8000)); continue }
    b = Buffer.from(await r.arrayBuffer()); await writeFile(f, b); await new Promise((s) => setTimeout(s, 700)) }
  const id = `nao-${x.id}`
  await sharp(b).rotate().png().toFile(new URL(`${id}.png`, T).pathname)
  add(id, null, 'nao-pokemon', `${id}.png`, x.pagina); naoArq.push(b)
  creditos.push({ id, titulo: x.titulo, autor: x.autor, licenca: x.licenca, licencaUrl: x.licencaUrl, pagina: x.pagina })
}
// "Foto ruim": os mesmos objetos físicos, pequenos num fundo real, tortos, tremidos, escuros e com ruído. Determinístico.
const sorte = (s) => parseInt(createHash('sha1').update(s).digest('hex').slice(0, 8), 16) / 2 ** 32
for (const [i, { id, b, x }] of fis.entries()) {
  if (i % 2) continue
  const r = (k) => sorte(id + k), fundo = naoArq[Math.floor(r('f') * naoArq.length)]
  const lado = Math.round(640 * (0.45 + 0.25 * r('l')))
  const obj = await sharp(b).resize(lado, lado, { fit: 'inside' }).rotate((r('a') - 0.5) * 50, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).resize(600, 600, { fit: 'inside', withoutEnlargement: true }).png().toBuffer()
  const cena = await sharp(fundo).resize(640, 640, { fit: 'cover' }).composite([{ input: obj, gravity: 'centre' }]).png().toBuffer()
  const ruim = await sharp(cena).blur(0.8 + 2 * r('b')).modulate({ brightness: 0.45 + 0.5 * r('e'), saturation: 0.6 + 0.5 * r('s') })
    .composite([{ input: { create: { width: 640, height: 640, channels: 3, noise: { type: 'gaussian', mean: 128, sigma: 22 }, background: '#000' } }, blend: 'soft-light' }])
    .jpeg({ quality: 35 }).toBuffer()
  const nid = `ruim-${id}`; await sharp(ruim).png().toFile(new URL(`${nid}.png`, T).pathname); add(nid, x.id, 'foto-ruim', `${nid}.png`, `simulada a partir de ${id}`)
}
await writeFile(new URL('../teste.json', import.meta.url), JSON.stringify(out, null, 1))
await writeFile(new URL('../creditos-nao-pokemon.json', import.meta.url), JSON.stringify(creditos, null, 1))
const c = {}; for (const x of out) c[x.tipo] = (c[x.tipo] ?? 0) + 1
console.log(c, 'espécies', new Set(out.map((x) => x.especie)).size)

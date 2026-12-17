// Procura no Wikimedia Commons fotos candidatas ao teste e guarda autor, licença e página de origem.
// O resultado fica em .cache/; só a lista revisada (sem imagens) entra no git.
import { readFile, writeFile } from 'node:fs/promises'
const API = 'https://commons.wikimedia.org/w/api.php'
const UA = { 'User-Agent': 'image-search-benchmark/0.1' }
const especies = JSON.parse(await readFile(new URL('../../.cache/especies.json', import.meta.url))).slice(0, 151)
const limpa = (h) => (h ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
const ARQ = new URL('../../.cache/candidatas.json', import.meta.url)
const FEITAS = new URL('../../.cache/buscas-feitas.json', import.meta.url)
const le = async (u) => JSON.parse(await readFile(u, 'utf8').catch(() => '[]'))
const vistas = new Map((await le(ARQ)).map((x) => [x.id, x]))
const feitas = new Set(await le(FEITAS))
async function busca(q, grupo, limite, tentativa = 0) {
  if (feitas.has(grupo)) return
  await espera(2500)
  const p = new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrsearch: `${q} filetype:bitmap`,
    gsrnamespace: 6, gsrlimit: limite, prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: 640, maxlag: 5 })
  const r = await fetch(`${API}?${p}`, { headers: UA })
  if (!r.ok) {
    if (tentativa > 5) { console.log('desisti', r.status, q); return }
    await espera(1000 * Math.max(Number(r.headers.get('retry-after')) || 0, 15 * (tentativa + 1)))
    return busca(q, grupo, limite, tentativa + 1)
  }
  const d = await r.json()
  if (d.error) { await espera(10000); if (tentativa < 5) return busca(q, grupo, limite, tentativa + 1); return }
  for (const pg of Object.values(d.query?.pages ?? {})) {
    const i = pg.imageinfo?.[0], m = i?.extmetadata ?? {}
    if (!i || vistas.has(pg.pageid)) continue
    vistas.set(pg.pageid, { id: pg.pageid, grupo, titulo: pg.title, descricao: limpa(m.ImageDescription?.value).slice(0, 200),
      autor: limpa(m.Artist?.value).slice(0, 120), licenca: m.LicenseShortName?.value ?? '?', licencaUrl: m.LicenseUrl?.value ?? '',
      pagina: i.descriptionurl, imagem: i.thumburl ?? i.url })
  }
  feitas.add(grupo)
  await writeFile(ARQ, JSON.stringify([...vistas.values()], null, 1))
  await writeFile(FEITAS, JSON.stringify([...feitas]))
}
for (const q of ['teddy bear', 'plush toy animal', 'toy car', 'coffee mug', 'pet dog portrait', 'house cat', 'child drawing animal', 'sneaker shoe', 'rubber duck', 'playing cards hand', 'computer keyboard', 'houseplant pot', 'action figure toy', 'pet rabbit', 'turtle', 'person selfie', 'amigurumi', 'pizza', 'bicycle', 'backpack', 'bird parrot', 'pet hamster', 'dinosaur toy', 'stuffed toy rabbit', 'lego model', 'kitchen chair'])
  { await busca(q, `nao:${q}`, 8) }
for (const q of ['pokemon plush', 'pokemon toy', 'pokemon figure', 'pokemon cards', 'pokemon drawing', 'pokemon graffiti', 'pokemon cosplay', 'pokemon center store', 'pokemon jet', 'pokemon balloon', 'pokemon manhole', 'pokemon gashapon'])
  { await busca(q, `geral:${q}`, 50) }
if (process.argv.includes('--especies')) for (const { nome } of especies) { await busca(`"${nome}" pokemon`, `esp:${nome}`, 12) }
console.log(vistas.size)

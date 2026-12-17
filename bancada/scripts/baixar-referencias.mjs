// Baixa uma única vez as artes públicas do repositório de sprites da PokéAPI para .cache/ (fora do git).
import { mkdir, writeFile, access } from 'node:fs/promises'
const RAIZ = new URL('../../.cache/refs/', import.meta.url)
const BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon'
const FONTES = { oficial: 'other/official-artwork', home: 'other/home', homeShiny: 'other/home/shiny', sprite: '' }
const TOTAL = 1025
const existe = (u) => access(u).then(() => true, () => false)

const especies = new URL('../especies.json', RAIZ)
if (!(await existe(especies))) {
  const r = await fetch(`https://pokeapi.co/api/v2/pokemon-species?limit=${TOTAL}`)
  const d = await r.json()
  await writeFile(especies, JSON.stringify(d.results.map((s, i) => ({ id: i + 1, nome: s.name }))))
}
const fila = []
for (const [f, p] of Object.entries(FONTES)) {
  await mkdir(new URL(`${f}/`, RAIZ), { recursive: true })
  for (let id = 1; id <= TOTAL; id++) fila.push([f, p, id])
}
let ok = 0, falhas = []
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let j; (j = fila.shift()); ) {
    const [f, p, id] = j, destino = new URL(`${f}/${id}.png`, RAIZ)
    if (await existe(destino)) { ok++; continue }
    try {
      const r = await fetch(`${BASE}/${p ? p + '/' : ''}${id}.png`)
      if (!r.ok) throw new Error(r.status)
      await writeFile(destino, Buffer.from(await r.arrayBuffer())); ok++
    } catch (e) { falhas.push(`${f}/${id}: ${e.message}`) }
  }
}))
console.log({ ok, falhas: falhas.length, exemplos: falhas.slice(0, 10) })

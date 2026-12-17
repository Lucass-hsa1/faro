// Confere o índice publicado (int8, artes lidas pelo q4f16) com fotos lidas por cada versão do modelo.
import { readFile, writeFile } from 'node:fs/promises'
import { abrir, comparar } from '../../packages/motor/src/index.ts'
const b = await readFile(new URL('../../app/public/indice/gen1.bin', import.meta.url)), ind = abrir(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
const itens = JSON.parse(await readFile(new URL('../teste.json', import.meta.url))).filter((i) => (i.especie ?? Number(i.id.split('-')[1])) % 2 === 1), out = {}
for (const m of ['siglip2-b16-q4f16', 'siglip2-b16-q8']) for (const n of [1, 2]) {
  const v = new Map(JSON.parse(await readFile(new URL(`../../.cache/vetores/${m}.teste.json`, import.meta.url))).map((t) => [t.id, t.vs.slice(0, n)]))
  const r = itens.map((i) => ({ i, r: comparar(ind, v.get(i.id), 5) })), P = r.filter((x) => x.i.especie), N = r.filter((x) => !x.i.especie), q = (l, f) => `${l.filter(f).length}/${l.length}`
  const ok1 = (x) => x.r.candidatos[0].posicao + 1 === x.i.especie, o = { top1: q(P, ok1), top5: q(P, (x) => x.r.candidatos.some((c) => c.posicao + 1 === x.i.especie)), aceitos: q(P, (x) => x.r.reconhecido), recusados: q(N, (x) => !x.r.reconhecido), tipos: {} }
  for (const t of ['pelucia', 'brinquedo', 'carta', 'foto-ruim']) o.tipos[t] = q(P.filter((x) => x.i.tipo === t), ok1)
  out[`${m}, ${n} recorte(s)`] = o
}
console.log(JSON.stringify(out, null, 1)); await writeFile(new URL('../resultados/indice-publicado.json', import.meta.url), JSON.stringify(out, null, 1))

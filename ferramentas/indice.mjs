// Transforma os vetores da bancada no arquivo que o site baixa. Só números: nenhuma arte entra aqui.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { gravar, montarIndice } from '../packages/motor/src/index.ts'
const R = new URL('../', import.meta.url), V = new URL('.cache/vetores/', R), m = 'siglip2-b16-q4f16'
const le = async (u) => JSON.parse(await readFile(u))
const refs = await le(new URL(`${m}.refs.json`, V)), teste = await le(new URL(`${m}.teste.json`, V)), itens = await le(new URL('bancada/teste.json', R))
const corte = (await le(new URL('bancada/resultados/combinacao.json', R))).find((x) => x.recortes === '2 recortes').corte
const ajuste = new Set(itens.filter((i) => (i.especie ?? Number(i.id.split('-')[1])) % 2 === 0).map((i) => i.id))
const fotos = teste.filter((t) => ajuste.has(t.id)).map((t) => t.vs[0]), centro = fotos[0].map((_, i) => fotos.reduce((s, v) => s + v[i], 0) / fotos.length)
const estilos = ['sprite', 'oficial', 'home'].map((f) => refs.filter((r) => r.fonte === f).sort((a, b) => a.id - b.id).map((r) => r.v))
const b = gravar(montarIndice(estilos, ['pixel', 'ilustracao', '3d'], centro, corte))
await mkdir(new URL('app/public/indice/', R), { recursive: true }); await writeFile(new URL('app/public/indice/gen1.bin', R), b); console.log(b.length, 'bytes, corte', corte)

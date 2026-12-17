// Compara abordagens. Metade das fotos (por espécie) serve para escolher pesos; a outra metade dá o número publicado.
import { readFile, writeFile } from 'node:fs/promises'
import { MODELOS } from './modelos.mjs'
const C = new URL('../../.cache/vetores/', import.meta.url)
const le = async (n, p) => JSON.parse(await readFile(new URL(`${n}.${p}.json`, C), 'utf8').catch(() => 'null'))
const itens = JSON.parse(await readFile(new URL('../teste.json', import.meta.url)))
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s }
const z = (a) => { const m = a.reduce((x, y) => x + y) / a.length, d = Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); return a.map((x) => (x - m) / (d || 1)) }
const un = (v) => { const n = Math.sqrt(dot(v, v)); return v.map((x) => x / n) }
const media = (vs) => un(vs[0].map((_, i) => vs.reduce((s, v) => s + v[i], 0)))
const N = 151, linhas = []
const metade = (it) => (it.especie ?? Number(it.id.split('-')[1])) % 2 // 0 = ajuste, 1 = prova
function nota(pos, ids) { const t1 = ids.filter((i) => pos[i] === 0).length, t5 = ids.filter((i) => pos[i] < 5).length; return [t1 / ids.length, t5 / ids.length] }
for (const n of Object.keys(MODELOS)) {
  const refs = await le(n, 'refs'), texto = await le(n, 'texto'), teste = await le(n, 'teste'); if (!refs || !teste) continue
  const porId = new Map(teste.map((t) => [t.id, t.vs])), R = {}
  const porEsp = Array.from({ length: N }, () => ({})); for (const r of refs) porEsp[r.id - 1][r.fonte] = r.v
  // centraliza: tira o "jeito de arte" e o "jeito de foto" médios, que atrapalham a comparação
  const mArte = {}; for (const f of ['oficial', 'home', 'sprite']) mArte[f] = refs.filter((r) => r.fonte === f).reduce((s, r) => s.map((x, i) => x + r.v[i] / N), Array(refs[0].v.length).fill(0))
  const doAjuste = new Set(itens.filter((i) => metade(i) === 0).map((i) => i.id)); const mFoto = teste.filter((t) => doAjuste.has(t.id)).map((t) => t.vs[0]); const mf = mFoto[0].map((_, i) => mFoto.reduce((s, v) => s + v[i], 0) / mFoto.length)
  const q1 = (vs) => vs[0], q3 = (vs) => media(vs)
  const img = (q, fs) => porEsp.map((e) => Math.max(...fs.map((f) => dot(q, e[f]))))
  const cen = porEsp.map((e) => Object.fromEntries(Object.keys(mArte).map((f) => [f, un(e[f].map((x, i) => x - mArte[f][i]))])))
  const imgC = (q, fs) => { const c = un(q.map((x, i) => x - mf[i])); return cen.map((e) => { let s = 0; for (const f of fs) s += dot(c, e[f]); return s / fs.length }) }
  const txt = texto && ((q) => texto.map((t) => dot(q, t.v)))
  const F2 = ['oficial', 'home'], F3 = ['oficial', 'home', 'sprite']
  R['A. foto x arte oficial'] = (vs) => img(q1(vs), ['oficial'])
  R['B. foto x 2 artes, 3 recortes, centralizado'] = (vs) => imgC(q3(vs), F2)
  R['B2. idem com pixel'] = (vs) => imgC(q3(vs), F3)
  if (txt) { R['C. foto x nome escrito'] = (vs) => txt(q1(vs))
    for (const w of [0.3, 0.5, 0.7, 1, 1.5]) R[`D. arte + nome (peso ${w})`] = (vs) => { const q = q3(vs), a = z(imgC(q, F2)), b = z(txt(q)); return a.map((x, i) => x + w * b[i]) } }
  let melhorD = null
  for (const [ab, f] of Object.entries(R)) {
    const pos = {}, topo = {}
    for (const it of itens) { const vs = porId.get(it.id); if (!vs) continue
      const s = f(vs), o = s.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]); topo[it.id] = { s1: o[0][0], s2: o[1][0], cinco: o.slice(0, 5).map((x) => x[1] + 1) }
      if (it.especie) pos[it.id] = o.findIndex((x) => x[1] === it.especie - 1) }
    const sel = (m, t) => itens.filter((i) => i.especie && metade(i) === m && (!t || i.tipo === t)).map((i) => i.id)
    const l = { modelo: n, abordagem: ab, ajuste: nota(pos, sel(0)), prova: nota(pos, sel(1)), tipos: {} }
    for (const t of ['pelucia', 'brinquedo', 'carta', 'desenho', 'foto-ruim']) l.tipos[t] = [...nota(pos, itens.filter((i) => i.tipo === t && (t === 'desenho' || metade(i) === 1)).map((i) => i.id))]
    // recusa do que não é Pokémon: corte escolhido no ajuste para manter 90% dos Pokémon
    const g = (i) => topo[i.id].s1, aj = itens.filter((i) => i.especie && metade(i) === 0).map(g).sort((a, b) => a - b), corte = aj[Math.floor(aj.length * 0.1)]
    const nao = itens.filter((i) => !i.especie && metade(i) === 1), sim = itens.filter((i) => i.especie && metade(i) === 1)
    l.recusa = { naoRecusados: nao.filter((i) => g(i) < corte).length / nao.length, pokemonAceitos: sim.filter((i) => g(i) >= corte).length / sim.length, n: nao.length }
    l._erros = itens.filter((i) => i.especie && metade(i) === 1 && pos[i.id] > 0).map((i) => ({ id: i.id, disse: topo[i.id].cinco }))
    if (ab.startsWith('D.')) { if (!melhorD || l.ajuste[0] > melhorD.ajuste[0]) melhorD = l } else linhas.push(l)
  }
  if (melhorD) linhas.push(melhorD)
}
const p = (x) => (100 * x).toFixed(0).padStart(3) + '%'
console.log('prova n =', itens.filter((i) => i.especie && metade(i) === 1).length)
for (const l of linhas) console.log(l.modelo.padEnd(18), l.abordagem.padEnd(45), 'top1', p(l.prova[0]), 'top5', p(l.prova[1]), '|', Object.entries(l.tipos).map(([k, v]) => `${k} ${p(v[0])}/${p(v[1])}`).join(' '), '| recusa', p(l.recusa.naoRecusados), 'aceita', p(l.recusa.pokemonAceitos))
await writeFile(new URL('../resultados/acerto.json', import.meta.url), JSON.stringify(linhas, null, 1))

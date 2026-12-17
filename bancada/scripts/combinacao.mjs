// Regra final: as artes decidem SE é Pokémon; artes + nome escrito decidem QUAL. Pesos e corte saem só da metade de ajuste.
import { readFile, writeFile } from 'node:fs/promises'
const C = new URL('../../.cache/vetores/', import.meta.url), n = process.argv[2] ?? 'siglip2-b16-q4f16'
const le = async (p) => JSON.parse(await readFile(new URL(`${n}.${p}.json`, C)))
const [refs, texto, teste] = await Promise.all(['refs', 'texto', 'teste'].map(le)), itens = JSON.parse(await readFile(new URL('../teste.json', import.meta.url)))
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s }, un = (v) => { const k = Math.sqrt(dot(v, v)); return v.map((x) => x / k) }
const med = (vs) => vs[0].map((_, i) => vs.reduce((s, v) => s + v[i], 0) / vs.length), z = (a) => { const m = a.reduce((x, y) => x + y) / a.length, d = Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); return a.map((x) => (x - m) / d) }
const metade = (i) => (i.especie ?? Number(i.id.split('-')[1])) % 2, porId = new Map(teste.map((t) => [t.id, t.vs]))
const F = ['oficial', 'home', 'sprite'], mA = Object.fromEntries(F.map((f) => [f, med(refs.filter((r) => r.fonte === f).map((r) => r.v))]))
const arte = Object.fromEntries(F.map((f) => [f, refs.filter((r) => r.fonte === f).sort((a, b) => a.id - b.id).map((r) => un(r.v.map((x, i) => x - mA[f][i])))]))
const mF = med(itens.filter((i) => metade(i) === 0).map((i) => porId.get(i.id)[0])), tot = (a, g) => a.filter(g).length / a.length, out = []
for (const [rec, pega] of [['1 recorte', (v) => v[0]], ['2 recortes', (v) => un(med([v[0], v[1]]))], ['3 recortes', (v) => un(med(v))]]) {
  const S = itens.map((it) => { const q = pega(porId.get(it.id)), c = un(q.map((x, i) => x - mF[i])); return { it, a: arte.oficial.map((_, k) => F.reduce((s, f) => s + dot(c, arte[f][k]), 0) / 3), t: texto.map((t) => dot(q, t.v)) } })
  const aj = S.filter((s) => metade(s.it) === 0), pr = S.filter((s) => metade(s.it) === 1), P = (l) => l.filter((s) => s.it.especie), N = (l) => l.filter((s) => !s.it.especie)
  const ordem = (s, w) => { const a = z(s.a), t = z(s.t); return a.map((x, i) => [x + w * t[i], i + 1]).sort((x, y) => y[0] - x[0]).map((x) => x[1]) }
  const [w] = [0, 0.2, 0.3, 0.4, 0.5, 0.7, 1].map((w) => [w, tot(P(aj), (s) => ordem(s, w)[0] === s.it.especie)]).reduce((m, x) => (x[1] > m[1] ? x : m))
  const notas = P(aj).map((s) => Math.max(...s.a)).sort((x, y) => x - y), corte = notas[Math.floor(notas.length * 0.07)], g = (s) => Math.max(...s.a)
  const r = { recortes: rec, w, corte: +corte.toFixed(4), n: P(pr).length, top1: tot(P(pr), (s) => ordem(s, w)[0] === s.it.especie), top5: tot(P(pr), (s) => ordem(s, w).slice(0, 5).includes(s.it.especie)), aceita: tot(P(pr), (s) => g(s) >= corte), nNao: N(pr).length, recusa: tot(N(pr), (s) => g(s) < corte), ponta: tot(P(pr), (s) => g(s) >= corte && ordem(s, w)[0] === s.it.especie), tipos: {} }
  for (const t of ['pelucia', 'brinquedo', 'carta', 'foto-ruim']) { const l = P(pr).filter((s) => s.it.tipo === t); r.tipos[t] = { n: l.length, top1: tot(l, (s) => ordem(s, w)[0] === s.it.especie), top5: tot(l, (s) => ordem(s, w).slice(0, 5).includes(s.it.especie)) } }
  out.push(r); console.log(JSON.stringify(r))
}
await writeFile(new URL('../resultados/combinacao.json', import.meta.url), JSON.stringify(out, null, 1))

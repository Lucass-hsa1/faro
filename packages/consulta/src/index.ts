/** Busca em português, fraquezas e análise de time. Funções puras sobre os JSON da API. */
export type Tabela = Record<string, Record<string, number>>
export interface Atributos { vida: number; ataque: number; defesa: number; ataqueEspecial: number; defesaEspecial: number; velocidade: number }
export interface Resumo { id: number; slug: string; nome: string; tipos: string[]; altura: number; peso: number; cor: string; lendario: boolean; atributos: Atributos; arte: Record<string, string>; som: string }

export const limpar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9\s'.-]/g, ' ').replace(/\s+/g, ' ').trim()

/** Quanto um ataque do tipo `ataque` rende contra quem tem `tipos`. */
export const eficacia = (t: Tabela, ataque: string, tipos: string[]) => tipos.reduce((m, d) => m * (t[ataque]?.[d] ?? 1), 1)

export function fraquezas(t: Tabela, tipos: string[]) {
  const l = Object.keys(t).map((tipo) => ({ tipo, vezes: eficacia(t, tipo, tipos) }))
  return { fraco: l.filter((x) => x.vezes > 1).sort((a, b) => b.vezes - a.vezes), resiste: l.filter((x) => x.vezes > 0 && x.vezes < 1).sort((a, b) => a.vezes - b.vezes), imune: l.filter((x) => x.vezes === 0) }
}

export function analisarTime(t: Tabela, time: Pick<Resumo, 'nome' | 'tipos'>[]) {
  const defesa = Object.keys(t).map((tipo) => {
    const v = time.map((p) => eficacia(t, tipo, p.tipos))
    return { tipo, fracos: v.filter((x) => x > 1).length, seguram: v.filter((x) => x < 1).length }
  })
  const meus = [...new Set(time.flatMap((p) => p.tipos))]
  const cobre = Object.keys(t).filter((alvo) => meus.some((a) => eficacia(t, a, [alvo]) > 1))
  return {
    defesa,
    alertas: defesa.filter((d) => d.fracos - d.seguram >= 2).sort((a, b) => b.fracos - b.seguram - (a.fracos - a.seguram)),
    cobre, naoCobre: time.length ? Object.keys(t).filter((x) => !cobre.includes(x)) : [],
  }
}

const TIPOS: Record<string, string> = { normal: 'normal', normais: 'normal', lutador: 'lutador', luta: 'lutador', voador: 'voador', voadores: 'voador', veneno: 'veneno', venenoso: 'veneno', terra: 'terra', pedra: 'pedra', rocha: 'pedra', inseto: 'inseto', insetos: 'inseto', fantasma: 'fantasma', fantasmas: 'fantasma', aco: 'aço', metal: 'aço', fogo: 'fogo', agua: 'água', aquatico: 'água', planta: 'planta', grama: 'planta', eletrico: 'elétrico', eletricidade: 'elétrico', raio: 'elétrico', psiquico: 'psíquico', gelo: 'gelo', dragao: 'dragão', dragoes: 'dragão', sombrio: 'sombrio', fada: 'fada' }
const CORES = ['preto', 'azul', 'marrom', 'cinza', 'verde', 'rosa', 'roxo', 'vermelho', 'branco', 'amarelo']
type Regra = { re: RegExp; rotulo: string; nota: (p: Resumo) => number }
// nota de 0 a 1; "perto do topo" é melhor que um corte seco, porque a pessoa diz "rápido", não "velocidade maior que 90"
const sobe = (x: number, de: number, ate: number) => Math.max(0, Math.min(1, (x - de) / (ate - de)))
const total = (p: Resumo) => Object.values(p.atributos).reduce((a, b) => a + b, 0)
const REGRAS: Regra[] = [
  { re: /\b(rapid[oa]s?|veloz(es)?|ligeir[oa]s?)\b/, rotulo: 'rápido', nota: (p) => sobe(p.atributos.velocidade, 65, 115) },
  { re: /\b(lent[oa]s?|devagar)\b/, rotulo: 'lento', nota: (p) => sobe(-p.atributos.velocidade, -60, -20) },
  { re: /\b(fortes?|poderos[oa]s?)\b/, rotulo: 'forte', nota: (p) => sobe(total(p), 400, 560) },
  { re: /\b(resistentes?|defensiv[oa]s?|tanque|duron[ao]s?)\b/, rotulo: 'resistente', nota: (p) => sobe(p.atributos.defesa + p.atributos.defesaEspecial + p.atributos.vida, 200, 330) },
  { re: /\b(pequen[oa]s?|pequenin[oa]s?|baix[oa]s?|miud[oa]s?)\b/, rotulo: 'pequeno', nota: (p) => sobe(-p.altura, -0.9, -0.3) },
  { re: /\b(grandes?|enormes?|gigantes?|alt[oa]s?)\b/, rotulo: 'grande', nota: (p) => sobe(p.altura, 1.2, 2.5) },
  { re: /\b(pesad[oa]s?|gord[oa]s?)\b/, rotulo: 'pesado', nota: (p) => sobe(p.peso, 50, 220) },
  { re: /\b(leves?)\b/, rotulo: 'leve', nota: (p) => sobe(-p.peso, -15, -2) },
  { re: /\b(lendari[oa]s?|mitic[oa]s?|rar[oa]s?)\b/, rotulo: 'lendário', nota: (p) => (p.lendario ? 1 : 0) },
]
export interface Criterio { rotulo: string; nega: boolean }
export interface Busca { entendi: Criterio[]; resultados: { pokemon: Resumo; nota: number }[] }

/** Entende frases como "um de fogo que voa e é rápido" ou "azul, pesado e que não seja de água". */
export function buscar(frase: string, lista: Resumo[], tabela: Tabela): Busca {
  let f = limpar(frase)
  if (!f) return { entendi: [], resultados: lista.map((pokemon) => ({ pokemon, nota: 0 })) }
  const n = Number(f.replace(/^(n|no|numero)\.?\s*/, ''))
  if (Number.isInteger(n) && n > 0) return { entendi: [{ rotulo: `número ${n}`, nega: false }], resultados: lista.filter((p) => p.id === n).map((pokemon) => ({ pokemon, nota: 1 })) }
  const porNome = lista.filter((p) => { const x = limpar(p.nome); return x.startsWith(f) || (f.length > 2 && x.includes(f)) || f.split(' ').some((w) => w.length > 3 && w === x) })
  const perto = (nome: string) => { const x = limpar(nome); return x === f ? 2 : x.startsWith(f) ? 1 : 0 }
  if (porNome.length) return { entendi: [], resultados: porNome.map((pokemon) => ({ pokemon, nota: 1 })).sort((a, b) => perto(b.pokemon.nome) - perto(a.pokemon.nome)) }

  const criterios: (Criterio & { nota: (p: Resumo) => number })[] = []
  // "fraco contra água", "bom contra fogo", "resiste a gelo" vêm antes, para o tipo citado não virar o tipo do Pokémon
  f = f.replace(/\b(frac[oa]s?|fraqueza|perde[m]?|bo[am]s?|ganha[m]?|vence[m]?|fortes?|resist\w+|aguenta[m]?)\s+(?:contra|a|ao|para|pra|de|em)\s+(?:(?:o|a|os|as|tipo)\s+)*([a-z]+)/g, (tudo, verbo: string, alvo: string) => {
    const t = TIPOS[alvo]; if (!t) return tudo
    if (/^(frac|fraq|perde)/.test(verbo)) criterios.push({ rotulo: `fraco contra ${t}`, nega: false, nota: (p) => (eficacia(tabela, t, p.tipos) > 1 ? 1 : 0) })
    else if (/^(resist|aguenta)/.test(verbo)) criterios.push({ rotulo: `resiste a ${t}`, nega: false, nota: (p) => (eficacia(tabela, t, p.tipos) < 1 ? 1 : 0) })
    else criterios.push({ rotulo: `bom contra ${t}`, nega: false, nota: (p) => (p.tipos.some((x) => eficacia(tabela, x, [t]) > 1) ? 1 : 0) })
    return ' '
  })
  const nega = (i: number) => /\b(nao|sem|nem|menos|exceto)\b(?:\s+(?:seja|sejam|e|eh|ser|voa|de|do|da|tipo|muito|tao|um|uma|o|a|que))*\s*$/.test(f.slice(Math.max(0, i - 34), i))
  const poe = (i: number, rotulo: string, nota: (p: Resumo) => number) => { if (!criterios.some((c) => c.rotulo === rotulo)) criterios.push({ rotulo, nega: nega(i), nota }) }
  for (const m of f.matchAll(/[a-z]+/g)) {
    const w = m[0], t = TIPOS[w]
    if (t) poe(m.index, `tipo ${t}`, (p) => (p.tipos.includes(t) ? 1 : 0))
    else if (/^(voa|voam|voar|asas?|passaros?|aves?)$/.test(w)) poe(m.index, 'tipo voador', (p) => (p.tipos.includes('voador') ? 1 : 0))
    const cor = CORES.find((c) => c === w || c === w.replace(/s$/, '') || c === w.replace(/as?$/, 'o'))
    if (cor) poe(m.index, `cor ${cor}`, (p) => (p.cor === cor ? 1 : 0))
  }
  for (const g of REGRAS) { const m = g.re.exec(f); if (m) poe(m.index, g.rotulo, g.nota) }
  if (!criterios.length) return { entendi: [], resultados: [] }
  // todo critério precisa valer um pouco; a média ordena
  const resultados = lista.flatMap((pokemon) => {
    const ns = criterios.map((c) => (c.nega ? 1 - Math.ceil(c.nota(pokemon)) : c.nota(pokemon)))
    return ns.every((x) => x > 0) ? [{ pokemon, nota: ns.reduce((a, b) => a + b, 0) / ns.length }] : []
  }).sort((a, b) => b.nota - a.nota || a.pokemon.id - b.pokemon.id)
  return { entendi: criterios.map(({ rotulo, nega }) => ({ rotulo, nega })), resultados }
}

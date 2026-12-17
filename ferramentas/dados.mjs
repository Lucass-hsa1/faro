// Gera app/public/api/v1 a partir da PokéAPI. Cada resposta fica em .cache/pokeapi: rodar de novo não baixa nada.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
const R = new URL('../', import.meta.url), C = new URL('.cache/pokeapi/', R), S = new URL('app/public/api/v1/', R)
await mkdir(C, { recursive: true }); await mkdir(new URL('pokemon/', S), { recursive: true })
const API = 'https://pokeapi.co/api/v2/', ult = (u) => Number(u.split('/').filter(Boolean).pop())
async function pega(rota) {
  const f = new URL(rota.replace(/\W+/g, '_') + '.json', C)
  try { return JSON.parse(await readFile(f, 'utf8')) } catch {}
  for (let t = 0; t < 5; t++) { const r = await fetch(API + rota); if (r.ok) { const x = await r.text(); await writeFile(f, x); return JSON.parse(x) } await new Promise((s) => setTimeout(s, 2000 * (t + 1))) }
  throw new Error(rota)
}
async function todos(l, f) { const s = Array(l.length); let i = 0; await Promise.all(Array.from({ length: 5 }, async () => { while (i < l.length) { const k = i++; s[k] = await f(l[k]) } })); return s }
const ids = Array.from({ length: 151 }, (_, i) => i + 1)
const pk = await todos(ids, (i) => pega(`pokemon/${i}`)), sp = await todos(ids, (i) => pega(`pokemon-species/${i}`))
const cadeias = new Map((await todos([...new Set(sp.map((s) => ult(s.evolution_chain.url)))], (i) => pega(`evolution-chain/${i}`))).map((c) => [c.id, c]))
const golpesDe = (p) => p.moves.flatMap((m) => m.version_group_details.filter((v) => v.version_group.name === 'red-blue' && v.move_learn_method.name === 'level-up').map((v) => ({ url: m.move.url, nivel: v.level_learned_at }))).sort((a, b) => a.nivel - b.nivel)
const mov = new Map((await todos([...new Set(pk.flatMap((p) => golpesDe(p).map((g) => ult(g.url))))], (i) => pega(`move/${i}`))).map((m) => [m.id, m]))
const tipos = (await todos(Array.from({ length: 18 }, (_, i) => i + 1), (i) => pega(`type/${i}`)))
const TIPO = { normal: 'normal', fighting: 'lutador', flying: 'voador', poison: 'veneno', ground: 'terra', rock: 'pedra', bug: 'inseto', ghost: 'fantasma', steel: 'aço', fire: 'fogo', water: 'água', grass: 'planta', electric: 'elétrico', psychic: 'psíquico', ice: 'gelo', dragon: 'dragão', dark: 'sombrio', fairy: 'fada' }
const COR = { black: 'preto', blue: 'azul', brown: 'marrom', gray: 'cinza', green: 'verde', pink: 'rosa', purple: 'roxo', red: 'vermelho', white: 'branco', yellow: 'amarelo' }
const PEDRA = { 'fire-stone': 'pedra de fogo', 'water-stone': 'pedra da água', 'thunder-stone': 'pedra do trovão', 'leaf-stone': 'pedra da folha', 'moon-stone': 'pedra da lua' }
const en = (l) => l.find((n) => n.language.name === 'en').name
function evolucoes(c) {
  const out = [], anda = (no, de) => { const id = ult(no.species.url), ok = id <= 151
    if (ok && de) { const d = no.evolution_details, n = d.find((x) => x.min_level), p = d.find((x) => PEDRA[x.item?.name]), t = d.find((x) => x.trigger?.name === 'trade')
      out.push({ de, para: id, como: n ? `nível ${n.min_level}` : p ? PEDRA[p.item.name] : t ? 'troca' : 'condição especial' }) }
    no.evolves_to.forEach((x) => anda(x, ok ? id : de)) }
  anda(c.chain, null); return out
}
const base = 'https://raw.githubusercontent.com/PokeAPI/', lista = pk.map((p, i) => {
  const s = sp[i], st = Object.fromEntries(p.stats.map((x) => [x.stat.name, x.base_stat])), id = p.id
  return { id, slug: p.name, nome: en(s.names), tipos: p.types.map((t) => TIPO[t.type.name]), altura: p.height / 10, peso: p.weight / 10, cor: COR[s.color.name], lendario: s.is_legendary || s.is_mythical,
    atributos: { vida: st.hp, ataque: st.attack, defesa: st.defense, ataqueEspecial: st['special-attack'], defesaEspecial: st['special-defense'], velocidade: st.speed }, evolucoes: evolucoes(cadeias.get(ult(s.evolution_chain.url))),
    golpes: golpesDe(p).map((g) => { const m = mov.get(ult(g.url)); return { nome: en(m.names), tipo: TIPO[m.type.name], nivel: g.nivel, poder: m.power } }),
    arte: { pixel: `${base}sprites/master/sprites/pokemon/${id}.png`, ilustracao: `${base}sprites/master/sprites/pokemon/other/official-artwork/${id}.png`, '3d': `${base}sprites/master/sprites/pokemon/other/home/${id}.png` }, som: `${base}cries/main/cries/pokemon/latest/${id}.ogg` }
})
const tabela = Object.fromEntries(tipos.map((t) => { const r = t.damage_relations, o = {}; r.double_damage_to.forEach((x) => (o[TIPO[x.name]] = 2)); r.half_damage_to.forEach((x) => (o[TIPO[x.name]] = 0.5)); r.no_damage_to.forEach((x) => (o[TIPO[x.name]] = 0)); return [TIPO[t.name], o] }))
const grava = (n, d) => writeFile(new URL(n, S), JSON.stringify(d))
await grava('pokemon.json', { versao: 1, total: lista.length, pokemon: lista.map(({ golpes, evolucoes, ...r }) => r) })
for (const p of lista) await grava(`pokemon/${p.id}.json`, p)
await grava('tipos.json', { versao: 1, tipos: Object.values(TIPO), ataque: tabela })
console.log(lista.length, 'golpes', mov.size, 'cadeias', cadeias.size, JSON.stringify(lista[5]).slice(0, 900))

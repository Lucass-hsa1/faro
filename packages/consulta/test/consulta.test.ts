import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { analisarTime, buscar, eficacia, fraquezas, type Resumo } from '../src/index'
const le = (n: string) => JSON.parse(readFileSync(new URL(`../../../app/public/api/v1/${n}`, import.meta.url), 'utf8'))
const L = le('pokemon.json').pokemon as Resumo[], T = le('tipos.json').ataque
const nomes = (f: string) => buscar(f, L, T).resultados.map((r) => r.pokemon.nome)
const entendi = (f: string) => buscar(f, L, T).entendi.map((c) => (c.nega ? 'não ' : '') + c.rotulo)

describe('busca em português', () => {
  it('entende a frase do projeto', () => {
    expect(entendi('um de fogo que voa e é rápido')).toEqual(['tipo fogo', 'tipo voador', 'rápido'])
    expect(nomes('um de fogo que voa e é rápido').sort()).toEqual(['Charizard', 'Moltres'])
  })
  it('entende negação, cor e peso', () => {
    const x = buscar('azul e pesado, que não seja de água', L, T)
    expect(x.entendi.map((c) => [c.rotulo, c.nega])).toContainEqual(['tipo água', true])
    expect(x.resultados.length).toBeGreaterThan(0)
    expect(x.resultados.every((r) => r.pokemon.cor === 'azul' && !r.pokemon.tipos.includes('água'))).toBe(true)
  })
  it('separa o alvo do tipo do próprio Pokémon', () => {
    expect(entendi('bom contra água')).toEqual(['bom contra água'])
    expect(nomes('fraco contra água')).toContain('Charmander')
    expect(nomes('resiste a fogo')).toContain('Squirtle')
  })
  it('acha por nome e número, com ou sem acento', () => {
    expect(nomes('pika')).toEqual(['Pikachu']); expect(nomes('25')).toEqual(['Pikachu'])
    expect(nomes('ELÉTRICO lendário')).toEqual(nomes('eletrico lendario'))
    expect(nomes('mew')[0]).toBe('Mew')
  })
  it('não inventa quando não entende', () => expect(buscar('xyz abc', L, T)).toEqual({ entendi: [], resultados: [] }))
  it('texto vazio devolve todos', () => expect(nomes('  ')).toHaveLength(151))
})
describe('tipos e time', () => {
  it('multiplica os dois tipos', () => { expect(eficacia(T, 'pedra', ['fogo', 'voador'])).toBe(4); expect(eficacia(T, 'terra', ['fogo', 'voador'])).toBe(0) })
  it('separa fraqueza, resistência e imunidade', () => {
    const f = fraquezas(T, ['fogo', 'voador'])
    expect(f.fraco[0]).toEqual({ tipo: 'pedra', vezes: 4 }); expect(f.imune.map((x) => x.tipo)).toEqual(['terra'])
  })
  it('avisa quando o time inteiro sofre com o mesmo tipo', () => {
    const t = L.filter((p) => ['Charizard', 'Moltres', 'Articuno'].includes(p.nome))
    expect(analisarTime(T, t).alertas[0]!.tipo).toBe('pedra')
    expect(analisarTime(T, []).alertas).toEqual([])
  })
})
describe('dados', () => {
  it('151 fichas completas, e arte sempre por link da fonte pública', () => {
    expect(L.map((p) => p.id)).toEqual(Array.from({ length: 151 }, (_, i) => i + 1))
    for (const p of L) { expect(p.tipos.every((t) => t in T)).toBe(true); for (const u of [...Object.values(p.arte), p.som]) expect(u).toMatch(/^https:\/\/raw\.githubusercontent\.com\/PokeAPI\//); expect(le(`pokemon/${p.id}.json`).golpes.length).toBeGreaterThan(0) }
  })
})

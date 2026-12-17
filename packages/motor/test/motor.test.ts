import { describe, expect, it } from 'vitest'
import { abrir, comparar, gravar, juntar, montarIndice, normalizar, recortes } from '../src/index'

let semente = 7
const r = () => ((semente = (semente * 16807) % 2147483647) / 2147483647 - 0.5)
const vet = (n = 32) => Array.from({ length: n }, r)
const brutos = [0, 1].map(() => Array.from({ length: 20 }, () => vet()))
const indice = montarIndice(brutos, ['a', 'b'], new Array(32).fill(0), 0.3)

describe('motor', () => {
  it('acha o próprio item, mesmo com ruído', () => {
    for (let k = 0; k < 20; k++) {
      const foto = brutos[0]![k]!.map((x, i) => x + brutos[1]![k]![i]! + r() * 0.2)
      expect(comparar(indice, [foto]).candidatos[0]!.posicao).toBe(k)
    }
  })
  it('recusa quando nada se parece', () => {
    const alto = { ...indice, corte: 0.95 }
    const x = comparar(alto, [vet()])
    expect(x.reconhecido).toBe(false)
    expect(x.candidatos).toHaveLength(8)
  })
  it('grava e abre sem mudar o resultado', () => {
    const b = gravar(indice), volta = abrir(b.buffer as ArrayBuffer), q = vet()
    expect(volta.estilos).toEqual(['a', 'b'])
    expect(comparar(volta, [q]).candidatos).toEqual(comparar(indice, [q]).candidatos)
  })
  it('recusa arquivo errado ou cortado', () => {
    expect(() => abrir(new ArrayBuffer(40))).toThrow('não é um índice')
    expect(() => abrir(gravar(indice).slice(0, -5).buffer as ArrayBuffer)).toThrow('incompleto')
  })
  it('ignora a escala do vetor e reclama de tamanho errado', () => {
    const q = vet()
    expect(comparar(indice, [q]).nota).toBeCloseTo(comparar(indice, [q.map((x) => x * 9)]).nota, 5)
    expect(() => comparar(indice, [[1, 2]])).toThrow('Esperava 32')
    expect(() => juntar([[1, 2], [1]])).toThrow('tamanhos diferentes')
  })
  it('vetor zerado não vira NaN', () => expect(Array.from(normalizar([0, 0]))).toEqual([0, 0]))
  it('recorta no centro, sem sair da foto', () => {
    for (const { x, y, lado } of recortes(640, 481)) { expect(x + lado).toBeLessThanOrEqual(640); expect(y + lado).toBeLessThanOrEqual(481); expect(x).toBeGreaterThanOrEqual(0) }
  })
})

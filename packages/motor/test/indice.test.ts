import { readFileSync, readdirSync } from 'node:fs'
import { expect, it } from 'vitest'
import { abrir, comparar } from '../src/index'
const b = readFileSync(new URL('../../../app/public/indice/gen1.bin', import.meta.url)), i = abrir(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer)
it('o índice publicado tem 151 itens em 3 estilos e cada arte acha a si mesma', () => {
  expect([i.itens, i.dim, i.estilos]).toEqual([151, 768, ['pixel', 'ilustracao', '3d']])
  for (let k = 0; k < 151; k++) { const v = i.dados.slice((151 + k) * 768, (152 + k) * 768); const q = Float32Array.from(v, (x) => x / 127); expect(comparar({ ...i, centro: new Float32Array(768) }, [q]).candidatos[0]!.posicao).toBe(k) }
})
it('nenhuma arte ou som entrou em app/public', () => {
  const nomes = readdirSync(new URL('../../../app/public', import.meta.url), { recursive: true }).map(String).filter((n) => !/^(modelo|motor)/.test(n))
  expect(nomes.filter((n) => /\.(png|jpe?g|webp|gif|ogg|mp3|wav)$/.test(n)).sort()).toEqual(['icone-192.png', 'icone-512.png'])
})

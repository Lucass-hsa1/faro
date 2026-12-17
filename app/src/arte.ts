import type { Resumo } from '@faro/consulta'
import type { Estilo } from './cenas'
const guardadas = new Map<string, Promise<HTMLCanvasElement | null>>()
/** Baixa a arte da fonte pública e corta a borda vazia, para todas caberem bem na lente. */
export function arte(p: Resumo, estilo: Estilo): Promise<HTMLCanvasElement | null> {
  const url = p.arte[estilo]!; let r = guardadas.get(url)
  if (!r) { r = baixar(url).catch(() => { guardadas.delete(url); return null }); guardadas.set(url, r) }
  return r
}
async function baixar(url: string) {
  const i = new Image(); i.crossOrigin = 'anonymous'; i.src = url; await i.decode()
  const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(i, 0, 0)
  const d = x.getImageData(0, 0, c.width, c.height).data; let a = c.width, b = c.height, e = 0, f = 0
  for (let y = 0; y < c.height; y++) for (let k = 0; k < c.width; k++) if (d[(y * c.width + k) * 4 + 3]! > 24) { a = Math.min(a, k); e = Math.max(e, k); b = Math.min(b, y); f = Math.max(f, y) }
  if (e < a) return c
  const s = document.createElement('canvas'); s.width = e - a + 1; s.height = f - b + 1; s.getContext('2d')!.drawImage(c, a, b, s.width, s.height, 0, 0, s.width, s.height); return s
}

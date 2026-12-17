// Folha de conferência: node folha.mjs <tipo> <por espécie> <página>
import { readFile, mkdir } from 'node:fs/promises'
import sharp from 'sharp'
const C = new URL('../../.cache/', import.meta.url)
const [tipo, por = '2', pag = '0'] = process.argv.slice(2)
const esp = JSON.parse(await readFile(new URL('especies.json', C)))
const cont = {}, L = JSON.parse(await readFile(new URL('triagem.json', C))).filter((x) => x.tipo === tipo).sort((a, b) => b.conf - a.conf)
  .filter((x) => (cont[x.id] = (cont[x.id] ?? 0) + 1) <= +por).sort((a, b) => a.id - b.id || (a.hash < b.hash ? -1 : 1))
const N = 70, K = 10, T = 130, A = 150, parte = L.slice(+pag * N, (+pag + 1) * N)
const comp = []
for (const [i, x] of parte.entries()) {
  const left = (i % K) * T, top = Math.floor(i / K) * A
  comp.push({ input: await sharp(new URL(x.arq, C).pathname).resize(T - 4, 126, { fit: 'contain' }).png().toBuffer(), left, top })
  comp.push({ input: Buffer.from(`<svg width="${T}" height="22"><text x="2" y="15" font-size="13" font-family="sans-serif">${i + +pag * N} ${esp[x.id - 1].nome}</text></svg>`), left, top: top + 127 })
}
await mkdir(new URL('folhas/', C), { recursive: true })
const saida = new URL(`folhas/${tipo}-${pag}.png`, C).pathname
await sharp({ create: { width: K * T, height: Math.ceil(parte.length / K) * A, channels: 3, background: '#fff' } }).composite(comp).png().toFile(saida)
console.log(saida, parte.length, 'de', L.length)

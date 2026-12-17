// Baixa o modelo para app/public/modelo e copia o motor WASM. Ficam fora do git: são grandes e têm origem pública.
import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const R = new URL('../', import.meta.url), M = 'onnx-community/siglip2-base-patch16-224-ONNX', P = new URL(`app/public/modelo/${M}/`, R)
const SOMA = JSON.parse(await readFile(new URL('modelo.json', import.meta.url)))
await mkdir(new URL('onnx/', P), { recursive: true })
for (const [a, soma] of Object.entries(SOMA.arquivos)) {
  const f = new URL(a, P), hash = async () => createHash('sha256').update(await readFile(f)).digest('hex')
  if (await stat(f).then(() => true, () => false) && await hash() === soma) continue
  const r = await fetch(`https://huggingface.co/${M}/resolve/${SOMA.revisao}/${a}`); if (!r.ok) throw new Error(`${a}: ${r.status}`)
  await writeFile(f, Buffer.from(await r.arrayBuffer()))
  if (await hash() !== soma) throw new Error(`${a}: conteúdo diferente do esperado`)
  console.log('baixado', a)
}
const O = new URL('app/public/motor/', R); await mkdir(O, { recursive: true })
for (const a of ['ort-wasm-simd-threaded.asyncify.wasm', 'ort-wasm-simd-threaded.asyncify.mjs']) await copyFile(new URL(`node_modules/onnxruntime-web/dist/${a}`, R), new URL(a, O))
console.log('pronto')

// Gera app/public/indice/conferencia.json: a resposta certa para a imagem padrão, usada para flagrar placa de vídeo com defeito.
import { writeFile } from 'node:fs/promises'
import { env, AutoProcessor, RawImage, SiglipVisionModel } from '@huggingface/transformers'
env.allowRemoteModels = false; env.localModelPath = new URL('../app/public/modelo/', import.meta.url).pathname
const M = 'onnx-community/siglip2-base-patch16-224-ONNX', n = 224, d = new Uint8ClampedArray(n * n * 3)
for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 3, c = (x - 112) ** 2 + (y - 112) ** 2 < 3600; d[i] = c ? 230 : x; d[i + 1] = c ? 90 : y; d[i + 2] = c ? 40 : 160 }
const m = await SiglipVisionModel.from_pretrained(M, { dtype: 'q4f16' }), p = await AutoProcessor.from_pretrained(M)
const v = (await m(await p(new RawImage(d, n, n, 3)))).pooler_output.data
await writeFile(new URL('../app/public/indice/conferencia.json', import.meta.url), JSON.stringify(Array.from(v, (x) => +x.toFixed(4)))); console.log(v.length); process.exit()

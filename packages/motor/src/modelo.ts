/** Liga o motor ao SigLIP 2 no navegador. Feito para rodar dentro de um Web Worker. */
import { env, AutoProcessor, RawImage, SiglipVisionModel } from '@huggingface/transformers'
import { abrir, comparar, recortes, type Indice, type Resultado } from './index'

export interface Opcoes {
  indice: string
  /** Pasta que contém a pasta do modelo. Sem isto, baixa do Hugging Face. */
  pastaModelos?: string
  /** Pasta com os .wasm do onnxruntime-web. */
  pastaMotor?: string
  aoBaixar?: (baixado: number, total: number) => void
}
/** Se o primeiro recorte passar disto, o segundo é dispensado: esperar o dobro não compensa o ganho. */
const PACIENCIA_MS = 5000
export interface Tempos { preparo: number; modelo: number; comparacao: number; total: number }
export interface Leitura extends Resultado { tempos: Tempos; vetor: Float32Array; recortes: { x: number; y: number; lado: number }[]; parcial: boolean }
export const MODELO = 'onnx-community/siglip2-base-patch16-224-ONNX'

type Visao = { (x: unknown): Promise<{ pooler_output: { data: Float32Array } }>; dispose(): Promise<unknown> }

/** Imagem feita por conta, igual em todo aparelho: serve para conferir se a placa de vídeo calcula certo. */
function padrao(): RawImage {
  const n = 224, d = new Uint8ClampedArray(n * n * 3)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 3, dentro = (x - 112) ** 2 + (y - 112) ** 2 < 3600
    d[i] = dentro ? 230 : x; d[i + 1] = dentro ? 90 : y; d[i + 2] = dentro ? 40 : 160
  }
  return new RawImage(d, n, n, 3)
}

export class Reconhecedor {
  private constructor(readonly indice: Indice, readonly motor: 'webgpu' | 'wasm', readonly carga: number, private proc: (i: RawImage) => Promise<unknown>, private modelo: Visao) {}

  static async criar(o: Opcoes): Promise<Reconhecedor> {
    const t0 = performance.now()
    if (o.pastaModelos) { env.allowRemoteModels = false; env.allowLocalModels = true; env.localModelPath = o.pastaModelos }
    const w = env.backends.onnx.wasm
    if (w) { if (o.pastaMotor) w.wasmPaths = o.pastaMotor; w.numThreads = globalThis.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1 }
    const r = await fetch(o.indice)
    if (!r.ok) throw new Error(`Índice não carregou (${r.status})`)
    const indice = abrir(await r.arrayBuffer())
    const proc = (await AutoProcessor.from_pretrained(MODELO)) as unknown as (i: RawImage) => Promise<unknown>
    const carrega = (device: 'webgpu' | 'wasm') => SiglipVisionModel.from_pretrained(MODELO, {
      dtype: 'q4f16', device,
      progress_callback: (p: { status: string; loaded?: number; total?: number; file?: string }) => { if (p.status === 'progress' && p.file?.endsWith('.onnx') && p.total) o.aoBaixar?.(p.loaded ?? 0, p.total) },
    }) as unknown as Promise<Visao>
    const gpu = await temGpu()
    if (gpu) {
      try {
        const m = await carrega('webgpu')
        // Há placa que aceita o modelo e devolve lixo. Compara uma imagem conhecida com a resposta esperada.
        const v = (await m(await proc(padrao()))).pooler_output.data, esperado = await fetch(o.indice.replace(/[^/]+$/, 'conferencia.json')).then((x) => x.json()) as number[]
        let a = 0, b = 0, c = 0
        for (let i = 0; i < esperado.length; i++) { a += v[i]! * esperado[i]!; b += v[i]! ** 2; c += esperado[i]! ** 2 }
        if (a / Math.sqrt(b * c) > 0.97) return new Reconhecedor(indice, 'webgpu', performance.now() - t0, proc, m)
        await m.dispose()
      } catch (e) { console.warn('Placa de vídeo recusada, seguindo no processador', e) }
    }
    return new Reconhecedor(indice, 'wasm', performance.now() - t0, proc, await carrega('wasm'))
  }

  /** Devolve uma leitura parcial com o primeiro recorte e a final com os dois. */
  async *ler(foto: ImageBitmap): AsyncGenerator<Leitura> {
    const cortes = recortes(foto.width, foto.height), vetores: Float32Array[] = [], t: Tempos = { preparo: 0, modelo: 0, comparacao: 0, total: 0 }, t0 = performance.now()
    for (const [i, c] of cortes.entries()) {
      const a = performance.now()
      const tela = new OffscreenCanvas(224, 224), x = tela.getContext('2d', { willReadFrequently: true })!
      x.imageSmoothingQuality = 'high'
      x.fillStyle = '#fff'; x.fillRect(0, 0, 224, 224)
      x.drawImage(foto, c.x, c.y, c.lado, c.lado, 0, 0, 224, 224)
      const entrada = await this.proc(new RawImage(x.getImageData(0, 0, 224, 224).data, 224, 224, 4).rgb())
      const b = performance.now()
      vetores.push(Float32Array.from((await this.modelo(entrada)).pooler_output.data))
      const d = performance.now(), r = comparar(this.indice, vetores)
      const e = performance.now()
      t.preparo += b - a; t.modelo += d - b; t.comparacao += e - d; t.total = e - t0
      yield { ...r, tempos: { ...t }, vetor: vetores[0]!, recortes: cortes.slice(0, i + 1), parcial: i < cortes.length - 1 && t.total < PACIENCIA_MS }
      if (t.total >= PACIENCIA_MS) return
    }
  }

  /** Vetor da imagem de conferência, usado para gerar `conferencia.json`. */
  async conferencia() { return Array.from((await this.modelo(await this.proc(padrao()))).pooler_output.data) }
}

async function temGpu() {
  const g = (navigator as { gpu?: { requestAdapter(): Promise<{ features: Set<string> } | null> } }).gpu
  try { return !!(await g?.requestAdapter())?.features.has('shader-f16') } catch { return false }
}

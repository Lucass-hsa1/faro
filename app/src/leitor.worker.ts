import { Reconhecedor } from '@faro/motor/modelo'
let pronto: Promise<Reconhecedor> | null = null
const diz = (m: unknown) => (self as unknown as { postMessage(m: unknown): void }).postMessage(m)
addEventListener('message', async (e: MessageEvent<{ tipo: 'carregar' | 'ler' | 'conferencia'; base: string; foto?: ImageBitmap; n?: number }>) => {
  const { tipo, base, foto, n } = e.data
  try {
    pronto ??= Reconhecedor.criar({ indice: `${base}indice/gen1.bin`, pastaModelos: `${base}modelo/`, pastaMotor: `${base}motor/`, aoBaixar: (b, t) => diz({ tipo: 'baixando', b, t }) })
    const r = await pronto
    if (tipo === 'carregar') diz({ tipo: 'pronto', motor: r.motor, carga: r.carga })
    if (tipo === 'conferencia') diz({ tipo: 'conferencia', v: await r.conferencia() })
    if (tipo === 'ler' && foto) { for await (const leitura of r.ler(foto)) diz({ tipo: 'leitura', n, motor: r.motor, carga: r.carga, leitura }); foto.close() }
  } catch (erro) { pronto = null; diz({ tipo: 'erro', n, texto: erro instanceof Error ? erro.message : String(erro) }) }
})

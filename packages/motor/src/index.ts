/** Motor de busca por imagem. Só matemática: não conhece Pokémon, tela nem rede. */

/** Índice compacto: vetores em int8, já centralizados, de vários estilos por item. */
export interface Indice {
  itens: number
  estilos: string[]
  dim: number
  /** Nota mínima para dizer que a foto pertence ao catálogo. */
  corte: number
  /** "Jeito de foto" médio, subtraído de cada foto antes de comparar. */
  centro: Float32Array
  /** estilos × itens × dim */
  dados: Int8Array
}
export interface Candidato { posicao: number; nota: number; porEstilo: number[] }
export interface Resultado { reconhecido: boolean; nota: number; corte: number; folga: number; candidatos: Candidato[] }

const MAGICO = 0x4f524146 // "FARO"

export function normalizar(v: ArrayLike<number>): Float32Array {
  let s = 0
  for (let i = 0; i < v.length; i++) s += v[i]! * v[i]!
  const n = Math.sqrt(s) || 1
  return Float32Array.from(v, (x) => x / n)
}

/** Junta os vetores dos recortes de uma mesma foto num só. */
export function juntar(vetores: ArrayLike<number>[]): Float32Array {
  if (!vetores.length) throw new Error('Nenhum vetor para juntar')
  const soma = new Float32Array(vetores[0]!.length)
  for (const v of vetores) {
    if (v.length !== soma.length) throw new Error('Vetores de tamanhos diferentes')
    const n = normalizar(v)
    for (let i = 0; i < soma.length; i++) soma[i]! += n[i]!
  }
  return normalizar(soma)
}

export function comparar(indice: Indice, vetores: ArrayLike<number>[], quantos = 8): Resultado {
  const { dim, itens, estilos, dados, centro } = indice
  const q = juntar(vetores)
  if (q.length !== dim) throw new Error(`Esperava ${dim} números, recebi ${q.length}`)
  for (let i = 0; i < dim; i++) q[i]! -= centro[i]!
  const c = normalizar(q)
  const todos: Candidato[] = []
  for (let k = 0; k < itens; k++) {
    const porEstilo: number[] = []
    for (let e = 0; e < estilos.length; e++) {
      const ini = (e * itens + k) * dim
      let s = 0, n = 0
      for (let i = 0; i < dim; i++) { const x = dados[ini + i]!; s += c[i]! * x; n += x * x }
      porEstilo.push(s / (Math.sqrt(n) || 1))
    }
    todos.push({ posicao: k, nota: porEstilo.reduce((a, b) => a + b, 0) / porEstilo.length, porEstilo })
  }
  todos.sort((a, b) => b.nota - a.nota)
  const nota = todos[0]!.nota
  return { reconhecido: nota >= indice.corte, nota, corte: indice.corte, folga: nota - (todos[1]?.nota ?? 0), candidatos: todos.slice(0, quantos) }
}

/** Quantiza para int8, escalando cada vetor pelo seu maior valor (a direção é o que importa). */
export function compactar(v: ArrayLike<number>): Int8Array {
  let m = 0
  for (let i = 0; i < v.length; i++) m = Math.max(m, Math.abs(v[i]!))
  return Int8Array.from(v, (x) => Math.round((x / (m || 1)) * 127))
}

/** Monta o índice a partir dos vetores brutos. `brutos[estilo][item]`. */
export function montarIndice(brutos: ArrayLike<number>[][], estilos: string[], centro: ArrayLike<number>, corte: number): Indice {
  const itens = brutos[0]!.length, dim = centro.length
  const dados = new Int8Array(estilos.length * itens * dim)
  brutos.forEach((vs, e) => {
    const media = new Float32Array(dim)
    for (const v of vs) for (let i = 0; i < dim; i++) media[i]! += v[i]! / itens
    vs.forEach((v, k) => dados.set(compactar(Float32Array.from(v, (x, i) => x - media[i]!)), (e * itens + k) * dim))
  })
  return { itens, estilos, dim, corte, centro: Float32Array.from(centro), dados }
}

export function gravar(x: Indice): Uint8Array {
  const nomes = new TextEncoder().encode(JSON.stringify(x.estilos))
  const folga = (4 - (nomes.length % 4)) % 4
  const cab = 24, total = cab + nomes.length + folga + x.dim * 4 + x.dados.length
  const b = new ArrayBuffer(total), d = new DataView(b)
  ;[MAGICO, 1, x.itens, x.dim, nomes.length].forEach((n, i) => d.setUint32(i * 4, n, true))
  d.setFloat32(20, x.corte, true)
  const u = new Uint8Array(b); u.set(nomes, cab)
  let p = cab + nomes.length + folga
  for (const f of x.centro) { d.setFloat32(p, f, true); p += 4 }
  u.set(new Uint8Array(x.dados.buffer, x.dados.byteOffset, x.dados.length), p)
  return u
}

export function abrir(buf: ArrayBuffer): Indice {
  const d = new DataView(buf)
  if (buf.byteLength < 24 || d.getUint32(0, true) !== MAGICO) throw new Error('Arquivo não é um índice do motor')
  if (d.getUint32(4, true) !== 1) throw new Error('Versão de índice desconhecida')
  const itens = d.getUint32(8, true), dim = d.getUint32(12, true), nn = d.getUint32(16, true)
  const estilos = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 24, nn))) as string[]
  let p = 24 + nn + ((4 - (nn % 4)) % 4)
  const esperado = p + dim * 4 + estilos.length * itens * dim
  if (buf.byteLength !== esperado) throw new Error('Índice incompleto')
  const centro = new Float32Array(dim)
  for (let i = 0; i < dim; i++, p += 4) centro[i] = d.getFloat32(p, true)
  return { itens, estilos, dim, corte: d.getFloat32(20, true), centro, dados: new Int8Array(buf, p) }
}

/** Dois recortes quadrados e centrais: a foto toda e o miolo. */
export function recortes(largura: number, altura: number): { x: number; y: number; lado: number }[] {
  const menor = Math.min(largura, altura)
  return [menor, Math.round(menor * 0.7)].map((lado) => ({ x: Math.floor((largura - lado) / 2), y: Math.floor((altura - lado) / 2), lado }))
}

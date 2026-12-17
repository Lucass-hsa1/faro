/**
 * Cenários do interior da lente, pintados por código. Cada tipo tem relevo e paleta próprios, e cada estilo de arte
 * muda o acabamento: pixel (poucos pontos), ilustração (cor chapada com contorno) e 3d (degradê e desfoque de lente).
 */
export type Estilo = 'pixel' | 'ilustracao' | '3d'
export const CAMADAS = ['ceu', 'longe', 'meio', 'frente'] as const
export type Camada = (typeof CAMADAS)[number]
type Forma = 'montes' | 'picos' | 'mesas' | 'copas' | 'ondas' | 'ruinas' | 'cristais' | 'nuvens' | 'torres' | 'capim'
interface Receita { ceu: [string, string]; longe: string; meio: string; frente: string; formas: [Forma, Forma, Forma]; astro?: [string, number, number, number]; pontos?: string }
const R: Record<string, Receita> = {
  normal: { ceu: ['#7fb2c4', '#f3e3b8'], longe: '#b7b98a', meio: '#8e9a58', frente: '#4f6234', formas: ['montes', 'montes', 'capim'], astro: ['#fff4cf', 0.74, 0.24, 0.07] },
  voador: { ceu: ['#4c86bd', '#f5dcc0'], longe: '#dfe6e6', meio: '#f6efe2', frente: '#ffffff', formas: ['nuvens', 'nuvens', 'nuvens'], astro: ['#fff2c4', 0.3, 0.3, 0.1] },
  planta: { ceu: ['#5f9f8d', '#e9eeb0'], longe: '#7fae72', meio: '#3f7d48', frente: '#1d4a31', formas: ['copas', 'copas', 'capim'], astro: ['#fbffd6', 0.7, 0.2, 0.08], pontos: '#f4ffbe' },
  inseto: { ceu: ['#88a53f', '#f0ecac'], longe: '#8fa84c', meio: '#5a7a2b', frente: '#2c4718', formas: ['copas', 'capim', 'capim'], pontos: '#fff6a0' },
  fogo: { ceu: ['#4a1420', '#f58a3c'], longe: '#8a2b21', meio: '#5a1a1c', frente: '#270c12', formas: ['picos', 'picos', 'cristais'], astro: ['#ffd36a', 0.5, 0.45, 0.2], pontos: '#ffc45a' },
  água: { ceu: ['#1f6f9e', '#d9efdc'], longe: '#3f93ae', meio: '#23708f', frente: '#0f4562', formas: ['ondas', 'ondas', 'ondas'], astro: ['#fff9df', 0.68, 0.3, 0.09] },
  gelo: { ceu: ['#4f8fa6', '#eef7ee'], longe: '#a8d0d4', meio: '#d7ecea', frente: '#ffffff', formas: ['picos', 'cristais', 'montes'], pontos: '#ffffff' },
  elétrico: { ceu: ['#3a3552', '#f0c24a'], longe: '#6d5a4a', meio: '#463b40', frente: '#211c28', formas: ['montes', 'torres', 'capim'], pontos: '#fff2a0' },
  veneno: { ceu: ['#3c2450', '#c47f9c'], longe: '#714a78', meio: '#4b2e5a', frente: '#25142f', formas: ['copas', 'montes', 'capim'], pontos: '#c9f08a' },
  psíquico: { ceu: ['#53244f', '#f5a9a0'], longe: '#b05a7e', meio: '#7d356a', frente: '#3b163e', formas: ['montes', 'cristais', 'montes'], astro: ['#ffe9d0', 0.36, 0.28, 0.13], pontos: '#ffe0ee' },
  terra: { ceu: ['#c98b4a', '#f7e0a8'], longe: '#c27c46', meio: '#94522c', frente: '#55291a', formas: ['mesas', 'mesas', 'montes'], astro: ['#fff3c8', 0.25, 0.25, 0.09] },
  pedra: { ceu: ['#7d94a0', '#eadfc0'], longe: '#a59a80', meio: '#766a54', frente: '#3f382e', formas: ['mesas', 'picos', 'cristais'] },
  lutador: { ceu: ['#7c2f2b', '#f3b27a'], longe: '#a14e3a', meio: '#6b2d29', frente: '#34161a', formas: ['picos', 'mesas', 'montes'], astro: ['#ffe2a8', 0.5, 0.36, 0.17] },
  fantasma: { ceu: ['#15142f', '#6d62a0'], longe: '#3d3868', meio: '#252246', frente: '#0f0e22', formas: ['montes', 'ruinas', 'ruinas'], astro: ['#e8e4ff', 0.7, 0.24, 0.11], pontos: '#b8f0e0' },
  dragão: { ceu: ['#1f2a66', '#ee9f86'], longe: '#4e5aa0', meio: '#2f3876', frente: '#151a42', formas: ['picos', 'picos', 'nuvens'], astro: ['#ffe6bf', 0.3, 0.3, 0.1] },
  aço: { ceu: ['#4b6670', '#dfe0cf'], longe: '#8599a0', meio: '#566c76', frente: '#28383f', formas: ['torres', 'torres', 'mesas'] },
  fada: { ceu: ['#c07aa6', '#fdeacb'], longe: '#dc9fbe', meio: '#b36a97', frente: '#703a68', formas: ['montes', 'copas', 'capim'], pontos: '#fff6e0' },
  sombrio: { ceu: ['#17141c', '#6a5a66'], longe: '#3b333f', meio: '#262029', frente: '#100d14', formas: ['picos', 'ruinas', 'capim'], astro: ['#efe8dc', 0.6, 0.2, 0.05] },
}
export const receita = (tipo: string): Receita => R[tipo] ?? R['normal']!

function sorteio(semente: number) { let s = semente >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const semente = (s: string) => [...s].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261)

/** Contorno de cima do terreno, em pontos de 0 a 1. */
function relevo(f: Forma, base: number, alt: number, r: () => number): [number, number][] {
  const p: [number, number][] = [], suave = (n: number, a: number) => { const o = Array.from({ length: 4 }, () => [r() * 6.28, 1 + r() * n] as const); for (let i = 0; i <= 90; i++) { const x = i / 90; p.push([x, base - a * o.reduce((s, [d, k], j) => s + Math.sin(x * 6.28 * k + d) / (j + 1.5), 0)]) } }
  if (f === 'montes') suave(2.2, alt * 0.45)
  else if (f === 'nuvens' || f === 'copas') { let x = -0.05; const t = f === 'copas' ? 0.055 : 0.1; while (x < 1.05) { const l = t * (0.7 + r()), h = alt * (0.35 + r() * 0.75); for (let a = 0; a <= 8; a++) p.push([x + l * (a / 8), base - h - l * 0.55 * Math.sin((a / 8) * Math.PI)]); x += l } }
  else if (f === 'picos') { let x = -0.1; while (x < 1.1) { const l = 0.1 + r() * 0.16, h = alt * (0.6 + r()); p.push([x, base + alt * 0.1], [x + l * (0.35 + r() * 0.25), base - h], [x + l * 0.72, base - h * 0.45]); x += l } p.push([1.1, base]) }
  else if (f === 'mesas') { let x = -0.05; while (x < 1.05) { const l = 0.1 + r() * 0.18, h = alt * r() * 1.2; p.push([x, base - h * 0.1], [x + 0.012, base - h], [x + l - 0.02, base - h * 0.96], [x + l, base - h * 0.1]); x += l + r() * 0.05 } }
  else if (f === 'ondas') { const d = r() * 6; for (let i = 0; i <= 120; i++) { const x = i / 120; p.push([x, base - alt * 0.22 * Math.abs(Math.sin(x * 15 + d)) - alt * 0.15 * Math.sin(x * 5 + d)]) } }
  else if (f === 'cristais') { let x = -0.05; while (x < 1.05) { const l = 0.03 + r() * 0.07, h = alt * r() * 1.3; p.push([x, base], [x + l * 0.3, base - h], [x + l * 0.65, base - h * 0.8], [x + l, base]); x += l + r() * 0.03 } }
  else if (f === 'capim') { for (let x = -0.02; x < 1.02; x += 0.011 + r() * 0.012) { const h = alt * (0.25 + r() * 0.8); p.push([x, base], [x + (r() - 0.5) * 0.03, base - h], [x + 0.009, base]) } }
  else { let x = -0.03; while (x < 1.03) { const l = 0.035 + r() * 0.07, h = alt * (0.3 + r() * 1.2); if (f === 'torres') p.push([x, base], [x + l * 0.35, base - h], [x + l * 0.42, base - h * 1.25], [x + l * 0.5, base - h], [x + l, base]); else p.push([x, base], [x, base - h], [x + l * 0.35, base - h * 0.86], [x + l * 0.6, base - h * 1.04], [x + l, base - h * 0.7], [x + l, base]); x += l + 0.02 + r() * 0.07 } }
  return p
}

export function pintar(tipo: string, camada: Camada, estilo: Estilo): HTMLCanvasElement {
  const c = receita(tipo), N = estilo === 'pixel' ? 112 : 1024, tela = document.createElement('canvas'); tela.width = tela.height = N
  const x = tela.getContext('2d')!, r = sorteio(semente(tipo + camada))
  if (camada === 'ceu') {
    const faixas = estilo === '3d' ? 0 : estilo === 'pixel' ? 9 : 6
    const g = x.createLinearGradient(0, 0, 0, N); g.addColorStop(0, c.ceu[0]); g.addColorStop(0.72, c.ceu[1]); x.fillStyle = g; x.fillRect(0, 0, N, N)
    if (faixas) { const ref = x.getImageData(0, 0, 1, N).data; for (let i = 0; i < faixas; i++) { const y = Math.floor(((i + 0.5) / faixas) * N * 0.8) * 4; x.fillStyle = `rgb(${ref[y]},${ref[y + 1]},${ref[y + 2]})`; x.fillRect(0, Math.floor((i / faixas) * N * 0.8), N, N) } }
    if (c.astro) { const [cor, ax, ay, ar] = c.astro; if (estilo === '3d') { const h = x.createRadialGradient(ax * N, ay * N, 0, ax * N, ay * N, ar * N * 3); h.addColorStop(0, cor); h.addColorStop(0.28, cor + 'cc'); h.addColorStop(1, cor + '00'); x.fillStyle = h; x.fillRect(0, 0, N, N) } else { x.globalAlpha = 0.28; x.fillStyle = cor; x.beginPath(); x.arc(ax * N, ay * N, ar * N * 1.5, 0, 7); x.fill(); x.globalAlpha = 1; x.beginPath(); x.arc(ax * N, ay * N, ar * N, 0, 7); x.fill() } }
    return tela
  }
  const i = camada === 'longe' ? 0 : camada === 'meio' ? 1 : 2, base = [0.62, 0.72, 0.88][i]!, alt = [0.17, 0.13, 0.09][i]!, cor = [c.longe, c.meio, c.frente][i]!
  const pts = relevo(c.formas[i]!, base, alt, r)
  const traca = () => { x.beginPath(); x.moveTo(-0.1 * N, 1.1 * N); for (const [a, b] of pts) x.lineTo(a * N, b * N); x.lineTo(1.1 * N, 1.1 * N); x.closePath() }
  if (estilo === '3d') {
    x.filter = `blur(${[7, 3, 11][i]}px)`
    const g = x.createLinearGradient(0, (base - alt) * N, 0, N); g.addColorStop(0, cor); g.addColorStop(1, i < 2 ? [c.meio, c.frente][i]! : cor); x.fillStyle = g; traca(); x.fill(); x.filter = 'none'
  } else {
    x.fillStyle = cor; traca(); x.fill()
    x.save(); traca(); x.clip(); x.globalAlpha = 0.22; x.fillStyle = [c.meio, c.frente, '#000'][i]!; x.translate(0.02 * N, 0.07 * N); traca(); x.fill(); x.restore()
    if (estilo === 'ilustracao') { x.strokeStyle = c.frente; x.lineWidth = [2, 4, 5][i]!; x.lineJoin = 'round'; traca(); x.stroke() }
  }
  if (c.pontos && i > 0) { x.fillStyle = c.pontos; for (let k = 0; k < 26; k++) { const t = (estilo === 'pixel' ? 1 : 2 + r() * 5), a = r() * N, b = r() * N * 0.8; x.globalAlpha = 0.35 + r() * 0.6; if (estilo === 'pixel') x.fillRect(a | 0, b | 0, 1, 1); else { x.beginPath(); x.arc(a, b, t, 0, 7); x.fill() } } x.globalAlpha = 1 }
  if (estilo === 'pixel') { const d = x.getImageData(0, 0, N, N); for (let k = 3; k < d.data.length; k += 4) d.data[k] = d.data[k]! > 120 ? 255 : 0; x.putImageData(d, 0, 0) }
  return tela
}

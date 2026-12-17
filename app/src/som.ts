/** Sons do aparelho, gerados na hora, mais o grito (fonte pública) e a voz do próprio navegador. */
let ctx: AudioContext | null = null
export const som = { ligado: localStorage.getItem('faro:som') !== 'nao' }
const c = () => (ctx ??= new AudioContext())
function toque(f: number, dur: number, tipo: OscillatorType, vol: number, quando = 0, ate = f) { if (!som.ligado || !navigator.userActivation?.hasBeenActive) return; const x = c(), o = x.createOscillator(), g = x.createGain(), t = x.currentTime + quando; o.type = tipo; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(ate, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(x.destination); o.start(t); o.stop(t + dur) }
export const clique = () => toque(1900, 0.03, 'square', 0.03)
export const lamina = () => { toque(420, 0.12, 'triangle', 0.06, 0, 1500); toque(1500, 0.1, 'triangle', 0.04, 0.16, 520) }
export const achou = () => [523, 659, 988].forEach((f, i) => toque(f, 0.2, 'triangle', 0.08, i * 0.08))
export const errou = () => toque(240, 0.28, 'sawtooth', 0.04, 0, 130)
let atual: HTMLAudioElement | null = null
export function grito(url: string) { if (!som.ligado) return; atual?.pause(); atual = new Audio(); atual.crossOrigin = 'anonymous'; atual.src = url; atual.volume = 0.4; atual.play().catch(() => {}) }
export function falar(texto: string) { if (!som.ligado || !('speechSynthesis' in window)) return; speechSynthesis.cancel(); const f = new SpeechSynthesisUtterance(texto); f.lang = 'pt-BR'; f.rate = 1.04; f.pitch = 0.9; const v = speechSynthesis.getVoices().find((x) => x.lang.replace('_', '-') === 'pt-BR'); if (v) f.voice = v; speechSynthesis.speak(f) }
export function calar() { atual?.pause(); window.speechSynthesis?.cancel() }

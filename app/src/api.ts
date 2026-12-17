import './api.css'
const base = import.meta.env.BASE_URL, $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!
void import(/* @vite-ignore */ `${base}componente.js`)
// Os exemplos são endereço + função conhecida; nada do que se digita é executado como código.
const EX = [
  { url: 'api/v1/pokemon/6.json', f: (d: any) => d, txt: (u: string) => `const r = await fetch('${u}')\nawait r.json()` },
  { url: 'api/v1/pokemon.json', f: (d: any) => d.pokemon.sort((a: any, b: any) => b.atributos.velocidade - a.atributos.velocidade).slice(0, 5).map((p: any) => `${p.nome}: ${p.atributos.velocidade}`), txt: (u: string) => `const { pokemon } = await (await fetch('${u}')).json()\npokemon.sort((a, b) => b.atributos.velocidade - a.atributos.velocidade)\n  .slice(0, 5).map((p) => \`\${p.nome}: \${p.atributos.velocidade}\`)` },
  { url: 'api/v1/tipos.json', f: (d: any) => Object.keys(d.ataque).filter((t) => (d.ataque[t]['água'] ?? 1) > 1), txt: (u: string) => `const { ataque } = await (await fetch('${u}')).json()\n// quem bate forte em água\nObject.keys(ataque).filter((t) => ataque[t]['água'] > 1)` },
]
let n = 0
const codigo = $<HTMLTextAreaElement>('#codigo'), saida = $('#saida'); codigo.readOnly = true
const mostra = (i: number) => { n = i; codigo.value = EX[i]!.txt(`${location.origin}${base}${EX[i]!.url}`); saida.textContent = 'Aperte Rodar para ver o resultado.' }
async function roda() { const t = performance.now(); saida.textContent = 'Buscando…'; try { const r = await fetch(base + EX[n]!.url); if (!r.ok) throw new Error(`Resposta ${r.status}`); const d = EX[n]!.f(await r.json()); saida.textContent = `// ${Math.round(performance.now() - t)} ms\n${JSON.stringify(d, null, 2)}` } catch (e) { saida.textContent = `Não deu certo: ${(e as Error).message}` } }
document.querySelectorAll<HTMLElement>('[data-ex]').forEach((b) => b.addEventListener('click', () => mostra(Number(b.dataset['ex'])))); $('#rodar').addEventListener('click', () => void roda()); mostra(0)

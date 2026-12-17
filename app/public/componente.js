/**
 * <faro-ficha numero="25" estilo="pixel">  cartão pequeno com arte, tipos e atributos
 * <faro-aparelho>                          o aparelho inteiro, com câmera
 */
const BASE = new URL('./', import.meta.url).href
const COR = { normal: '#6b5f4b', lutador: '#8f3324', voador: '#3f5f8c', veneno: '#6d3a78', terra: '#845022', pedra: '#665739', inseto: '#566a12', fantasma: '#473c77', aço: '#43616a', fogo: '#b03c12', água: '#1b5f8c', planta: '#2f6b35', elétrico: '#7d5f00', psíquico: '#a22d5d', gelo: '#23717a', dragão: '#34429a', sombrio: '#4a3d36', fada: '#9c3f78' }
class Ficha extends HTMLElement {
  static observedAttributes = ['numero', 'estilo']
  #n = 0
  connectedCallback() { if (!this.shadowRoot) this.attachShadow({ mode: 'open' }); void this.#desenha() }
  attributeChangedCallback() { if (this.shadowRoot) void this.#desenha() }
  async #desenha() {
    const pedido = ++this.#n, id = Number(this.getAttribute('numero')), raiz = this.shadowRoot
    const el = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e }
    const css = el('style', '', ':host{display:inline-block;width:240px;font:400 14px/1.4 system-ui,sans-serif;color:#13211f}.c{background:#f3ead6;border:2px solid #13211f;border-radius:3px;padding:14px}img{display:block;width:100%;height:150px;object-fit:contain}.px{image-rendering:pixelated}b{font-size:22px;line-height:1.1}.t{display:flex;gap:5px;margin:8px 0}.t span{color:#fff;font-weight:700;font-size:12.5px;padding:2px 8px;border-radius:2px}a{color:inherit}')
    try {
      if (!Number.isInteger(id) || id < 1 || id > 151) throw new Error('Use numero de 1 a 151')
      const r = await fetch(`${BASE}api/v1/pokemon/${id}.json`); if (!r.ok) throw new Error('Não carregou'); const p = await r.json(); if (pedido !== this.#n) return
      const estilo = p.arte[this.getAttribute('estilo')] ? this.getAttribute('estilo') : 'ilustracao', c = el('div', 'c'), img = el('img', estilo === 'pixel' ? 'px' : ''), t = el('div', 't'), a = el('a', '', 'Abrir ficha')
      img.crossOrigin = 'anonymous'; img.alt = p.nome; img.src = p.arte[estilo]; p.tipos.forEach((x) => { const s = el('span', '', x); s.style.background = COR[x]; t.append(s) })
      a.href = `${BASE}#${p.slug}`; c.append(img, el('b', '', p.nome), t, el('p', '', `${p.altura.toLocaleString('pt-BR')} m, ${p.peso.toLocaleString('pt-BR')} kg`), a); raiz.replaceChildren(css, c)
    } catch (e) { if (pedido === this.#n) raiz.replaceChildren(css, el('div', 'c', e.message)) }
  }
}
class Aparelho extends HTMLElement {
  connectedCallback() { if (this.firstChild) return; const f = document.createElement('iframe'); f.src = BASE; f.allow = 'camera; clipboard-write'; f.title = 'Reconhecer Pokémon pela câmera'; f.style.cssText = 'width:100%;height:100%;border:0'; if (!this.style.height) this.style.height = '720px'; this.style.display = 'block'; this.append(f) }
}
if (!customElements.get('faro-ficha')) customElements.define('faro-ficha', Ficha)
if (!customElements.get('faro-aparelho')) customElements.define('faro-aparelho', Aparelho)

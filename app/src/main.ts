import './estilo.css'
import projeto from '../projeto.json'
import { analisarTime, buscar, fraquezas, type Resumo, type Tabela } from '@faro/consulta'
import type { Leitura } from '@faro/motor/modelo'
import { Aparelho } from './aparelho'
import { arte } from './arte'
import type { Estilo } from './cenas'
import { CORES } from './cores'
import { achou, calar, clique, errou, falar, grito, lamina, som } from './som'

interface Ficha extends Resumo { evolucoes: { de: number; para: number; como: string }[]; golpes: { nome: string; tipo: string; nivel: number; poder: number | null }[] }
type Modo = 'ficha' | 'camera' | 'sombra' | 'time' | 'dentro'
const base = import.meta.env.BASE_URL, $ = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector<E>(s)!
const pega = async <X>(c: string): Promise<X> => { const r = await fetch(base + c); if (!r.ok) throw new Error(`${c}: ${r.status}`); return r.json() as Promise<X> }
const painel = $('#painel'), video = $<HTMLVideoElement>('#video'), entrada = $<HTMLInputElement>('#arquivo')
const num = (n: number) => String(n).padStart(3, '0'), br = (n: number, c = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: c })
const etiqueta = (t: string, x = '') => `<span class="tipo" style="--t:${CORES[t]?.tinta}">${t}${x && `<i>${x}</i>`}</span>`
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

const [{ pokemon: lista }, { ataque: tabela }] = await Promise.all([pega<{ pokemon: Resumo[] }>('api/v1/pokemon.json'), pega<{ ataque: Tabela }>('api/v1/tipos.json')])
const por = (id: number) => lista[id - 1]!
const aparelho = new Aparelho($<HTMLCanvasElement>('#cena'))
let modo: Modo = 'ficha', atual = 0, estilo: Estilo = 'ilustracao', fluxo: MediaStream | null = null
let leitura: (Leitura & { motor: string; carga: number }) | null = null, ultimaFoto: ImageBitmap | null = null, nLeitura = 0, baixa = { b: 0, t: 0 }, estadoIA: 'parado' | 'carregando' | 'pronto' | 'erro' = 'parado'

// ───────── ficha
const fichas = new Map<number, Promise<Ficha>>()
const ficha = (id: number) => { let f = fichas.get(id); if (!f) { f = pega<Ficha>(`api/v1/pokemon/${id}.json`); f.catch(() => fichas.delete(id)); fichas.set(id, f) } return f }
function tingir(tipo: string) { const c = CORES[tipo]!; document.documentElement.style.setProperty('--tinta', c.tinta); document.documentElement.style.setProperty('--papel', c.papel) }
async function abrirFicha(id: number, o: { sentido?: number; gritar?: boolean; manterModo?: boolean } = {}) {
  const p = por(id), sentido = o.sentido ?? (id >= atual ? -1 : 1); atual = id; pararCamera()
  if (!o.manterModo) trocarModo('ficha', false)
  void aparelho.escurecer(false); lamina(); const troca = aparelho.mostrar(p.tipos[0]!, arte(p, estilo), estilo, sentido); setTimeout(() => { if (atual === id) tingir(p.tipos[0]!) }, 240)
  for (const b of document.querySelectorAll<HTMLElement>('#itens button')) b.toggleAttribute('aria-current', Number(b.dataset['id']) === id)
  if (!o.manterModo) { history.replaceState(null, '', `#${p.slug}`); document.title = `${p.nome} · ${projeto.nome}`; await desenharFicha(id) }
  await troca; if (o.gritar && atual === id) grito(p.som)
  for (const v of [id + 1, id - 1]) if (v >= 1 && v <= 151) void arte(por(v), estilo)
}
const NOMES: Record<string, string> = { vida: 'Vida', ataque: 'Ataque', defesa: 'Defesa', ataqueEspecial: 'Ataque especial', defesaEspecial: 'Defesa especial', velocidade: 'Velocidade' }
async function desenharFicha(id: number) {
  const f = await ficha(id).catch(() => null); if (modo !== 'ficha' || atual !== id) return
  if (!f) { painel.innerHTML = `<h1 class="m">${por(id).nome}</h1><p>Esta ficha ainda não foi guardada no aparelho. Conecte-se à internet e abra de novo.</p>`; return }
  const fr = fraquezas(tabela, f.tipos), x = (v: number) => (v === 0.25 ? '¼×' : v === 0.5 ? '½×' : `${v}×`)
  const ordem: { id: number; como: string }[] = []; for (const e of f.evolucoes) { if (!ordem.length) ordem.push({ id: e.de, como: '' }); ordem.push({ id: e.para, como: e.como }) }
  painel.innerHTML = `<p class="num">${num(f.id)}</p><h1>${f.nome}</h1><div class="tipos">${f.tipos.map((t) => etiqueta(t)).join('')}</div>
    <dl class="med"><div><dt>Altura</dt><dd>${br(f.altura)} m</dd></div><div><dt>Peso</dt><dd>${br(f.peso)} kg</dd></div></dl>
    <div class="linha"><button class="acao leve" data-f="ouvir">Ouvir</button><button class="acao leve" data-f="time">${time.includes(f.id) ? 'Tirar do time' : 'Pôr no time'}</button></div>
    <h2>Atributos</h2>${Object.entries(f.atributos).map(([k, v]) => `<div class="barra"><span>${NOMES[k]}</span><b>${v}</b><i style="--v:${Math.min(1, v / 160)}"></i></div>`).join('')}
    <h2>Apanha mais de</h2><div class="tipos">${fr.fraco.map((t) => etiqueta(t.tipo, x(t.vezes))).join('')}</div>
    <h2>Aguenta bem</h2><div class="tipos">${[...fr.imune, ...fr.resiste].map((t) => etiqueta(t.tipo, x(t.vezes))).join('') || 'Nenhum tipo em especial.'}</div>
    ${ordem.length ? `<h2>Evolução</h2><div class="evo">${ordem.map((o) => `${o.como ? `<small>${o.como}</small>` : ''}<button data-ir="${o.id}" ${o.id === id ? 'aria-current="true"' : ''}><img crossorigin="anonymous" alt="" src="${por(o.id).arte[estilo]}">${por(o.id).nome}</button>`).join('')}</div>` : ''}
    <h2>Golpes por nível</h2><table><tr><th>Golpe</th><th>Tipo</th><th>Nível</th><th>Poder</th></tr>${f.golpes.map((g) => `<tr><td>${g.nome}</td><td>${g.tipo}</td><td class="n">${g.nivel}</td><td class="n">${g.poder ?? '–'}</td></tr>`).join('')}</table>`
  if (matchMedia('(min-width:861px)').matches) painel.scrollTop = 0
}
const frase = (p: Resumo) => { const f = fraquezas(tabela, p.tipos).fraco; return `${p.nome}. Tipo ${p.tipos.join(' e ')}. Tem ${br(p.altura)} ${p.altura >= 2 ? 'metros' : 'metro'} e pesa ${br(p.peso)} quilos.${f.length ? ` Cuidado com ataques de ${f.slice(0, 2).map((x) => x.tipo).join(' e ')}.` : ''}` }

// ───────── busca
function desenharLista() {
  const q = $<HTMLInputElement>('#busca').value, r = buscar(q, lista, tabela), e = $('#entendi')
  e.innerHTML = !q.trim() ? `${lista.length} Pokémon. Busque por nome, número ou jeito.` : r.entendi.length ? `Entendi: ${r.entendi.map((c) => (c.nega ? `<s>${c.rotulo}</s>` : `<b>${c.rotulo}</b>`)).join(', ')}. ${r.resultados.length ? `Achei ${r.resultados.length}.` : 'Ninguém é tudo isso ao mesmo tempo.'}` : r.resultados.length ? `Achei ${r.resultados.length} pelo nome.` : 'Não entendi. Tente tipo, cor, tamanho ou velocidade.'
  $('#itens').innerHTML = r.resultados.map(({ pokemon: p }) => `<li><button data-id="${p.id}" ${p.id === atual ? 'aria-current="true"' : ''}><img loading="lazy" crossorigin="anonymous" alt="" width="52" height="52" src="${p.arte['pixel']}"><span>${p.nome}</span><small>${num(p.id)}</small></button></li>`).join('')
}

// ───────── câmera e leitura
let operario: Worker | null = null
function ia() {
  if (operario) return operario
  estadoIA = 'carregando'; operario = new Worker(new URL('./leitor.worker.ts', import.meta.url), { type: 'module' })
  operario.onerror = () => falhou('O leitor não abriu neste navegador.')
  operario.onmessage = (e) => {
    const m = e.data
    if (m.tipo === 'baixando') { baixa = { b: m.b, t: m.t }; const p = document.querySelector<HTMLProgressElement>('#baixa'); if (p) { p.max = m.t; p.value = m.b; $('#baixaTxt').textContent = `Preparando o leitor: ${br(m.b / 1e6, 0)} de ${br(m.t / 1e6, 0)} MB, só na primeira vez.` } }
    else if (m.tipo === 'pronto') { estadoIA = 'pronto'; if (modo === 'camera' && !leitura) desenharCamera() }
    else if (m.tipo === 'erro') falhou(m.texto)
    else if (m.tipo === 'leitura' && m.n === nLeitura) { estadoIA = 'pronto'; leitura = { ...m.leitura, motor: m.motor, carga: m.carga }; if (!m.leitura.parcial) terminou(); else if (modo === 'camera') desenharCamera() }
  }
  operario.postMessage({ tipo: 'carregar', base }); return operario
}
function falhou(t: string) { estadoIA = 'erro'; operario?.terminate(); operario = null; aparelho.ler(false); if (modo === 'camera') painel.innerHTML = `<h1 class="m">Não consegui ler</h1><p>${esc(t)}</p><div class="linha"><button class="acao" data-f="foto">Tentar com uma foto</button></div>` }
async function ligarCamera() {
  trocarModo('camera'); if (fluxo) return disparar()
  leitura = null; ia(); desenharCamera()
  try { fluxo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } }); video.srcObject = fluxo; await video.play(); if (modo !== 'camera') return pararCamera(); await aparelho.usarVideo(video); desenharCamera() }
  catch (e) { const n = (e as DOMException)?.name; desenharCamera(n === 'NotAllowedError' ? 'A câmera está bloqueada para esta página. Libere nas permissões do navegador ou envie uma foto.' : 'Não achei uma câmera aqui. Envie uma foto que eu leio do mesmo jeito.') }
}
function pararCamera() { fluxo?.getTracks().forEach((t) => t.stop()); fluxo = null; video.srcObject = null }
async function disparar() { if (!fluxo || !video.videoWidth) return; aparelho.apertar('obturador'); clique(); await ler(await createImageBitmap(video)) }
async function ler(foto: ImageBitmap) { trocarModo('camera'); leitura = null; ultimaFoto = foto; pararCamera(); void aparelho.usarFoto(foto); aparelho.ler(true); const n = ++nLeitura; desenharCamera(); const copia = await createImageBitmap(foto); ia().postMessage({ tipo: 'ler', base, foto: copia, n }, [copia]) }
async function lerArquivo(f?: Blob | null) { if (!f) return; try { await ler(await createImageBitmap(f)) } catch { trocarModo('camera'); desenharCamera('Esse arquivo não abriu como imagem. Tente uma foto JPG ou PNG.') } }
function terminou() {
  aparelho.ler(false); const l = leitura!, p = por(l.candidatos[0]!.posicao + 1)
  if (l.reconhecido) { achou(); void abrirFicha(p.id, { manterModo: true }).then(() => grito(p.som)); setTimeout(() => falar(frase(p)), 900) } else { errou(); falar(`Isso não parece um Pokémon. O mais próximo é ${p.nome}.`) }
  if (modo === 'camera') desenharCamera(); else if (modo === 'dentro') desenharDentro()
}
const candidatos = (l: Leitura, n: number) => { const topo = Math.max(0.6, l.candidatos[0]!.nota); return l.candidatos.slice(0, n).map((c) => { const p = por(c.posicao + 1); return `<button class="cand" data-ir="${p.id}"><img crossorigin="anonymous" alt="" src="${p.arte[estilo]}"><span>${p.nome}</span><b>${br(c.nota, 3)}</b><div class="reg"><i style="width:${Math.max(0, c.nota / topo) * 100}%"></i><u style="left:${(l.corte / topo) * 100}%"></u></div></button>` }).join('') }
function desenharCamera(aviso = '') {
  if (modo !== 'camera') return
  const foto = `<button class="acao leve" data-f="foto">Enviar uma foto</button>`
  if (leitura && !leitura.parcial) {
    const p = por(leitura.candidatos[0]!.posicao + 1), ok = leitura.reconhecido, certeza = leitura.folga > 0.08 ? 'É' : 'Acho que é'
    painel.innerHTML = `<h1>${ok ? `${certeza} ${p.nome}` : 'Não parece um Pokémon'}</h1><div class="tipos">${ok ? p.tipos.map((t) => etiqueta(t)).join('') : ''}</div><p>${ok ? `Li em ${br(leitura.tempos.total / 1000)} s, sem a foto sair do seu aparelho.` : `O mais parecido é ${p.nome}, mas a semelhança ficou abaixo do mínimo. Tente chegar mais perto e com mais luz.`}</p>
      <div class="linha">${ok ? `<button class="acao" data-ir="${p.id}">Abrir ficha</button>` : ''}<button class="acao leve" data-f="camera">Ler outro</button>${foto}</div><h2>Mais parecidos</h2>${candidatos(leitura, 5)}<p style="margin-top:12px">A marca laranja é a nota mínima para eu dizer que é um Pokémon. <button data-modo="dentro" style="text-decoration:underline;font-weight:700">Ver por dentro</button></p>`; return
  }
  const lendo = !!ultimaFoto && !fluxo && nLeitura > 0 && !aviso && !leitura || !!leitura?.parcial
  painel.innerHTML = `<h1>${lendo ? 'Lendo…' : 'Mostre alguém para mim'}</h1><p style="margin-top:12px">${aviso || (lendo ? (leitura ? `Primeiro palpite: <b>${por(leitura.candidatos[0]!.posicao + 1).nome}</b>. Conferindo mais de perto.` : 'Comparando com 453 artes dos 151 primeiros.') : 'Vale pelúcia, brinquedo, carta, desenho ou até o cachorro. Deixe no meio da lente e aperte o botão laranja.')}</p>
    ${estadoIA === 'carregando' ? `<p id="baixaTxt" style="margin-top:14px">${baixa.t ? 'Preparando o leitor…' : 'Preparando o leitor: 55 MB, só na primeira vez.'}</p><progress id="baixa" max="${baixa.t || 1}" value="${baixa.b}"></progress>` : ''}
    <div class="linha">${fluxo ? '<button class="acao" data-f="ler">Ler agora</button>' : lendo ? '' : '<button class="acao" data-f="camera">Ligar a câmera</button>'}${foto}</div><p>A foto é lida aqui mesmo, no seu aparelho. Nada é enviado.</p>`
}

// ───────── por dentro
const ETAPAS = [['preparo', 'Preparar a foto', '#e0a526'], ['modelo', 'Rodar o modelo', '#0d4f4c'], ['comparacao', 'Comparar com as artes', '#d9481f']] as const
function desenharDentro() {
  if (modo !== 'dentro') return
  if (!leitura || leitura.parcial) { painel.innerHTML = `<h1 class="m">Por dentro</h1><p style="margin-top:12px">Faça uma leitura e eu mostro aqui cada passo: os recortes da foto, o tempo de cada etapa e a nota de cada candidato.</p><div class="linha"><button class="acao" data-f="camera">Ligar a câmera</button><button class="acao leve" data-f="foto">Enviar uma foto</button></div>${explica()}`; return }
  const l = leitura, t = l.tempos, melhor = l.candidatos[0]!
  painel.innerHTML = `<h1 class="m">Por dentro desta leitura</h1>
    <h2>1. O que o modelo viu</h2><div class="recs"></div><p style="margin-top:8px">${l.recortes.length === 2 ? 'A foto inteira e o miolo, cada um reduzido a 224 × 224 pontos.' : 'Só a foto inteira, porque este aparelho levou mais de 5 s no primeiro recorte.'}</p>
    <h2>2. A foto virou 768 números</h2><canvas id="digital" width="192" height="4"></canvas>
    <h2>3. Quem chegou mais perto</h2>${candidatos(l, 8)}
    <p style="margin-top:10px">Nota mínima ${br(l.corte, 3)}; a melhor ficou em ${br(l.nota, 3)} e ${br(l.folga, 3)} à frente da segunda.</p>
    <h2>4. Nota de ${por(melhor.posicao + 1).nome} em cada estilo</h2><table>${['Pixel', 'Ilustração', '3D'].map((n, i) => `<tr><td>${n}</td><td class="n">${br(melhor.porEstilo[i]!, 3)}</td></tr>`).join('')}</table>
    <h2>5. Para onde foi o tempo</h2><div class="tempo">${ETAPAS.map(([k, , c]) => `<i style="background:${c};flex:${t[k]}"></i>`).join('')}</div><div class="leg">${ETAPAS.map(([k, n, c]) => `<span><i style="background:${c}"></i>${n} <b>${br(t[k], t[k] < 10 ? 1 : 0)} ms</b></span>`).join('')}</div>
    <p style="margin-top:10px">Rodou ${l.motor === 'webgpu' ? 'na placa de vídeo (WebGPU)' : 'no processador (WebAssembly)'}. Abrir o leitor levou ${br(l.carga / 1000)} s.</p>${explica()}`
  if (ultimaFoto) for (const r of l.recortes) { const c = document.createElement('canvas'); c.width = c.height = 184; c.getContext('2d')!.drawImage(ultimaFoto, r.x, r.y, r.lado, r.lado, 0, 0, 184, 184); $('.recs').append(c) }
  const d = $<HTMLCanvasElement>('#digital').getContext('2d')!, v = l.vetor, ord = Array.from(v, Math.abs).sort((a, b) => a - b)[Math.floor(v.length * 0.95)]!
  for (let i = 0; i < v.length; i++) { const k = Math.min(1, Math.abs(v[i]!) / ord); d.fillStyle = v[i]! > 0 ? `rgba(217,72,31,${k})` : `rgba(13,79,76,${k})`; d.fillRect(i % 192, (i / 192) | 0, 1, 1) }
}
const explica = () => `<h2>O quanto isso acerta</h2><p>Em 200 fotos de prova que não usei para ajustar nada, acertou 161 no primeiro palpite e 188 entre os cinco primeiros. De 33 fotos sem Pokémon, recusou 28. Foto escura, torta e tremida é o ponto fraco: 33 de 54.</p>`

// ───────── sombra
let jogo: { certo: number; opcoes: number[]; pontos: number; seguidas: number; vidas: number; respondeu: boolean; foi: Set<number> } | null = null
const recorde = () => Number(localStorage.getItem('faro:recorde') ?? 0)
async function rodada() {
  if (!jogo || jogo.vidas <= 0 || jogo.foi.size >= 151) jogo = { certo: 0, opcoes: [], pontos: 0, seguidas: 0, vidas: 3, respondeu: false, foi: new Set() }
  const j = jogo, resta = lista.filter((p) => !j.foi.has(p.id)), p = resta[Math.floor(Math.random() * resta.length)]!
  // alternativas parecidas em tamanho, para não ficar óbvio
  const outras = lista.filter((q) => q.id !== p.id).map((q) => ({ q, d: Math.abs(Math.log(q.altura / p.altura)) + Math.random() })).sort((a, b) => a.d - b.d).slice(0, 3).map((x) => x.q.id)
  j.certo = p.id; j.respondeu = false; j.foi.add(p.id); j.opcoes = [p.id, ...outras].sort(() => Math.random() - 0.5); atual = p.id
  painel.innerHTML = '<h1 class="m">Preparando a sombra…</h1>'; lamina(); const a = arte(p, estilo); await aparelho.mostrar(p.tipos[0]!, a.then(async (x) => { await aparelho.escurecer(true); return x }), estilo); if (modo === 'sombra') { tingir(p.tipos[0]!); desenharSombra() }
}
function desenharSombra(escolha = 0) {
  const j = jogo!
  painel.innerHTML = `<h1 class="m">${!j.respondeu ? 'De quem é esta sombra?' : escolha === j.certo ? `Isso, ${por(j.certo).nome}!` : `Era ${por(j.certo).nome}`}</h1><div class="opcoes">${j.opcoes.map((o) => `<button class="acao leve ${j.respondeu ? (o === j.certo ? 'certo' : o === escolha ? 'errado' : '') : ''}" data-op="${o}" ${j.respondeu ? 'disabled' : ''}>${por(o).nome}</button>`).join('')}</div>
    <div class="placar"><p><b>${j.pontos}</b>pontos</p><p><b>${j.seguidas}</b>seguidas</p><p><b>${j.vidas}</b>${j.vidas === 1 ? 'chance' : 'chances'}</p><p><b>${recorde()}</b>recorde</p></div>
    ${j.respondeu ? `<div class="linha"><button class="acao" data-f="sombra">${j.vidas ? 'Próxima sombra' : 'Jogar de novo'}</button></div>${j.vidas ? '' : '<p>Fim de jogo. Três erros encerram a partida.</p>'}` : '<p style="margin-top:18px">Cada acerto vale 10 pontos, mais 2 por acerto seguido. Três erros encerram.</p>'}`
}
function responder(o: number) { const j = jogo; if (!j || j.respondeu) return; j.respondeu = true; if (o === j.certo) { j.pontos += 10 + 2 * j.seguidas; j.seguidas++; achou() } else { j.seguidas = 0; j.vidas--; errou() } if (j.pontos > recorde()) localStorage.setItem('faro:recorde', String(j.pontos)); void aparelho.escurecer(false); setTimeout(() => grito(por(j.certo).som), 350); desenharSombra(o) }

// ───────── time
const doLink = new URLSearchParams(location.search).get('time')
let time: number[] = (doLink ? doLink.split('-').map(Number) : JSON.parse(localStorage.getItem('faro:time') ?? '[]') as number[]).filter((n, i, a) => Number.isInteger(n) && n > 0 && n < 152 && a.indexOf(n) === i).slice(0, 6)
function mudarTime(id: number) { if (time.includes(id)) time = time.filter((x) => x !== id); else if (time.length < 6) time.push(id); else return false; localStorage.setItem('faro:time', JSON.stringify(time)); return true }
function desenharTime(msg = '') {
  const t = time.map(por), a = analisarTime(tabela, t)
  painel.innerHTML = `<h1 class="m">Seu time</h1><p style="margin-top:8px">${msg || (t.length < 6 ? 'Toque em alguém da lista para pôr no time.' : 'Time completo. Toque em alguém para tirar.')}</p><div class="vagas">${Array.from({ length: 6 }, (_, i) => (t[i] ? `<button class="cheia" data-tira="${t[i]!.id}" aria-label="Tirar ${t[i]!.nome}"><img crossorigin="anonymous" alt="" src="${t[i]!.arte[estilo]}">${t[i]!.nome}</button>` : '<button disabled>vaga</button>')).join('')}</div>
    ${t.length ? `<p>${a.alertas.length ? `<b>Cuidado com ${a.alertas.slice(0, 3).map((x) => x.tipo).join(', ')}.</b> Muita gente do time apanha desses tipos e pouca gente segura.` : '<b>Defesa equilibrada.</b> Nenhum tipo pega o time inteiro desprevenido.'}</p>
    <h2>Fracos e firmes contra cada tipo</h2><div class="grade">${a.defesa.map((d) => `<div class="${d.fracos - d.seguram >= 2 ? 'ruim' : d.seguram - d.fracos >= 2 ? 'bom' : ''}">${d.tipo}<b>${d.fracos}/${d.seguram}</b></div>`).join('')}</div><h2>Seus ataques não pegam bem em</h2><div class="tipos">${a.naoCobre.map((x) => etiqueta(x)).join('') || 'O time cobre todos os tipos.'}</div><div class="linha"><button class="acao leve" data-f="copiar">Copiar link do time</button></div>` : ''}`
}

// ───────── modos e comandos
function trocarModo(m: Modo, desenhar = true) {
  if (m !== 'camera') { pararCamera() } if (modo === 'sombra' && m !== 'sombra') void aparelho.escurecer(false)
  modo = m; document.body.dataset['modo'] = m; for (const b of document.querySelectorAll<HTMLElement>('nav button')) b.toggleAttribute('aria-current', b.dataset['modo'] === m)
  $('#disparo').textContent = 'Ler com a câmera'; if (!desenhar) return
  if (m === 'ficha') void abrirFicha(atual || 1); else if (m === 'sombra') void rodada(); else if (m === 'time') desenharTime(); else if (m === 'dentro') desenharDentro(); else desenharCamera()
}
const passar = (s: number) => { if (modo === 'sombra') return; void abrirFicha(((atual - 1 + s + 151) % 151) + 1, { sentido: -s }) }
function trocarEstilo(e: Estilo) { estilo = e; for (const b of document.querySelectorAll<HTMLElement>('#estilos button')) b.setAttribute('aria-pressed', String(b.dataset['estilo'] === e)); const p = por(atual); if (!fluxo) { lamina(); void aparelho.mostrar(p.tipos[0]!, arte(p, e), e) } if (modo === 'ficha') void desenharFicha(atual); else if (modo === 'time') desenharTime() }
const PROX: Record<Estilo, Estilo> = { pixel: 'ilustracao', ilustracao: '3d', '3d': 'pixel' }
aparelho.aoTocar = (p, passo = 1) => { clique(); if (p === 'aro') passar(passo); else if (p === 'obturador') void ligarCamera(); else if (p === 'estilo') trocarEstilo(PROX[estilo]); else if (modo !== 'sombra') grito(por(atual).som) }
aparelho.aoPassar = (p) => { $('#cena').title = p ? { aro: 'Gire para passar as fichas', obturador: 'Ler com a câmera', som: 'Ouvir', estilo: 'Trocar o estilo da arte' }[p] : '' }
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; const d = b.dataset
  if (d['modo']) { clique(); if (d['modo'] === 'camera') void ligarCamera(); else trocarModo(d['modo'] as Modo) }
  else if (d['estilo']) trocarEstilo(d['estilo'] as Estilo)
  else if (d['id']) { const id = Number(d['id']); if (modo === 'time') { const ok = mudarTime(id); void abrirFicha(id, { manterModo: true }); desenharTime(ok ? '' : 'O time já tem 6. Tire alguém antes.') } else { void abrirFicha(id, { gritar: true }); if (matchMedia('(max-width:860px)').matches) scrollTo({ top: 0, behavior: 'smooth' }) } }
  else if (d['ir']) void abrirFicha(Number(d['ir']), { gritar: true })
  else if (d['op']) responder(Number(d['op']))
  else if (d['tira']) { mudarTime(Number(d['tira'])); desenharTime() }
  else if (b.id === 'disparo') void ligarCamera()
  else if (b.id === 'som') { som.ligado = !som.ligado; localStorage.setItem('faro:som', som.ligado ? 'sim' : 'nao'); if (!som.ligado) calar(); estadoSom() }
  else if (d['f'] === 'foto') entrada.click(); else if (d['f'] === 'camera') void ligarCamera(); else if (d['f'] === 'ler') void disparar(); else if (d['f'] === 'sombra') void rodada()
  else if (d['f'] === 'ouvir') { grito(por(atual).som); setTimeout(() => falar(frase(por(atual))), 700) }
  else if (d['f'] === 'time') { const ok = mudarTime(atual); if (ok) b.textContent = time.includes(atual) ? 'Tirar do time' : 'Pôr no time'; else { trocarModo('time', false); desenharTime('O time já tem 6. Tire alguém antes.') } }
  else if (d['f'] === 'copiar') void navigator.clipboard.writeText(`${location.origin}${base}?time=${time.join('-')}`).then(() => (b.textContent = 'Link copiado'), () => (b.textContent = 'Não deu para copiar'))
})
const estadoSom = () => { const b = $('#som'); b.textContent = som.ligado ? 'Som ligado' : 'Som desligado'; b.setAttribute('aria-pressed', String(som.ligado)) }
$('#busca').addEventListener('input', desenharLista)
$('#busca').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#itens button')?.click() })
entrada.addEventListener('change', () => { void lerArquivo(entrada.files?.[0]); entrada.value = '' })
addEventListener('keydown', (e) => { if ((e.target as HTMLElement).matches('input')) return; if (e.key === 'ArrowRight') passar(1); else if (e.key === 'ArrowLeft') passar(-1); else if (e.key === '/') { e.preventDefault(); $('#busca').focus() } })
addEventListener('dragover', (e) => { e.preventDefault(); $('#solta').hidden = false }); addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('#solta').hidden = true })
addEventListener('drop', (e) => { e.preventDefault(); $('#solta').hidden = true; void lerArquivo(e.dataTransfer?.files[0]) }); addEventListener('paste', (e) => { const f = e.clipboardData?.files[0]; if (f) void lerArquivo(f) })
addEventListener('hashchange', () => { const p = lista.find((x) => x.slug === location.hash.slice(1)); if (p && p.id !== atual) void abrirFicha(p.id) })

estadoSom(); desenharLista()
const inicial = lista.find((p) => p.slug === location.hash.slice(1))?.id ?? 1 + (Math.floor(Date.now() / 864e5) % 151)
void abrirFicha(inicial).then(() => { aparelho.abrir(); if (doLink) trocarModo('time') })
if ('serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register(`${base}sw.js`)

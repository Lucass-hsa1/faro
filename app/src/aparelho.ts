/**
 * O aparelho: uma lente de campo dobrável, desenhada para este projeto. Cabo que gira para fora, íris de 24 lâminas
 * e um diorama de verdade dentro da lente (planos em profundidades diferentes, recortados por estêncil).
 */
import * as T from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { CORES } from './cores'
import { CAMADAS, pintar, type Estilo } from './cenas'

export type Peca = 'obturador' | 'som' | 'estilo' | 'aro'
const RAIO = 1.6, LAMINAS = 24, RM = 1.86
const Z = { ceu: -1.9, longe: -1.35, meio: -0.95, criatura: -0.62, frente: -0.3 }
const suave = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

export class Aparelho {
  readonly cena = new T.Scene()
  private cam = new T.PerspectiveCamera(30, 1, 0.1, 60)
  private corpo = new T.Group(); private cabo = new T.Group(); private aro = new T.Group()
  private laminas: T.Group[] = []; private leds: T.MeshStandardMaterial[] = []
  private camadas = new Map<string, T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>>()
  private criatura!: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>; private sombra!: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
  private video!: T.Mesh<T.CircleGeometry, T.MeshBasicMaterial>; private varredura!: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
  private fundo!: T.ShaderMaterial
  private pecas = new Map<T.Object3D, Peca>(); private apertadas = new Map<T.Object3D, number>()
  private gl: T.WebGLRenderer; private relogio = new T.Timer(); private ponteiro = new T.Vector2(); private alvo = new T.Vector2()
  private iris = 0; private irisAlvo = 0; private dobra = 0; private dobraAlvo = 0; private giro = 0; private giroAlvo = 0
  private lendo = false; private pedido = 0; private parado: boolean; private corPapel = new T.Color('#b4d2a0'); private corTinta = new T.Color('#2f6b35')
  private texturas = new Map<string, T.CanvasTexture>()
  aoTocar: (p: Peca, passo?: number) => void = () => {}
  aoPassar: (p: Peca | null) => void = () => {}
  medidas = { quadros: 0, desenhoMs: 0 }

  constructor(private tela: HTMLCanvasElement) {
    this.parado = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.gl = new T.WebGLRenderer({ canvas: tela, antialias: true, stencil: true, powerPreference: 'high-performance' })
    this.gl.toneMapping = T.ACESFilmicToneMapping; this.gl.toneMappingExposure = 1.05
    const pm = new T.PMREMGenerator(this.gl); this.cena.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; this.cena.environmentIntensity = 0.62; pm.dispose()
    const sol = new T.DirectionalLight('#fff1d8', 2.6); sol.position.set(-4, 6, 7); const rebote = new T.DirectionalLight('#bfe3ff', 0.7); rebote.position.set(5, -2, 4); this.cena.add(sol, rebote)
    this.montarFundo(); this.montarCabeca(); this.montarIris(); this.montarCabo(); this.montarLente(); this.cena.add(this.corpo)
    this.ligarPonteiro(); new ResizeObserver(() => this.medir()).observe(tela); this.medir(); this.gl.setAnimationLoop(() => this.quadro())
    document.addEventListener('visibilitychange', () => this.gl.setAnimationLoop(document.hidden ? null : () => this.quadro()))
  }

  // ───────── peças
  private montarFundo() {
    this.fundo = new T.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: { papel: { value: this.corPapel }, tinta: { value: this.corTinta }, t: { value: 0 }, prop: { value: 1 } },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,1.,1.); }',
      // curvas de nível, como em mapa de campo
      fragmentShader: `varying vec2 u; uniform vec3 papel,tinta; uniform float t,prop;
        vec2 h(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return -1.+2.*fract(sin(p)*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p),w=f*f*(3.-2.*f); return mix(mix(dot(h(i),f),dot(h(i+vec2(1,0)),f-vec2(1,0)),w.x),mix(dot(h(i+vec2(0,1)),f-vec2(0,1)),dot(h(i+1.),f-1.),w.x),w.y); }
        void main(){ vec2 p=vec2(u.x*prop,u.y)*1.7; float a=n(p+t*.012)+.45*n(p*2.1-t*.01); float v=a*9.; float l=abs(fract(v-.5)-.5)/fwidth(v); float g=1.-smoothstep(.6,1.5,l);
          float cheia=step(.5,fract(floor(v+.5)/5.+.01)*5.)<.5?1.:.55; vec3 c=papel*(1.+a*.07); gl_FragColor=vec4(mix(c,tinta,g*.2*cheia),1.);
          #include <colorspace_fragment>
        }` })
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), this.fundo); m.frustumCulled = false; m.renderOrder = -10; this.cena.add(m)
  }
  private esmalte = new T.MeshPhysicalMaterial({ color: '#0d4f4c', roughness: 0.34, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.12 })
  private cobre = new T.MeshStandardMaterial({ color: '#c9794a', roughness: 0.28, metalness: 0.95 })
  private osso = new T.MeshPhysicalMaterial({ color: '#efe4cc', roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3 })
  private escuro = new T.MeshStandardMaterial({ color: '#12211f', roughness: 0.6, metalness: 0.4 })

  private torno(p: [number, number][], m: T.Material) { const g = new T.Mesh(new T.LatheGeometry(p.map(([r, z]) => new T.Vector2(r, z)), 120), m); g.rotation.x = Math.PI / 2; return g }
  private montarCabeca() {
    const casca = this.torno([[1.62, -0.36], [2.12, -0.36], [2.24, -0.28], [2.3, -0.12], [2.3, 0.04], [2.24, 0.16], [2.1, 0.2]], this.esmalte)
    const labio = this.torno([[1.6, -0.3], [1.6, 0.1], [1.63, 0.17], [1.7, 0.2], [1.74, 0.18]], this.cobre); (labio.material as T.Material).side = T.DoubleSide
    this.corpo.add(casca, labio)
    // aro serrilhado: gira para trocar de ficha
    this.aro.add(this.torno([[1.74, 0.12], [1.76, 0.27], [1.82, 0.31], [2.02, 0.31], [2.08, 0.26], [2.1, 0.12]], this.osso))
    const n = 72, dente = new T.InstancedMesh(new T.BoxGeometry(0.05, 0.16, 0.07), this.osso, n), m = new T.Object3D()
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; m.position.set(Math.cos(a) * 2.07, Math.sin(a) * 2.07, 0.22); m.rotation.z = a + Math.PI / 2; m.scale.set(1, 0.7, 1); m.updateMatrix(); dente.setMatrixAt(i, m.matrix) }
    this.aro.add(dente)
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, t = new T.Mesh(new T.BoxGeometry(i % 3 ? 0.018 : 0.034, i % 3 ? 0.09 : 0.15, 0.012), i ? this.escuro : new T.MeshStandardMaterial({ color: '#e8552d', roughness: 0.5 })); t.position.set(Math.sin(a) * 1.91, Math.cos(a) * 1.91, 0.315); t.rotation.z = -a; this.aro.add(t) }
    this.aro.traverse((o) => this.pecas.set(o, 'aro')); this.corpo.add(this.aro)
    for (let i = 0; i < 3; i++) { const a = 2.02 + i * 0.1, m2 = new T.MeshStandardMaterial({ color: '#2a3330', emissive: ['#ffb52e', '#ff5a36', '#8dffb0'][i]!, emissiveIntensity: 0 }); const l = new T.Mesh(new T.SphereGeometry(0.045, 20, 14), m2); l.position.set(Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0.16); this.leds.push(m2); this.corpo.add(l) }
  }
  private montarIris() {
    const s = new T.Shape(), L = 0.235, vao = 1.2 // arco de coroa; girar 60° em torno da ponta leva o meio dele ao centro
    s.absarc(0, 0, RM + L, 0, vao, false); s.absarc(0, 0, RM - L, vao, 0, true); s.closePath()
    const g = new T.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false, curveSegments: 22 }); g.translate(-RM, 0, 0)
    const m = new T.MeshStandardMaterial({ color: '#a9683f', roughness: 0.38, metalness: 0.9, side: T.DoubleSide })
    for (let i = 0; i < LAMINAS; i++) {
      const a = (i / LAMINAS) * Math.PI * 2, eixo = new T.Group(), lam = new T.Mesh(g, m.clone()); lam.material.color.offsetHSL(0, 0, i % 2 ? 0.035 : -0.02)
      eixo.position.set(Math.cos(a) * RM, Math.sin(a) * RM, 0.02); eixo.rotation.z = a; lam.rotation.set(0.012, -0.02, 0); lam.renderOrder = 20; eixo.add(lam); this.laminas.push(lam as unknown as T.Group); this.corpo.add(eixo)
    }
  }
  private montarCabo() {
    const w = 0.5, h = 2.05, s = new T.Shape(); s.moveTo(-w * 0.8, 0); s.lineTo(w * 0.8, 0); s.bezierCurveTo(w * 1.05, -0.7, w * 0.82, -1.2, w, -h + 0.35); s.quadraticCurveTo(w, -h, w - 0.35, -h); s.lineTo(-w + 0.35, -h); s.quadraticCurveTo(-w, -h, -w, -h + 0.35); s.bezierCurveTo(-w * 0.82, -1.2, -w * 1.05, -0.7, -w * 0.8, 0)
    const g = new T.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 8, curveSegments: 30 }), punho = new T.Mesh(g, this.osso); punho.position.set(0, -0.1, -0.2)
    const eixo = new T.Mesh(new T.CylinderGeometry(0.36, 0.36, 0.5, 48), this.cobre); eixo.rotation.x = Math.PI / 2; eixo.position.z = -0.06
    const fenda = new T.Mesh(new T.BoxGeometry(0.42, 0.05, 0.03), this.escuro); fenda.position.z = 0.19; fenda.rotation.z = 0.5
    this.cabo.add(punho, eixo, fenda)
    const botao = (p: Peca, r: number, x: number, y: number, cor: string) => { const base = new T.Mesh(new T.CylinderGeometry(r * 1.22, r * 1.22, 0.06, 48), this.escuro), b = new T.Mesh(new T.CylinderGeometry(r * 0.94, r, 0.14, 48), new T.MeshPhysicalMaterial({ color: cor, roughness: 0.35, clearcoat: 1 })); for (const o of [base, b]) { o.rotation.x = Math.PI / 2; this.cabo.add(o) } base.position.set(x, y, 0.1); b.position.set(x, y, 0.16); b.userData['z'] = 0.16; this.pecas.set(b, p) }
    botao('obturador', 0.25, 0, -0.86, '#e8552d'); botao('som', 0.115, -0.2, -1.36, '#f0b63c'); botao('estilo', 0.115, 0.2, -1.36, '#2f8f83')
    for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) { const f = new T.Mesh(new T.CircleGeometry(0.022, 12), this.escuro); f.position.set((j - 2) * 0.09, -1.66 - i * 0.09, 0.094); this.cabo.add(f) }
    this.cabo.position.set(0, -2.42, 0); const g2 = new T.Group(); g2.add(this.cabo); g2.rotation.z = -0.62; this.corpo.add(g2)
  }
  private montarLente() {
    const mascara = new T.Mesh(new T.CircleGeometry(RAIO, 96), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: T.ReplaceStencilOp })); mascara.position.z = -0.02; mascara.renderOrder = 1; this.corpo.add(mascara)
    const dentro = { transparent: true, depthWrite: false, depthTest: false, toneMapped: false, stencilWrite: true, stencilRef: 1, stencilFunc: T.EqualStencilFunc }
    const plano = (z: number, ordem: number, lado: number) => { const m = new T.Mesh(new T.PlaneGeometry(lado, lado), new T.MeshBasicMaterial(dentro)); m.position.z = z; m.renderOrder = ordem; this.corpo.add(m); return m }
    this.camadas.set('ceu', plano(Z.ceu, 2, 5)); this.camadas.set('longe', plano(Z.longe, 3, 4.6)); this.camadas.set('meio', plano(Z.meio, 4, 4.3))
    this.sombra = plano(Z.criatura - 0.02, 5, 1); this.criatura = plano(Z.criatura, 6, 1); this.camadas.set('frente', plano(Z.frente, 7, 3.9))
    const b = document.createElement('canvas'); b.width = b.height = 128; const bx = b.getContext('2d')!, g = bx.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); bx.fillStyle = g; bx.fillRect(0, 0, 128, 128); this.sombra.material.map = new T.CanvasTexture(b)
    this.video = new T.Mesh(new T.CircleGeometry(RAIO + 0.05, 96), new T.MeshBasicMaterial({ ...dentro })); this.video.position.z = -0.04; this.video.renderOrder = 8; this.video.visible = false; this.corpo.add(this.video)
    const tubo = new T.Mesh(new T.RingGeometry(RAIO * 0.8, RAIO + 0.02, 96, 1), new T.ShaderMaterial({ ...dentro, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 p; void main(){ float d=smoothstep(${(RAIO * 0.8).toFixed(2)},${RAIO.toFixed(2)},length(p)); gl_FragColor=vec4(.01,.05,.05,d*d*.62); }` })); tubo.position.z = -0.01; tubo.renderOrder = 9; this.corpo.add(tubo)
    this.varredura = new T.Mesh(new T.PlaneGeometry(3.3, 3.3), new T.ShaderMaterial({ ...dentro, uniforms: { t: { value: 0 }, f: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform float t,f; void main(){ float y=.5+.48*sin(t*2.6); float d=abs(u.y-y); float a=smoothstep(.012,.0,d)+.28*smoothstep(.16,.0,d); gl_FragColor=vec4(1.,.72,.25,a*f); }' })); this.varredura.renderOrder = 10; this.corpo.add(this.varredura)
    const vidro = new T.Mesh(new T.CircleGeometry(RAIO, 96), new T.ShaderMaterial({ ...dentro, blending: T.AdditiveBlending, vertexShader: 'varying vec2 p; varying vec3 n; void main(){ p=position.xy; n=normalMatrix*vec3(0,0,1); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 p; varying vec3 n; void main(){ vec2 q=p/${RAIO.toFixed(2)}+n.xy*1.6; float a=smoothstep(.62,.0,length((q-vec2(-.5,.62))*vec2(1.,1.9)))*.34; float r=length(p)/${RAIO.toFixed(2)}; a+=smoothstep(.9,1.,r)*.16*smoothstep(-.2,1.,p.y); gl_FragColor=vec4(vec3(1.,.98,.92),a); }` })); vidro.position.z = 0.06; vidro.renderOrder = 11; this.corpo.add(vidro)
  }

  // ───────── ações
  abrir() { this.dobraAlvo = 1; this.irisAlvo = 1; if (this.parado) { this.dobra = this.iris = 1 } }
  ler(sim: boolean) { this.lendo = sim }
  apertar(p: Peca) { for (const [o, q] of this.pecas) if (q === p && q !== 'aro') this.apertadas.set(o, 1); if (p === 'aro') this.giroAlvo += Math.PI / 6 }
  private esperaIris(v: number) { this.irisAlvo = v; if (this.parado) { this.iris = v; return Promise.resolve() } return new Promise<void>((r) => { const t = performance.now(), f = () => (Math.abs(this.iris - v) < 0.06 || performance.now() - t > 900 ? r() : setTimeout(f, 16)); f() }) }

  /** Troca o que está na lente: a íris pisca, e a troca acontece no escuro. */
  async mostrar(tipo: string, imagem: Promise<HTMLCanvasElement | null>, estilo: Estilo, sentido = 1) {
    const meu = ++this.pedido; this.giroAlvo += (sentido * Math.PI) / 6
    const cor = CORES[tipo] ?? CORES['normal']!
    if (this.dobraAlvo) await this.esperaIris(0)
    const img = await Promise.race([imagem, new Promise<null>((r) => setTimeout(() => r(null), 6000))])
    if (meu !== this.pedido) return
    this.corPapel.set(cor.papel); this.corTinta.set(cor.tinta)
    for (const c of CAMADAS) { const k = `${tipo}/${c}/${estilo}`; let t = this.texturas.get(k); if (!t) { t = new T.CanvasTexture(pintar(tipo, c, estilo)); t.colorSpace = T.SRGBColorSpace; if (estilo === 'pixel') t.magFilter = T.NearestFilter; this.texturas.set(k, t) } const m = this.camadas.get(c)!; m.material.map = t; m.material.needsUpdate = true }
    this.trocarArte(img, estilo === 'pixel'); this.pararVideo()
    if (this.dobraAlvo) this.irisAlvo = 1
  }
  private trocarArte(img: HTMLCanvasElement | null, pixel: boolean) {
    this.criatura.visible = this.sombra.visible = !!img; if (!img) return
    this.criatura.material.map?.dispose(); const t = new T.CanvasTexture(img); t.colorSpace = T.SRGBColorSpace; if (pixel) t.magFilter = T.NearestFilter; this.criatura.material.map = t; this.criatura.material.needsUpdate = true
    const p = img.width / img.height, h = Math.min(2.25, 2.45 / p), w = h * p; this.criatura.scale.set(w, h, 1); this.criatura.userData['y'] = -1.12 + h / 2; this.sombra.scale.set(w * 0.95, 0.3, 1); this.sombra.position.y = -1.13
  }
  async escurecer(sim: boolean) { this.criatura.material.color.set(sim ? '#0a1615' : '#ffffff') }
  async usarVideo(v: HTMLVideoElement) { this.pedido++; await this.esperaIris(0); this.textura(new T.VideoTexture(v), v.videoWidth / v.videoHeight); this.irisAlvo = 1 }
  async usarFoto(b: ImageBitmap) { this.pedido++; await this.esperaIris(0); const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; c.getContext('2d')!.drawImage(b, 0, 0); this.textura(new T.CanvasTexture(c), b.width / b.height); this.irisAlvo = 1 }
  private textura(t: T.Texture, p: number) { t.colorSpace = T.SRGBColorSpace; if (p > 1) { t.repeat.set(1 / p, 1); t.offset.set((1 - 1 / p) / 2, 0) } else { t.repeat.set(1, p); t.offset.set(0, (1 - p) / 2) } this.video.material.map?.dispose(); this.video.material.map = t; this.video.material.needsUpdate = true; this.video.visible = true }
  private pararVideo() { if (!this.video.visible) return; this.video.visible = false; this.video.material.map?.dispose(); this.video.material.map = null }

  // ───────── ponteiro
  private ligarPonteiro() {
    const raio = new T.Raycaster(); let arrasto: { a: number; soma: number } | null = null
    const ponto = (e: PointerEvent) => { const r = this.tela.getBoundingClientRect(); return new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1) }
    const acha = (p: T.Vector2) => { raio.setFromCamera(p, this.cam); const h = raio.intersectObjects([...this.pecas.keys()], false)[0]; return h ? { o: h.object, p: this.pecas.get(h.object)!, ponto: h.point } : null }
    const ang = (p: T.Vector2) => { const c = this.corpo.position.clone().project(this.cam); return Math.atan2((p.y - c.y) / this.cam.aspect, p.x - c.x) }
    addEventListener('pointermove', (e) => {
      this.alvo.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1)
      if (arrasto) { const a = ang(ponto(e)); let d = a - arrasto.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; arrasto.a = a; arrasto.soma += d; this.giroAlvo += d; while (Math.abs(arrasto.soma) > 0.35) { const s = Math.sign(arrasto.soma); arrasto.soma -= s * 0.35; this.aoTocar('aro', -s) } return }
      if (e.target === this.tela && e.pointerType === 'mouse') { const h = acha(ponto(e)); this.tela.style.cursor = h ? (h.p === 'aro' ? 'grab' : 'pointer') : ''; this.aoPassar(h?.p ?? null) }
    })
    this.tela.addEventListener('pointerdown', (e) => { const p = ponto(e), h = acha(p); if (!h) return; e.preventDefault(); if (h.p === 'aro') { arrasto = { a: ang(p), soma: 0 }; this.tela.setPointerCapture(e.pointerId) } else { this.apertadas.set(h.o, 1); this.aoTocar(h.p) } })
    for (const n of ['pointerup', 'pointercancel'] as const) addEventListener(n, () => { arrasto = null })
    this.tela.addEventListener('wheel', (e) => { e.preventDefault(); const t = performance.now(); if (t - this.ultimaRoda < 260) return; this.ultimaRoda = t; this.aoTocar('aro', Math.sign(e.deltaY)) }, { passive: false })
  }
  private ultimaRoda = 0
  private medir() {
    const w = this.tela.clientWidth, h = this.tela.clientHeight; if (!w || !h) return
    this.gl.setPixelRatio(Math.min(devicePixelRatio, 2)); this.gl.setSize(w, h, false); this.cam.aspect = w / h
    // a área livre (sem os painéis) vem do CSS
    const e = getComputedStyle(this.tela), livre = { x: parseFloat(e.getPropertyValue('--livre-x')) || 0, w: parseFloat(e.getPropertyValue('--livre-w')) || 1 }
    const altura = 6.5, largura = 5.4, d = Math.max(altura, largura / ((w * livre.w) / h)) / (2 * Math.tan((15 * Math.PI) / 180)); this.cam.position.set(0, 0, d); this.cam.setViewOffset(w, h, -livre.x * w, 0, w, h); this.cam.updateProjectionMatrix()
    this.fundo.uniforms['prop']!.value = w / h
  }
  private quadro() {
    this.relogio.update(); const t0 = performance.now(), dt = Math.min(0.05, this.relogio.getDelta()), t = this.relogio.getElapsed(), vai = (a: number, b: number, v: number) => a + (b - a) * (1 - Math.exp(-v * dt))
    this.dobra = this.dobra < this.dobraAlvo ? Math.min(1, this.dobra + dt / 1.5) : this.dobra; const ab = suave(this.dobra)
    if (this.dobra > 0.62 || !this.dobraAlvo) this.iris = vai(this.iris, this.irisAlvo, 11)
    this.cabo.rotation.z = (1 - ab) * Math.PI * 0.98; this.cabo.position.z = -0.2 - (1 - ab) * 0.5
    this.corpo.rotation.set(0, (1 - ab) * -2.6, 0); this.corpo.position.set(0.5 * ab, 0.72 * ab, 0)
    if (!this.parado) { this.ponteiro.lerp(this.alvo, 1 - Math.exp(-5 * dt)); this.corpo.rotation.y += this.ponteiro.x * 0.3 + Math.sin(t * 0.6) * 0.025; this.corpo.rotation.x += -this.ponteiro.y * 0.2 + Math.cos(t * 0.5) * 0.02; this.corpo.position.y += Math.sin(t * 0.9) * 0.03 }
    for (const l of this.laminas) l.rotation.z = (1 - this.iris) * (Math.PI / 3)
    this.giro = vai(this.giro, this.giroAlvo, 9); this.aro.rotation.z = this.giro
    const y = (this.criatura.userData['y'] as number) ?? 0; this.criatura.position.y = y + (this.parado ? 0 : Math.sin(t * 1.7) * 0.025)
    for (const [o, v] of this.apertadas) { const n = v - dt * 5; o.position.z = (o.userData['z'] as number ?? 0.16) - 0.06 * Math.max(0, Math.sin(Math.max(0, n) * Math.PI)); if (n <= 0) this.apertadas.delete(o); else this.apertadas.set(o, n) }
    this.leds.forEach((l, i) => { l.emissiveIntensity = vai(l.emissiveIntensity, this.dobra < 0.9 ? 0 : this.lendo ? (Math.sin(t * 9 - i * 1.6) > 0 ? 3 : 0.1) : i === 2 ? 2.2 : 0.15, 14) })
    const v = this.varredura.material.uniforms; v['t']!.value = t; v['f']!.value = vai(v['f']!.value as number, this.lendo ? 1 : 0, 8); if (!this.parado) this.fundo.uniforms['t']!.value = t
    this.gl.render(this.cena, this.cam); this.medidas.quadros++; this.medidas.desenhoMs = performance.now() - t0
  }
}

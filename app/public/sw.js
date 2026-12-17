// Guarda a casca do site, as fichas e as artes já vistas. O modelo entra quando a câmera é usada pela primeira vez.
const V = 'faro-1', ARTE = 'faro-arte', BASE = new URL('./', self.location).pathname, PESADOS = 'faro-modelo-1'
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll([BASE, `${BASE}api/v1/pokemon.json`, `${BASE}api/v1/tipos.json`, `${BASE}icone.svg`])).then(() => self.skipWaiting())))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => ![V, ARTE, PESADOS].includes(x)).map((x) => caches.delete(x)))).then(() => self.clients.claim())))
const guarda = async (nome, pedido, resposta) => { if (resposta.ok) await (await caches.open(nome)).put(pedido, resposta.clone()).catch(() => {}); return resposta }
const primeiroGuardado = async (nome, p) => (await (await caches.open(nome)).match(p)) ?? guarda(nome, p, await fetch(p))
const primeiroRede = async (p) => { try { return await guarda(V, p, await fetch(p)) } catch (e) { const g = await caches.match(p, { ignoreSearch: true }); if (g) return g; throw e } }
self.addEventListener('fetch', (e) => {
  const p = e.request, u = new URL(p.url); if (p.method !== 'GET' || p.headers.has('range')) return
  if (u.hostname === 'raw.githubusercontent.com') return e.respondWith(primeiroGuardado(ARTE, p))
  if (u.origin !== location.origin || !u.pathname.startsWith(BASE)) return
  const r = u.pathname.slice(BASE.length)
  if (/^(modelo|motor)\//.test(r)) return e.respondWith(primeiroGuardado(PESADOS, p))
  if (r.startsWith('assets/')) return e.respondWith(primeiroGuardado(V, p))
  e.respondWith(primeiroRede(p))
})

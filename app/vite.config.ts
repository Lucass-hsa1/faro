import { defineConfig } from 'vite'
import projeto from './projeto.json' with { type: 'json' }
const cab = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }
// o motor WASM já vai em /motor; sem isto ele iria duas vezes
const semWasm = { name: 'sem-wasm', generateBundle(_: unknown, b: Record<string, unknown>) { for (const k of Object.keys(b)) if (k.endsWith('.wasm')) delete b[k] } }
export default defineConfig({
  base: `/${projeto.slug}/`,
  server: { headers: cab }, preview: { headers: cab },
  build: { target: 'es2022', chunkSizeWarningLimit: 900, rollupOptions: { input: { inicio: 'app/index.html', api: 'app/api/index.html' } } },
  worker: { format: 'es', plugins: () => [semWasm] },
  plugins: [semWasm, { name: 'projeto', transformIndexHtml: (h) => h.replace(/%(nome|slug|lema|repositorio|site)%/g, (_, k: keyof typeof projeto) => projeto[k]) }],
})

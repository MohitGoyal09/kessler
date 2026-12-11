// Renders the landing to HTML (an SSR build of src/site-ssr.tsx) and writes it into ../site/index.html's #root.
import { build } from 'vite'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const web = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const out = path.join(web, '.ssr')
await build({
  configFile: path.join(web, 'vite.site.config.ts'),
  logLevel: 'warn',
  build: { ssr: path.join(web, 'src/site-ssr.tsx'), outDir: out, emptyOutDir: true, rollupOptions: { input: path.join(web, 'src/site-ssr.tsx') } },
})
const { render } = await import(pathToFileURL(path.join(out, 'site-ssr.js')).href)
const page = path.join(web, '../site/index.html')
const html = readFileSync(page, 'utf8')
if (!html.includes('<div id="root"></div>')) throw new Error('site/index.html has no empty #root to fill')
let page_html = html.replace('<div id="root"></div>', `<div id="root">${render()}</div>`)
// Inline the stylesheet: one less render-blocking request before the first paint on a phone.
page_html = page_html.replace(/<link rel="stylesheet" crossorigin href="\.\/(assets\/[^"]+\.css)">/, (_, href) => `<style>${readFileSync(path.join(web, '../site', href), 'utf8')}</style>`)
writeFileSync(page, page_html)
rmSync(out, { recursive: true, force: true })
console.log('prerendered', page)
